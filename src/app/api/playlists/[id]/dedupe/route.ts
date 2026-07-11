import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { getPlaylist, getPlaylistTracks, removeTracksAtPositions } from "@/lib/spotify/api";
import { buildRemovalPlan, findDuplicatesInPlaylist } from "@/lib/analysis/duplicates";
import { SpotifyApiError } from "@/lib/spotify/client";

/**
 * POST /api/playlists/:id/dedupe
 *
 * Recomputes duplicates server-side at execution time (never trusts
 * a client-supplied removal list) and pins the removal to the
 * playlist's current snapshot_id so a concurrent edit can't shift
 * positions under us. Returns the removed URIs as an undo manifest.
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

    const groups = findDuplicatesInPlaylist(tracks);
    const plan = buildRemovalPlan(groups);

    if (plan.totalRemoved === 0) {
      return NextResponse.json({ removed: 0, undoUris: [] });
    }

    await removeTracksAtPositions(
      client,
      id,
      plan.removals,
      playlist.snapshot_id
    );

    return NextResponse.json({
      removed: plan.totalRemoved,
      undoUris: plan.removedUris,
    });
  } catch (err) {
    if (err instanceof SpotifyApiError) {
      return NextResponse.json(
        { error: `Spotify error: ${err.message}` },
        { status: err.status === 401 ? 401 : 502 }
      );
    }
    return NextResponse.json(
      { error: "Could not clean this playlist. Try again." },
      { status: 500 }
    );
  }
}
