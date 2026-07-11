import type { PositionedTrack } from "../spotify/types";
import { durationsMatch, fuzzyKey } from "./normalize";

export type DuplicateKind = "exact" | "fuzzy";

export interface DuplicateGroup {
  kind: DuplicateKind;
  /** The occurrence we keep — the earliest-added, earliest-positioned one. */
  keeper: PositionedTrack;
  /** Occurrences flagged for removal. */
  duplicates: PositionedTrack[];
}

export interface RemovalPlan {
  /** Payload shape for Spotify's DELETE /playlists/{id}/tracks. */
  removals: { uri: string; positions: number[] }[];
  /** URIs removed, kept for undo (restore appends them back). */
  removedUris: string[];
  totalRemoved: number;
}

const byAddedThenPosition = (a: PositionedTrack, b: PositionedTrack) => {
  const at = a.addedAt ? Date.parse(a.addedAt) : Infinity;
  const bt = b.addedAt ? Date.parse(b.addedAt) : Infinity;
  return at - bt || a.position - b.position;
};

/**
 * Finds duplicates inside a single playlist.
 *
 * Pass 1 (exact): same track ID appearing more than once.
 * Pass 2 (fuzzy): different IDs, but same normalized title + artist
 * set + duration within tolerance — the "album version vs remaster
 * vs single" problem. Local files are skipped: they have no stable
 * identity to match on.
 */
export function findDuplicatesInPlaylist(
  tracks: PositionedTrack[]
): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];
  const consumed = new Set<number>(); // positions already in a group

  // Pass 1: exact ID duplicates.
  const byId = new Map<string, PositionedTrack[]>();
  for (const t of tracks) {
    if (t.track.is_local || !t.track.id) continue;
    const list = byId.get(t.track.id) ?? [];
    list.push(t);
    byId.set(t.track.id, list);
  }
  for (const occurrences of byId.values()) {
    if (occurrences.length < 2) continue;
    const sorted = [...occurrences].sort(byAddedThenPosition);
    sorted.forEach((t) => consumed.add(t.position));
    groups.push({
      kind: "exact",
      keeper: sorted[0],
      duplicates: sorted.slice(1),
    });
  }

  // Pass 2: fuzzy duplicates among what's left.
  const byFuzzy = new Map<string, PositionedTrack[]>();
  for (const t of tracks) {
    if (t.track.is_local || !t.track.id || consumed.has(t.position)) continue;
    const key = fuzzyKey(t.track);
    const list = byFuzzy.get(key) ?? [];
    list.push(t);
    byFuzzy.set(key, list);
  }
  for (const candidates of byFuzzy.values()) {
    if (candidates.length < 2) continue;
    // Cluster by duration tolerance so a 3-minute edit and a
    // 9-minute extended mix with the same title don't collapse.
    const clusters: PositionedTrack[][] = [];
    for (const t of [...candidates].sort(byAddedThenPosition)) {
      const home = clusters.find((c) =>
        durationsMatch(c[0].track.duration_ms, t.track.duration_ms)
      );
      if (home) home.push(t);
      else clusters.push([t]);
    }
    for (const cluster of clusters) {
      if (cluster.length < 2) continue;
      groups.push({
        kind: "fuzzy",
        keeper: cluster[0],
        duplicates: cluster.slice(1),
      });
    }
  }

  return groups.sort((a, b) => a.keeper.position - b.keeper.position);
}

/**
 * Converts duplicate groups into the exact payload Spotify's removal
 * endpoint expects. Positions are grouped per URI because the API
 * removes by (uri, positions[]).
 */
export function buildRemovalPlan(groups: DuplicateGroup[]): RemovalPlan {
  const positionsByUri = new Map<string, number[]>();
  const removedUris: string[] = [];

  for (const group of groups) {
    for (const dup of group.duplicates) {
      const positions = positionsByUri.get(dup.track.uri) ?? [];
      positions.push(dup.position);
      positionsByUri.set(dup.track.uri, positions);
      removedUris.push(dup.track.uri);
    }
  }

  return {
    removals: [...positionsByUri.entries()].map(([uri, positions]) => ({
      uri,
      positions: positions.sort((a, b) => a - b),
    })),
    removedUris,
    totalRemoved: removedUris.length,
  };
}
