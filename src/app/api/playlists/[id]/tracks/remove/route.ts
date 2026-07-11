import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { getPlaylist, removeTracksAtPositions } from "@/lib/spotify/api";
import { SpotifyApiError } from "@/lib/spotify/client";

const SPOTIFY_TRACK_URI = /^spotify:track:[A-Za-z0-9]+$/;

interface RemovalInput {
  uri: string;
  positions: number[];
}

function isValidRemovals(value: unknown): value is RemovalInput[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 200 &&
    value.every(
      (r): r is RemovalInput =>
        typeof r === "object" &&
        r !== null &&
        typeof (r as RemovalInput).uri === "string" &&
        SPOTIFY_TRACK_URI.test((r as RemovalInput).uri) &&
        Array.isArray((r as RemovalInput).positions) &&
        (r as RemovalInput).positions.every(
          (p) => typeof p === "number" && Number.isInteger(p) && p >= 0
        )
    )
  );
}

/**
 * POST /api/playlists/:id/tracks/remove
 * Body: { removals: { uri: string, positions: number[] }[] }
 *
 * User-driven selective removal from the track browser — separate
 * from /dedupe, which only ever removes tracks the duplicate
 * detector itself identified. This route removes whatever the
 * client selected, so it re-fetches the current snapshot_id
 * server-side rather than trusting one from the client.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const client = await getApiClient();
  if (!client) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;

  let body: { removals?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isValidRemovals(body.removals)) {
    return NextResponse.json(
      {
        error:
          "Body must be { removals: [{ uri: 'spotify:track:…', positions: number[] }] }, max 200 entries.",
      },
      { status: 400 }
    );
  }

  try {
    const playlist = await getPlaylist(client, id);
    await removeTracksAtPositions(client, id, body.removals, playlist.snapshot_id);
    const removedCount = body.removals.reduce((n, r) => n + r.positions.length, 0);
    return NextResponse.json({
      removed: removedCount,
      undoUris: body.removals.flatMap((r) => Array(r.positions.length).fill(r.uri)),
    });
  } catch (err) {
    const status = err instanceof SpotifyApiError && err.status === 401 ? 401 : 502;
    return NextResponse.json(
      { error: "Could not remove the selected tracks. Try again." },
      { status }
    );
  }
}
