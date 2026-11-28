import type { VideoID } from "./video";

/**
 * Support for streaming platforms (Netflix, Prime Video, Disney+).
 *
 * Video IDs are prefixed with the platform name (ex: "netflix-81234567")
 * so they never collide with YouTube IDs on the server.
 */
export enum StreamingPlatform {
    Netflix = "netflix",
    PrimeVideo = "prime",
    DisneyPlus = "disney",
    // Stremio uses IMDb IDs, shared with the Stremio addon (stremio-addon/)
    Stremio = "imdb"
}

/**
 * The SponsorBlock server only accepts 11-char YouTube IDs for the "YouTube" service.
 * "Spotify" is its only service that accepts any ID, so streaming IDs are stored under it.
 */
export const STREAMING_SERVER_SERVICE = "Spotify";

const AMAZON_HOST_REGEX = /(^|\.)amazon\.[a-z.]+$/;

export function getStreamingPlatform(url?: string): StreamingPlatform | null {
    let host: string;
    let path: string;
    try {
        const urlObject = new URL(url || document.URL);
        host = urlObject.hostname;
        path = urlObject.pathname;
    } catch (e) {
        return null;
    }

    if (host === "netflix.com" || host.endsWith(".netflix.com")) return StreamingPlatform.Netflix;
    if (host === "disneyplus.com" || host.endsWith(".disneyplus.com")) return StreamingPlatform.DisneyPlus;
    if (host === "primevideo.com" || host.endsWith(".primevideo.com")) return StreamingPlatform.PrimeVideo;
    if (host === "web.stremio.com") return StreamingPlatform.Stremio;
    if (AMAZON_HOST_REGEX.test(host) && path.startsWith("/gp/video/")) return StreamingPlatform.PrimeVideo;

    return null;
}

export function isStreamingVideoID(id: string | null | undefined): boolean {
    return !!id && Object.values(StreamingPlatform).some((p) => id.startsWith(p + "-"));
}

/**
 * Server "service" to use for a video ID, or undefined for YouTube
 */
export function getServerServiceForVideoID(id: string | null | undefined): string | undefined {
    return isStreamingVideoID(id) ? STREAMING_SERVER_SERVICE : undefined;
}

export function getStreamingVideoID(url?: string): VideoID | null {
    url ||= document.URL;
    const platform = getStreamingPlatform(url);
    if (!platform) return null;

    let path: string;
    let hash: string;
    try {
        const urlObject = new URL(url);
        path = urlObject.pathname;
        hash = urlObject.hash;
    } catch (e) {
        return null;
    }

    switch (platform) {
        case StreamingPlatform.Netflix: {
            // https://www.netflix.com/watch/81234567
            const id = path.match(/\/watch\/(\d+)/)?.[1];
            return id ? `${platform}-${id}` as VideoID : null;
        }
        case StreamingPlatform.DisneyPlus: {
            // https://www.disneyplus.com/video/<id> or /play/<id>
            const id = path.match(/\/(?:video|play)\/([A-Za-z0-9-]+)/)?.[1];
            return id ? `${platform}-${id}` as VideoID : null;
        }
        case StreamingPlatform.Stremio: {
            // https://web.stremio.com/#/player/<stream>/<transport>/<transport>/<type>/<id>/<videoId>
            // videoId: "tt0111161" (movie) or "tt0903747:1:3" (episode)
            const parts = hash.match(/^#\/player\/[^/]*\/[^/]*\/[^/]*\/[^/]*\/[^/]*\/([^/?]+)/);
            if (!parts) return null;

            let videoId: string;
            try {
                videoId = decodeURIComponent(parts[1]);
            } catch (e) {
                return null;
            }

            const match = videoId.match(/^(tt\d{1,10})(?::(\d{1,4}):(\d{1,5}))?$/);
            if (!match) return null;
            return `${platform}-${match[1]}${match[2] ? `-s${Number(match[2])}e${Number(match[3])}` : ""}` as VideoID;
        }
        case StreamingPlatform.PrimeVideo: {
            // https://www.primevideo.com/detail/<ASIN>/ or https://www.amazon.fr/gp/video/detail/<ASIN>/
            const id = path.match(/\/detail\/(?:[^/]+\/)?([A-Z0-9]{10,})/i)?.[1];
            if (!id) return null;

            // Only when the player is open, the URL is the same for every episode
            if (!isPrimePlayerOpen()) return null;

            const episode = getPrimeEpisode();
            return `${platform}-${id}${episode ? "-" + episode : ""}` as VideoID;
        }
    }
}

function isPrimePlayerOpen(): boolean {
    const player = document.querySelector(".atvwebplayersdk-overlays-container, .webPlayerSDKContainer video");
    return !!player;
}

/**
 * Ex: "Season 1, Ep. 3 Title" / "Saison 1 ép. 3" => "s1e3"
 */
function getPrimeEpisode(): string | null {
    const subtitle = document.querySelector(".atvwebplayersdk-subtitle-text")?.textContent;
    const match = subtitle?.match(/(\d+)\D{1,15}?(\d+)/);
    return match ? `s${match[1]}e${match[2]}` : null;
}

/**
 * Netflix crashes (error M7375) when video.currentTime is changed directly.
 * Its internal player API has to be used from the page context.
 *
 * @returns true if the seek was handled
 */
export function seekStreaming(timeInSeconds: number): boolean {
    if (getStreamingPlatform() !== StreamingPlatform.Netflix) return false;

    const timeInMs = Math.round(timeInSeconds * 1000);

    // Firefox: content scripts can reach the page directly
    const pageWindow = (window as unknown as { wrappedJSObject?: unknown }).wrappedJSObject;
    if (pageWindow) {
        try {
            if (netflixSeek(pageWindow, timeInMs)) return true;
        } catch (e) {
            console.error("[SB] Netflix seek failed", e);
        }
    }

    // Chrome: handled by the script running in the page (streamingPage.ts)
    window.postMessage({ source: "sb-streaming", type: "netflix-seek", time: timeInMs }, "/");
    return true;
}

export function netflixSeek(pageWindow: unknown, timeInMs: number): boolean {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const videoPlayer = (pageWindow as any)?.netflix?.appContext?.state?.playerApp?.getAPI?.()?.videoPlayer;
    const sessionID = videoPlayer?.getAllPlayerSessionIds?.()?.find((id: string) => id.startsWith("watch"))
        ?? videoPlayer?.getAllPlayerSessionIds?.()?.[0];
    const player = sessionID ? videoPlayer.getVideoPlayerBySessionId(sessionID) : null;
    if (!player) return false;

    player.seek(timeInMs);
    return true;
}
