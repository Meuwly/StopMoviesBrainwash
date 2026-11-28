"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { toServerVideoID, buildSrt, formatClock } = require("./addon");

test("IDs Stremio vers IDs serveur", () => {
    assert.strictEqual(toServerVideoID("tt0111161"), "imdb-tt0111161");
    assert.strictEqual(toServerVideoID("tt0903747:1:3"), "imdb-tt0903747-s1e3");
    assert.strictEqual(toServerVideoID("kitsu:123"), null);
    assert.strictEqual(toServerVideoID("tt1/../x"), null);
});

test("Heure lisible", () => {
    assert.strictEqual(formatClock(5025.7), "1:23:45");
});

test("Sous-titres d'alerte", () => {
    const srt = buildSrt([
        { segment: [100, 160], category: "nudity" },
        { segment: [10, 20], category: "sponsor" }
    ]);
    assert.strictEqual(srt,
        "1\n00:01:35,000 --> 00:01:40,000\n⚠ Nudité dans 5 s\nAvance à 0:02:40\n\n"
        + "2\n00:01:40,000 --> 00:02:40,000\n⛔ Nudité\nAvance à 0:02:40\n");
});
