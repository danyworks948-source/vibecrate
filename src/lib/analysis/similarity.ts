import type { PositionedTrack } from "../spotify/types";

export interface SimilarPair {
  aId: string;
  bId: string;
  /** Jaccard similarity of track-ID sets, 0–1. */
  similarity: number;
  sharedTracks: number;
}

/**
 * Pairwise Jaccard similarity across playlists. Pairs above the
 * threshold are candidates for merging; a pair at ~1.0 is an
 * accidental duplicate playlist.
 *
 * O(n²) over playlists but each comparison is set-intersection over
 * hashed IDs — fine for libraries in the hundreds of playlists.
 */
export function findSimilarPlaylists(
  trackSets: Map<string, Set<string>>,
  threshold = 0.4
): SimilarPair[] {
  const ids = [...trackSets.keys()];
  const pairs: SimilarPair[] = [];

  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = trackSets.get(ids[i])!;
      const b = trackSets.get(ids[j])!;
      if (a.size === 0 || b.size === 0) continue;

      // Iterate the smaller set for the intersection.
      const [small, large] = a.size <= b.size ? [a, b] : [b, a];
      let shared = 0;
      for (const id of small) if (large.has(id)) shared++;

      const union = a.size + b.size - shared;
      const similarity = union === 0 ? 0 : shared / union;

      if (similarity >= threshold) {
        pairs.push({
          aId: ids[i],
          bId: ids[j],
          similarity,
          sharedTracks: shared,
        });
      }
    }
  }

  return pairs.sort((a, b) => b.similarity - a.similarity);
}

export interface ForgottenTrack {
  track: PositionedTrack;
  daysSinceAdded: number;
}

/**
 * "Crate digging" — the oldest additions in a playlist. addedAt of
 * null (very old Spotify data) is treated as oldest of all.
 */
export function findForgottenTracks(
  tracks: PositionedTrack[],
  limit = 20
): ForgottenTrack[] {
  const now = Date.now();
  return [...tracks]
    .sort((a, b) => {
      const at = a.addedAt ? Date.parse(a.addedAt) : 0;
      const bt = b.addedAt ? Date.parse(b.addedAt) : 0;
      return at - bt;
    })
    .slice(0, limit)
    .map((t) => ({
      track: t,
      daysSinceAdded: t.addedAt
        ? Math.round((now - Date.parse(t.addedAt)) / 86_400_000)
        : -1,
    }));
}
