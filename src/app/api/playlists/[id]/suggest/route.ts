import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { getArtistGenres, getPlaylist, getPlaylistTracks } from "@/lib/spotify/api";
import { computeGenres, computeStats } from "@/lib/analysis/stats";
import { AiNotConfiguredError, AiRequestError, suggestPlaylistNames } from "@/lib/ai/naming";
import { SpotifyApiError } from "@/lib/spotify/client";

/**
 * POST /api/playlists/:id/suggest
 *
 * Generates 3 name + description candidates via Claude. Degrades
 * cleanly: if ANTHROPIC_API_KEY isn't set, returns a 501 with a
 * clear reason so the UI can hide the feature rather than show a
 * broken button.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const client = await getApiClient();
  if (!client) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const [playlist, tracks] = await Promise.all([
      getPlaylist(client, id),
      getPlaylistTracks(client, id),
    ]);

    const primaryArtistIds = [
      ...new Set(tracks.map((t) => t.track.artists[0]?.id).filter(Boolean)),
    ] as string[];
    const artistGenres = await getArtistGenres(client, primaryArtistIds.slice(0, 100));

    const stats = computeStats(tracks);
    const genres = computeGenres(tracks, artistGenres, 6);

    const candidates = await suggestPlaylistNames({
      currentName: playlist.name,
      trackCount: stats.totalTracks,
      topArtists: stats.topArtists.slice(0, 6).map((a) => a.label),
      topGenres: genres.map((g) => g.label),
      decades: stats.decades.map((d) => d.label),
    });

    return NextResponse.json({ candidates });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json(
        { error: "AI naming isn't configured on this deployment." },
        { status: 501 }
      );
    }
    if (err instanceof AiRequestError) {
      return NextResponse.json(
        { error: "The AI couldn't generate suggestions this time. Try again." },
        { status: 502 }
      );
    }
    if (err instanceof SpotifyApiError && err.status === 401) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
