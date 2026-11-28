/*
 * Runs in the page context (MAIN world) on streaming sites.
 * Needed on Netflix: seeking must go through its internal player API.
 */
import { netflixSeek } from "../maze-utils/src/streaming";

window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== window || event.data?.source !== "sb-streaming") return;

    if (event.data.type === "netflix-seek" && typeof event.data.time === "number") {
        try {
            netflixSeek(window, event.data.time);
        } catch (e) {
            console.error("[SB] Netflix seek failed", e);
        }
    }
});
