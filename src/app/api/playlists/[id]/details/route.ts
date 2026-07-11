import { NextResponse } from "next/server";
import { getApiClient } from "@/lib/server/session";
import { updatePlaylistDetails } from "@/lib/spotify/api";
import { SpotifyApiError } from "@/lib/spotify/client";

/**
 * PATCH /api/playlists/:id/details
 * Body: { name?: string, description?: string }
 *
 * At least one field is required. Spotify caps playlist name at
 * ~100 chars in practice and description at 300; we enforce the
 * same so the error surfaces before the round trip, not after.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const client = await getApiClient();
  if (!client) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;

  let body: { name?: unknown; description?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { name, description } = body;
  const hasName = typeof name === "string" && name.trim().length > 0;
  const hasDescription = typeof description === "string";

  if (!hasName && !hasDescription) {
    return NextResponse.json(
      { error: "Provide a name and/or description to update." },
      { status: 400 }
    );
  }
  if (hasName && (name as string).length > 100) {
    return NextResponse.json(
      { error: "Playlist names must be 100 characters or fewer." },
      { status: 400 }
    );
  }
  if (hasDescription && (description as string).length > 300) {
    return NextResponse.json(
      { error: "Descriptions must be 300 characters or fewer." },
      { status: 400 }
    );
  }

  try {
    await updatePlaylistDetails(client, id, {
      ...(hasName ? { name: (name as string).trim() } : {}),
      ...(hasDescription ? { description: description as string } : {}),
    });
    return NextResponse.json({ updated: true });
  } catch (err) {
    const status = err instanceof SpotifyApiError && err.status === 401 ? 401 : 502;
    return NextResponse.json(
      { error: "Could not update the playlist. Try again." },
      { status }
    );
  }
}
