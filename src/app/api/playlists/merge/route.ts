import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { addTracks, createPlaylist, getMe, getPlaylistTracks } from "@/lib/spotify/api";
import { SpotifyApiError } from "@/lib/spotify/client";

const PLAYLIST_ID = /^[A-Za-z0-9]+$/;

/**
 * POST /api/playlists/merge
 * Body: { sourceIds: string[], name: string }
 *
 * Non-destructive merge: creates a NEW private playlist from the
 * union of the sources (exact-ID deduplicated, source order
 * preserved). Sources are never modified — the user deletes them
 * in Spotify when they're satisfied, which is the safest UX for
 * an irreversible-feeling operation.
 */
export async function POST(req: Request) {
  const client = await getApiClient();
  if (!client) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let body: { sourceIds?: unknown; name?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { sourceIds, name } = body;
  if (
    !Array.isArray(sourceIds) ||
    sourceIds.length < 2 ||
    sourceIds.length > 10 ||
    !sourceIds.every((s) => typeof s === "string" && PLAYLIST_ID.test(s)) ||
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.length > 100
  ) {
    return NextResponse.json(
      { error: "Provide 2–10 playlist IDs and a name (≤100 chars)." },
      { status: 400 }
    );
  }

  try {
    const me = await getMe(client);

    const seen = new Set<string>();
    const uris: string[] = [];
    for (const sourceId of sourceIds as string[]) {
      const tracks = await getPlaylistTracks(client, sourceId);
      for (const { track } of tracks) {
        if (track.is_local || !track.id || seen.has(track.id)) continue;
        seen.add(track.id);
        uris.push(track.uri);
      }
    }

    if (uris.length === 0) {
      return NextResponse.json(
        { error: "The selected playlists have no streamable tracks." },
        { status: 422 }
      );
    }

    const created = await createPlaylist(
      client,
      me.id,
      name.trim(),
      `Merged from ${sourceIds.length} playlists with Vibecrate.`
    );
    await addTracks(client, created.id, uris);

    return NextResponse.json({ id: created.id, trackCount: uris.length });
  } catch (err) {
    const status = err instanceof SpotifyApiError && err.status === 401 ? 401 : 502;
    return NextResponse.json(
      { error: "Merge failed. No source playlists were modified." },
      { status }
    );
  }
}
