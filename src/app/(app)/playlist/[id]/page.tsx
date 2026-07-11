import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/server/session";
import { SpotifyApiError, SpotifyClient } from "@/lib/spotify/client";
import { getArtistGenres, getPlaylist, getPlaylistTracks } from "@/lib/spotify/api";
import { computeHealth } from "@/lib/analysis/health";
import { computeGenres, computeStats, formatDuration } from "@/lib/analysis/stats";
import { findDuplicatesInPlaylist } from "@/lib/analysis/duplicates";
import { findForgottenTracks } from "@/lib/analysis/similarity";
import { VinylDisc } from "@/components/VinylDisc";
import { CleanPanel } from "@/components/CleanPanel";
import { ExportButton } from "@/components/ExportButton";
import { TrackList } from "@/components/TrackList";
import { RenameSuggest } from "@/components/RenameSuggest";
import type { TrackRow } from "@/lib/track-row";

export const dynamic = "force-dynamic";

export default async function PlaylistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]+$/.test(id)) notFound();

  const session = await requireSession();
  const client = new SpotifyClient(session.accessToken!);

  let playlist, tracks;
  try {
    [playlist, tracks] = await Promise.all([
      getPlaylist(client, id),
      getPlaylistTracks(client, id),
    ]);
  } catch (err) {
    if (err instanceof SpotifyApiError && err.status === 404) notFound();
    throw err;
  }

  const primaryArtistIds = [
    ...new Set(tracks.map((t) => t.track.artists[0]?.id).filter(Boolean)),
  ] as string[];
  // Genre lookup is the expensive call; cap it for very large playlists.
  const artistGenres = await getArtistGenres(client, primaryArtistIds.slice(0, 250));

  const health = computeHealth(tracks);
  const stats = computeStats(tracks);
  const genres = computeGenres(tracks, artistGenres, 8);
  const dupGroups = findDuplicatesInPlaylist(tracks);
  const dupCount = dupGroups.reduce((n, g) => n + g.duplicates.length, 0);
  const forgotten = findForgottenTracks(tracks, 10);
  const canEdit = playlist.owner.id === session.user.id || playlist.collaborative;
  const isOwner = playlist.owner.id === session.user.id;

  const trackRows: TrackRow[] = tracks.map(({ position, addedAt, track }) => ({
    position,
    uri: track.uri,
    name: track.name,
    artists: track.artists.map((a) => a.name).join(", "),
    album: track.album.name,
    durationMs: track.duration_ms,
    addedAt,
    explicit: track.explicit,
  }));

  const report = {
    playlist: playlist.name,
    generatedAt: new Date().toISOString(),
    health,
    stats,
    genres,
    duplicates: dupGroups.map((g) => ({
      kind: g.kind,
      keep: g.keeper.track.name,
      remove: g.duplicates.map((d) => d.track.name),
    })),
  };

  return (
    <>
      <Link href="/dashboard" className="font-mono text-xs text-muted hover:text-cream">
        ← All crates
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-8">
        <div className="max-w-2xl">
          <h1 className="font-display text-4xl font-semibold tracking-tight">
            {playlist.name}
          </h1>
          <p className="mt-2 font-mono text-sm text-muted">
            {stats.totalTracks} tracks · {formatDuration(stats.totalDurationMs)} ·
            avg popularity {stats.avgPopularity}/100 ·{" "}
            {Math.round(stats.explicitShare * 100)}% explicit
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <ExportButton filename={`${playlist.name}-report`} report={report} />
          </div>
          {isOwner && (
            <div className="mt-4">
              <RenameSuggest playlistId={id} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-6">
          <VinylDisc score={health.score} grade={health.grade} size={140} />
          <ul className="space-y-1.5 text-sm">
            {health.components.map((c) => (
              <li key={c.label} className="flex items-center gap-3">
                <span className="w-24 text-muted">{c.label}</span>
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-raised">
                  <span
                    className="block h-full rounded-full bg-amber"
                    style={{ width: `${c.score}%` }}
                  />
                </span>
                <span className="font-mono text-xs text-muted" title={c.detail}>
                  {c.score}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <section className="mt-12 grid gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Top artists</h2>
          <ul className="mt-4 space-y-2.5">
            {stats.topArtists.map((a) => (
              <li key={a.label} className="flex items-center gap-3 text-sm">
                <span className="w-40 truncate" title={a.label}>{a.label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                  <span
                    className="block h-full rounded-full bg-amber"
                    style={{ width: `${Math.max(4, a.share * 100)}%` }}
                  />
                </span>
                <span className="w-8 text-right font-mono text-xs text-muted">
                  {a.count}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Genres & decades</h2>
          {genres.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {genres.map((g) => (
                <span
                  key={g.label}
                  className="rounded-full border border-line bg-raised px-3 py-1 text-xs"
                >
                  {g.label}{" "}
                  <span className="font-mono text-muted">{g.count}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">
              Spotify has no genre data for these artists.
            </p>
          )}
          <div className="mt-6 flex items-end gap-1.5" aria-label="Tracks per decade">
            {stats.decades.map((d) => (
              <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
                <div
                  className="w-full rounded-t bg-amber/80"
                  style={{ height: `${Math.max(6, d.share * 140)}px` }}
                  title={`${d.count} tracks`}
                />
                <span className="font-mono text-[10px] text-muted">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8">
        <CleanPanel
          playlistId={id}
          canEdit={canEdit}
          dupCount={dupCount}
          groups={dupGroups.map((g) => ({
            kind: g.kind,
            keeper: `${g.keeper.track.name} — ${g.keeper.track.artists[0]?.name ?? ""}`,
            count: g.duplicates.length,
          }))}
        />
      </section>

      <section className="mt-8">
        <TrackList
          key={playlist.snapshot_id}
          playlistId={id}
          initialTracks={trackRows}
          initialSnapshotId={playlist.snapshot_id}
          canEdit={canEdit}
        />
      </section>

      {forgotten.length > 0 && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">
            Deep cuts you may have forgotten
          </h2>
          <p className="mt-1 text-sm text-muted">The oldest additions in this crate.</p>
          <ul className="mt-4 divide-y divide-line">
            {forgotten.map(({ track, daysSinceAdded }) => (
              <li
                key={`${track.track.uri}-${track.position}`}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <span className="truncate">
                  {track.track.name}
                  <span className="text-muted">
                    {" "}
                    — {track.track.artists.map((a) => a.name).join(", ")}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {daysSinceAdded >= 0 ? `${daysSinceAdded}d ago` : "date unknown"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
