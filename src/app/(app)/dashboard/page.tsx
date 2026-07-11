import { requireSession } from "@/lib/server/session";
import { SpotifyClient } from "@/lib/spotify/client";
import { getAllPlaylists } from "@/lib/spotify/api";
import { PlaylistGrid, type PlaylistCardData } from "@/components/PlaylistGrid";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const client = new SpotifyClient(session.accessToken!);

  const playlists = await getAllPlaylists(client);
  const ownedCount = playlists.filter(
    (p) => p.owner.id === session.user.id
  ).length;
  const totalTracks = playlists.reduce((n, p) => n + p.tracks.total, 0);

  const cards: PlaylistCardData[] = playlists.map((p) => ({
    id: p.id,
    name: p.name,
    image: p.images?.[0]?.url ?? null,
    trackCount: p.tracks.total,
    owner: p.owner.display_name ?? p.owner.id,
    owned: p.owner.id === session.user.id,
    collaborative: p.collaborative,
  }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Your crates
          </h1>
          <p className="mt-1 text-sm text-muted">
            Every playlist in your library. Open one to inspect and clean it.
          </p>
        </div>
        <dl className="flex gap-8 font-mono text-sm">
          <div>
            <dt className="text-xs tracking-widest text-muted uppercase">Playlists</dt>
            <dd className="mt-1 text-2xl text-cream">{playlists.length}</dd>
          </div>
          <div>
            <dt className="text-xs tracking-widest text-muted uppercase">Owned</dt>
            <dd className="mt-1 text-2xl text-cream">{ownedCount}</dd>
          </div>
          <div>
            <dt className="text-xs tracking-widest text-muted uppercase">Tracks</dt>
            <dd className="mt-1 text-2xl text-amber">{totalTracks.toLocaleString()}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-10">
        <PlaylistGrid playlists={cards} />
      </div>
    </>
  );
}
