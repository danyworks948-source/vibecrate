import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { reorderPlaylistItems } from "@/lib/spotify/api";
import { computeReorderPayload } from "@/lib/spotify/reorder";
import { SpotifyApiError } from "@/lib/spotify/client";

/**
 * POST /api/playlists/:id/reorder
 * Body: { from: number, to: number, snapshotId: string }
 *
 * Moves exactly one track. The client sends pre-move indices (its
 * current view of the list) plus the snapshot_id it last saw, so
 * Spotify rejects the write outright if the playlist changed
 * underneath it rather than silently reordering the wrong track.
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

  let body: { from?: unknown; to?: unknown; snapshotId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { from, to, snapshotId } = body;
  if (
    typeof from !== "number" ||
    typeof to !== "number" ||
    from < 0 ||
    to < 0 ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    typeof snapshotId !== "string" ||
    snapshotId.length === 0
  ) {
    return NextResponse.json(
      { error: "Body must be { from: int, to: int, snapshotId: string }." },
      { status: 400 }
    );
  }

  const payload = computeReorderPayload(from, to);
  if (!payload) {
    return NextResponse.json({ snapshotId, moved: false });
  }

  try {
    const newSnapshot = await reorderPlaylistItems(client, id, payload, snapshotId);
    return NextResponse.json({ snapshotId: newSnapshot, moved: true });
  } catch (err) {
    if (err instanceof SpotifyApiError) {
      if (err.status === 401) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
      }
      if (err.status >= 400 && err.status < 500) {
        // Most commonly a stale snapshot_id (playlist changed elsewhere)
        // or an out-of-range index. Surface Spotify's own message.
        return NextResponse.json(
          { error: `Could not reorder: ${err.message}. Try refreshing the page.` },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: `Spotify error: ${err.message}` },
        { status: 502 }
      );
    }
    return NextResponse.json({ error: "Could not reorder tracks." }, { status: 500 });
  }
}
