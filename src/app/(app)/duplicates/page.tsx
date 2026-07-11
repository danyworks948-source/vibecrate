import { requireSession } from "@/lib/server/session";
import { SpotifyClient } from "@/lib/spotify/client";
import { getAllPlaylists, getPlaylistTracks } from "@/lib/spotify/api";
import { findSimilarPlaylists } from "@/lib/analysis/similarity";
import { MergePanel } from "@/components/MergePanel";

export const dynamic = "force-dynamic";

/** Analysis caps: keep the scan bounded for very large libraries. */
const MAX_PLAYLISTS = 40;
const CONCURRENCY = 4;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    })
  );
  return results;
}

export default async function OverlapPage() {
  const session = await requireSession();
  const client = new SpotifyClient(session.accessToken!);

  const all = await getAllPlaylists(client);
  const owned = all
    .filter((p) => p.owner.id === session.user.id && p.tracks.total > 0)
    .sort((a, b) => b.tracks.total - a.tracks.total)
    .slice(0, MAX_PLAYLISTS);

  const trackSets = new Map<string, Set<string>>();
  const meta = new Map<string, { name: string; trackCount: number }>();

  await mapWithConcurrency(owned, CONCURRENCY, async (playlist) => {
    const tracks = await getPlaylistTracks(client, playlist.id);
    trackSets.set(
      playlist.id,
      new Set(tracks.map((t) => t.track.id).filter(Boolean) as string[])
    );
    meta.set(playlist.id, {
      name: playlist.name,
      trackCount: playlist.tracks.total,
    });
  });

  const pairs = findSimilarPlaylists(trackSets, 0.3).map((p) => ({
    ...p,
    aName: meta.get(p.aId)?.name ?? p.aId,
    bName: meta.get(p.bId)?.name ?? p.bId,
    aCount: meta.get(p.aId)?.trackCount ?? 0,
    bCount: meta.get(p.bId)?.trackCount ?? 0,
  }));

  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Overlapping crates
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Playlists that share a large part of their tracks. A pair near 100% is
        an accidental duplicate; anything above ~50% is a merge candidate.
        {all.length > MAX_PLAYLISTS &&
          ` Scanned your ${MAX_PLAYLISTS} largest owned playlists.`}
      </p>

      <div className="mt-8">
        <MergePanel pairs={pairs} />
      </div>
    </>
  );
}
