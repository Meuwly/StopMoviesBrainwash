"use strict";

const http = require("http");
const { manifest, toServerVideoID, buildSrt, fetchSegments } = require("./addon");

const PORT = Number(process.env.PORT) || 7000;
const SB_SERVER = process.env.SB_SERVER || "http://sb-server:8080";
// Adresse publique de l'addon, ex : https://sb.monsite.com/stremio
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, "");

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

async function getSegments(videoID) {
    const cached = cache.get(videoID);
    if (cached && Date.now() - cached.time < CACHE_MS) return cached.segments;

    const segments = await fetchSegments(SB_SERVER, videoID);
    if (cache.size > 5000) cache.clear();
    cache.set(videoID, { segments, time: Date.now() });
    return segments;
}

function send(res, status, body, contentType = "application/json; charset=utf-8", maxAge = 600) {
    res.writeHead(status, {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Cache-Control": `public, max-age=${maxAge}`
    });
    res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function handle(req, res) {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    if (req.method === "OPTIONS") return send(res, 204, "");
    if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });

    if (path === "/" || path === "/manifest.json") return send(res, 200, manifest, undefined, 3600);

    // /subtitles/:type/:id(/:extra).json
    const subtitlesMatch = path.match(/^\/subtitles\/(movie|series)\/([^/]+?)(?:\/[^/]*)?\.json$/);
    if (subtitlesMatch) {
        const videoID = toServerVideoID(subtitlesMatch[2]);
        if (!videoID) return send(res, 200, { subtitles: [] });

        const segments = await getSegments(videoID);
        if (!segments.length) return send(res, 200, { subtitles: [] });

        return send(res, 200, {
            subtitles: [{
                id: `smb-${videoID}`,
                url: `${PUBLIC_URL}/warnings/${encodeURIComponent(subtitlesMatch[2])}.srt`,
                lang: "fre"
            }]
        });
    }

    // /warnings/:id.srt
    const srtMatch = path.match(/^\/warnings\/([^/]+)\.srt$/);
    if (srtMatch) {
        const videoID = toServerVideoID(srtMatch[1]);
        if (!videoID) return send(res, 404, "Not found", "text/plain");

        return send(res, 200, buildSrt(await getSegments(videoID)), "application/x-subrip; charset=utf-8");
    }

    return send(res, 404, { error: "Not found" });
}

http.createServer((req, res) => {
    handle(req, res).catch((e) => {
        console.error(e);
        send(res, 502, { subtitles: [] }, undefined, 60);
    });
}).listen(PORT, () => console.log(`Addon Stremio sur le port ${PORT}`));
