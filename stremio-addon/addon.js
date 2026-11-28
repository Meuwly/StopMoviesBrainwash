"use strict";

/**
 * Addon Stremio : sous-titres d'alerte avant les scènes à éviter.
 * Un addon ne peut pas contrôler le lecteur, il affiche donc l'heure à laquelle avancer.
 *
 * Les scènes viennent du serveur StopMoviesBrainwash (ID "imdb-tt0111161" ou "imdb-tt0903747-s1e3").
 */

const CATEGORIES = {
    propaganda: "Propagande",
    nudity: "Nudité"
};
const WARNING_SECONDS = 5;
const SERVER_SERVICE = "Spotify"; // Seul service du serveur qui accepte n'importe quel ID
const ID_REGEX = /^tt\d{1,10}(?::\d{1,4}:\d{1,5})?$/;

const manifest = {
    id: "com.stopmoviesbrainwash.warnings",
    version: "1.0.0",
    name: "StopMoviesBrainwash",
    description: "Alerte avant les scènes de propagande et de nudité, avec l'heure où avancer.",
    resources: ["subtitles"],
    types: ["movie", "series"],
    idPrefixes: ["tt"],
    catalogs: []
};

/**
 * "tt0903747:1:3" => "imdb-tt0903747-s1e3"
 */
function toServerVideoID(stremioID) {
    if (!ID_REGEX.test(stremioID)) return null;

    const [imdbID, season, episode] = stremioID.split(":");
    return season ? `imdb-${imdbID}-s${Number(season)}e${Number(episode)}` : `imdb-${imdbID}`;
}

function formatClock(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function formatSrtTime(seconds) {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const pad = (n, l = 2) => String(n).padStart(l, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

/**
 * @param {{segment: [number, number], category: string}[]} segments
 */
function buildSrt(segments) {
    const cues = [];
    const sorted = segments
        .filter((s) => CATEGORIES[s.category] && Array.isArray(s.segment) && s.segment[1] > s.segment[0])
        .sort((a, b) => a.segment[0] - b.segment[0]);

    for (const { segment: [start, end], category } of sorted) {
        const label = CATEGORIES[category];
        const skipTo = formatClock(end);

        if (start > 0) {
            cues.push([Math.max(0, start - WARNING_SECONDS), start, `⚠ ${label} dans ${WARNING_SECONDS} s\nAvance à ${skipTo}`]);
        }
        cues.push([start, end, `⛔ ${label}\nAvance à ${skipTo}`]);
    }

    return cues
        .map(([from, to, text], i) => `${i + 1}\n${formatSrtTime(from)} --> ${formatSrtTime(to)}\n${text}\n`)
        .join("\n");
}

async function fetchSegments(serverAddress, videoID) {
    const url = new URL("/api/skipSegments", serverAddress);
    url.searchParams.set("videoID", videoID);
    url.searchParams.set("service", SERVER_SERVICE);
    url.searchParams.set("categories", JSON.stringify(Object.keys(CATEGORIES)));

    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`Server error ${response.status}`);

    const data = await response.json();
    return Array.isArray(data) ? data : [];
}

module.exports = { manifest, toServerVideoID, buildSrt, fetchSegments, formatClock };
