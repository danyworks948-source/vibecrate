import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { addTracks } from "@/lib/spotify/api";
import { SpotifyApiError } from "@/lib/spotify/client";

const SPOTIFY_TRACK_URI = /^spotify:track:[A-Za-z0-9]+$/;
const MAX_RESTORE = 500;

/**
 * POST /api/playlists/:id/restore
 * Body: { uris: string[] }
 *
 * Undo for a dedupe: re-adds the removed tracks. They're appended
 * to the end of the playlist — Spotify's add endpoint can't restore
 * arbitrary per-track positions, and we surface that in the UI
 * rather than pretending otherwise.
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

  let uris: unknown;
  try {
    ({ uris } = (await req.json()) as { uris?: unknown });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (
    !Array.isArray(uris) ||
    uris.length === 0 ||
    uris.length > MAX_RESTORE ||
    !uris.every((u) => typeof u === "string" && SPOTIFY_TRACK_URI.test(u))
  ) {
    return NextResponse.json(
      { error: "Body must be { uris: spotify:track:…[] }, max 500." },
      { status: 400 }
    );
  }

  try {
    await addTracks(client, id, uris as string[]);
    return NextResponse.json({ restored: uris.length });
  } catch (err) {
    const status = err instanceof SpotifyApiError && err.status === 401 ? 401 : 502;
    return NextResponse.json(
      { error: "Could not restore tracks. Try again." },
      { status }
    );
  }
}
