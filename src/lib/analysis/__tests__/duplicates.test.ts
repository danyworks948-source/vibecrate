import { describe, expect, it } from "vitest";
import type { PositionedTrack, SpotifyTrack } from "../../spotify/types";
import { buildRemovalPlan, findDuplicatesInPlaylist } from "../duplicates";
import { fuzzyKey, normalizeTitle } from "../normalize";

let uid = 0;
function track(overrides: Partial<SpotifyTrack> = {}): SpotifyTrack {
  uid++;
  return {
    id: `id${uid}`,
    uri: `spotify:track:id${uid}`,
    name: "Song",
    duration_ms: 200_000,
    explicit: false,
    popularity: 50,
    is_local: false,
    artists: [{ id: "a1", name: "Artist" }],
    album: { id: "al1", name: "Album", release_date: "2020-01-01", images: [] },
    ...overrides,
  };
}

function positioned(
  t: SpotifyTrack,
  position: number,
  addedAt = "2024-01-01T00:00:00Z"
): PositionedTrack {
  return { position, addedAt, track: t };
}

describe("normalizeTitle", () => {
  it("strips remaster markers but keeps remix markers", () => {
    expect(normalizeTitle("Song - Remastered 2011")).toBe("song");
    expect(normalizeTitle("Song (2009 Remaster)")).toBe("song");
    expect(normalizeTitle("Song - Radio Edit")).toBe("song");
    expect(normalizeTitle("Song - Acoustic Remix")).toContain("remix");
  });

  it("normalizes punctuation and case", () => {
    expect(normalizeTitle("Don't Stop Me Now!")).toBe("dont stop me now");
  });
});

describe("findDuplicatesInPlaylist", () => {
  it("finds exact ID duplicates and keeps the earliest-added copy", () => {
    const t = track();
    const dupe = { ...t }; // same ID, re-added later
    const groups = findDuplicatesInPlaylist([
      positioned(dupe, 0, "2024-06-01T00:00:00Z"),
      positioned(t, 5, "2023-01-01T00:00:00Z"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].kind).toBe("exact");
    expect(groups[0].keeper.position).toBe(5); // earliest added_at wins
    expect(groups[0].duplicates.map((d) => d.position)).toEqual([0]);
  });

  it("finds fuzzy duplicates across different track IDs (remaster case)", () => {
    const original = track({ name: "Bohemian Rhapsody" });
    const remaster = track({
      name: "Bohemian Rhapsody - Remastered 2011",
      duration_ms: original.duration_ms + 1500, // within 3s tolerance
    });
    const groups = findDuplicatesInPlaylist([
      positioned(original, 0),
      positioned(remaster, 1),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].kind).toBe("fuzzy");
  });

  it("does NOT merge same-title tracks with very different durations", () => {
    const radioEdit = track({ name: "One More Time", duration_ms: 180_000 });
    const extended = track({ name: "One More Time", duration_ms: 420_000 });
    const groups = findDuplicatesInPlaylist([
      positioned(radioEdit, 0),
      positioned(extended, 1),
    ]);
    expect(groups).toHaveLength(0);
  });

  it("does NOT match same title by different artists", () => {
    const a = track({ name: "Hurt", artists: [{ id: "x", name: "Nine Inch Nails" }] });
    const b = track({ name: "Hurt", artists: [{ id: "y", name: "Johnny Cash" }] });
    expect(fuzzyKey(a)).not.toBe(fuzzyKey(b));
    expect(findDuplicatesInPlaylist([positioned(a, 0), positioned(b, 1)])).toHaveLength(0);
  });

  it("skips local files", () => {
    const local = track({ is_local: true, id: null });
    const groups = findDuplicatesInPlaylist([
      positioned(local, 0),
      positioned({ ...local }, 1),
    ]);
    expect(groups).toHaveLength(0);
  });
});

describe("buildRemovalPlan", () => {
  it("groups positions per URI and preserves the undo manifest", () => {
    const t = track();
    const groups = findDuplicatesInPlaylist([
      positioned(t, 0, "2023-01-01T00:00:00Z"),
      positioned({ ...t }, 3, "2024-01-01T00:00:00Z"),
      positioned({ ...t }, 7, "2024-06-01T00:00:00Z"),
    ]);
    const plan = buildRemovalPlan(groups);

    expect(plan.totalRemoved).toBe(2);
    expect(plan.removals).toEqual([{ uri: t.uri, positions: [3, 7] }]);
    expect(plan.removedUris).toEqual([t.uri, t.uri]);
  });
});
