import type { PositionedTrack } from "../spotify/types";

export interface CountEntry {
  label: string;
  count: number;
  /** Share of total, 0–1. */
  share: number;
}

export interface PlaylistStats {
  totalTracks: number;
  totalDurationMs: number;
  avgPopularity: number;
  explicitShare: number;
  topArtists: CountEntry[];
  decades: CountEntry[];
  /** Tracks added per month, oldest → newest, for the timeline chart. */
  addedTimeline: { month: string; count: number }[];
}

const toEntries = (
  counts: Map<string, number>,
  total: number,
  limit: number
): CountEntry[] =>
  [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count, share: count / total }));

export function computeStats(tracks: PositionedTrack[]): PlaylistStats {
  const total = tracks.length || 1;

  const artistCounts = new Map<string, number>();
  const decadeCounts = new Map<string, number>();
  const monthCounts = new Map<string, number>();
  let durationMs = 0;
  let popularitySum = 0;
  let explicitCount = 0;

  for (const { track, addedAt } of tracks) {
    durationMs += track.duration_ms;
    popularitySum += track.popularity ?? 0;
    if (track.explicit) explicitCount++;

    for (const artist of track.artists) {
      artistCounts.set(artist.name, (artistCounts.get(artist.name) ?? 0) + 1);
    }

    const year = Number(track.album.release_date?.slice(0, 4));
    if (year >= 1900) {
      const decade = `${Math.floor(year / 10) * 10}s`;
      decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
    }

    if (addedAt) {
      const month = addedAt.slice(0, 7); // YYYY-MM
      monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
    }
  }

  return {
    totalTracks: tracks.length,
    totalDurationMs: durationMs,
    avgPopularity: Math.round(popularitySum / total),
    explicitShare: explicitCount / total,
    topArtists: toEntries(artistCounts, tracks.length, 8),
    decades: [...decadeCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, count]) => ({ label, count, share: count / total })),
    addedTimeline: [...monthCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, count]) => ({ month, count })),
  };
}

/**
 * Genre breakdown from an artist→genres map (Spotify only exposes
 * genres at the artist level). Each track votes once per genre of
 * its primary artist.
 */
export function computeGenres(
  tracks: PositionedTrack[],
  artistGenres: Map<string, string[]>,
  limit = 10
): CountEntry[] {
  const counts = new Map<string, number>();
  let voters = 0;

  for (const { track } of tracks) {
    const primary = track.artists[0];
    if (!primary) continue;
    const genres = artistGenres.get(primary.id) ?? [];
    if (genres.length === 0) continue;
    voters++;
    for (const genre of genres) {
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }

  return toEntries(counts, Math.max(1, voters), limit);
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} hr ${m} min` : `${m} min`;
}
