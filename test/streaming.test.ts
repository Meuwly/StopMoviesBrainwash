/**
 * @jest-environment jsdom
 */

import { getServerServiceForVideoID, getStreamingPlatform, getStreamingVideoID, isStreamingVideoID, StreamingPlatform } from "../maze-utils/src/streaming";

describe("Streaming platforms", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("Detects platforms", () => {
        expect(getStreamingPlatform("https://www.netflix.com/watch/81234567")).toBe(StreamingPlatform.Netflix);
        expect(getStreamingPlatform("https://www.disneyplus.com/video/abc")).toBe(StreamingPlatform.DisneyPlus);
        expect(getStreamingPlatform("https://www.primevideo.com/detail/0ABC")).toBe(StreamingPlatform.PrimeVideo);
        expect(getStreamingPlatform("https://www.amazon.fr/gp/video/detail/B0ABCDEFGH")).toBe(StreamingPlatform.PrimeVideo);
        expect(getStreamingPlatform("https://www.amazon.fr/dp/B0ABCDEFGH")).toBeNull();
        expect(getStreamingPlatform("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
        expect(getStreamingPlatform("https://evilnetflix.com/watch/1")).toBeNull();
    });

    it("Netflix ID", () => {
        expect(getStreamingVideoID("https://www.netflix.com/watch/81234567?trackId=1")).toBe("netflix-81234567");
        expect(getStreamingVideoID("https://www.netflix.com/browse")).toBeNull();
    });

    it("Disney+ ID", () => {
        expect(getStreamingVideoID("https://www.disneyplus.com/fr-fr/video/1a2b-3c4d")).toBe("disney-1a2b-3c4d");
        expect(getStreamingVideoID("https://www.disneyplus.com/play/xyz-123")).toBe("disney-xyz-123");
        expect(getStreamingVideoID("https://www.disneyplus.com/home")).toBeNull();
    });

    it("Prime Video ID needs the player", () => {
        const url = "https://www.primevideo.com/detail/0KRGHGZCHKS920ZQGY5LBRF7MA/ref=atv_hm";
        expect(getStreamingVideoID(url)).toBeNull();

        document.body.innerHTML = `<div class="atvwebplayersdk-overlays-container"></div>`;
        expect(getStreamingVideoID(url)).toBe("prime-0KRGHGZCHKS920ZQGY5LBRF7MA");

        document.body.innerHTML += `<div class="atvwebplayersdk-subtitle-text">Saison 2, ép. 5 Le titre</div>`;
        expect(getStreamingVideoID(url)).toBe("prime-0KRGHGZCHKS920ZQGY5LBRF7MA-s2e5");
    });

    it("Stremio ID (same format as the Stremio addon)", () => {
        expect(getStreamingVideoID("https://web.stremio.com/#/player/abc/x/y/movie/tt0111161/tt0111161")).toBe("imdb-tt0111161");
        expect(getStreamingVideoID("https://web.stremio.com/#/player/abc/x/y/series/tt0903747/tt0903747%3A1%3A3")).toBe("imdb-tt0903747-s1e3");
        expect(getStreamingVideoID("https://web.stremio.com/#/player/abc/x/y/series/kitsu%3A1/kitsu%3A1%3A2")).toBeNull();
        expect(getStreamingVideoID("https://web.stremio.com/#/discover")).toBeNull();
    });

    it("Server service", () => {
        expect(isStreamingVideoID("netflix-81234567")).toBe(true);
        expect(isStreamingVideoID("dQw4w9WgXcQ")).toBe(false);
        expect(getServerServiceForVideoID("netflix-81234567")).toBe("Spotify");
        expect(getServerServiceForVideoID("dQw4w9WgXcQ")).toBeUndefined();
    });
});
