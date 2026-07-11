import { describe, expect, it } from "vitest";
import type { PositionedTrack, SpotifyTrack } from "../../spotify/types";
import { computeHealth } from "../health";
import { findSimilarPlaylists } from "../similarity";

let uid = 0;
function make(name: string, artistId: string, addedAt: string): PositionedTrack {
  uid++;
  const track: SpotifyTrack = {
    id: `id${uid}`,
    uri: `spotify:track:id${uid}`,
    name,
    duration_ms: 200_000,
    explicit: false,
    popularity: 50,
    is_local: false,
    artists: [{ id: artistId, name: artistId }],
    album: { id: "al", name: "Album", release_date: "2020", images: [] },
  };
  return { position: uid, addedAt, track };
}

describe("computeHealth", () => {
  it("scores an empty playlist as 0 / D", () => {
    const report = computeHealth([]);
    expect(report.score).toBe(0);
    expect(report.grade).toBe("D");
  });

  it("gives a fresh, varied, clean playlist a high grade", () => {
    const now = new Date().toISOString();
    const tracks = Array.from({ length: 40 }, (_, i) =>
      make(`Track ${i}`, `artist${i % 20}`, now)
    );
    const report = computeHealth(tracks);
    expect(report.score).toBeGreaterThanOrEqual(85);
    expect(report.grade).toBe("A");
  });

  it("penalizes staleness", () => {
    const old = "2021-01-01T00:00:00Z";
    const tracks = Array.from({ length: 40 }, (_, i) =>
      make(`Track ${i}`, `artist${i % 20}`, old)
    );
    const report = computeHealth(tracks);
    const freshness = report.components.find((c) => c.label === "Freshness")!;
    expect(freshness.score).toBe(0);
  });

  it("weights sum to 1", () => {
    const report = computeHealth([make("a", "a", new Date().toISOString())]);
    const total = report.components.reduce((s, c) => s + c.weight, 0);
    expect(total).toBeCloseTo(1);
  });
});

describe("findSimilarPlaylists", () => {
  it("detects near-identical playlists and ignores unrelated ones", () => {
    const sets = new Map<string, Set<string>>([
      ["p1", new Set(["a", "b", "c", "d"])],
      ["p2", new Set(["a", "b", "c", "e"])], // 3/5 = 0.6 vs p1
      ["p3", new Set(["x", "y", "z"])],
    ]);
    const pairs = findSimilarPlaylists(sets, 0.4);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ aId: "p1", bId: "p2", sharedTracks: 3 });
    expect(pairs[0].similarity).toBeCloseTo(0.6);
  });

  it("handles empty sets without dividing by zero", () => {
    const sets = new Map<string, Set<string>>([
      ["p1", new Set()],
      ["p2", new Set(["a"])],
    ]);
    expect(findSimilarPlaylists(sets)).toHaveLength(0);
  });
});
