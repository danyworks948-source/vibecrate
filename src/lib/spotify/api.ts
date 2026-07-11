import { SpotifyClient } from "./client";
import type {
  FullArtist,
  PlaylistTrackItem,
  PositionedTrack,
  SimplifiedPlaylist,
  SpotifyUser,
} from "./types";

const chunk = <T>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

export function getMe(client: SpotifyClient): Promise<SpotifyUser> {
  return client.get<SpotifyUser>("/me");
}

/** Every playlist in the user's library (owned + followed). */
export function getAllPlaylists(
  client: SpotifyClient
): Promise<SimplifiedPlaylist[]> {
  return client.getAllPages<SimplifiedPlaylist>("/me/playlists");
}

export function getPlaylist(
  client: SpotifyClient,
  id: string
): Promise<SimplifiedPlaylist> {
  return client.get<SimplifiedPlaylist>(
    `/playlists/${id}?fields=id,name,description,images,owner,public,collaborative,snapshot_id,tracks(total)`
  );
}

/**
 * All tracks of a playlist with their positions. Filters out
 * unavailable (null) tracks but keeps local files — they matter
 * for health scoring.
 */
export async function getPlaylistTracks(
  client: SpotifyClient,
  playlistId: string
): Promise<PositionedTrack[]> {
  const fields =
    "next,items(added_at,is_local,track(id,uri,name,duration_ms,explicit,popularity,is_local,artists(id,name),album(id,name,release_date,images)))";
  const items = await client.getAllPages<PlaylistTrackItem>(
    `/playlists/${playlistId}/tracks?fields=${encodeURIComponent(fields)}`,
    100
  );

  return items
    .map((item, position) => ({
      position,
      addedAt: item.added_at,
      track: item.track,
    }))
    .filter((t): t is PositionedTrack => t.track !== null);
}

/**
 * Resolve genres for a set of artist IDs. Spotify has no per-track
 * genre, so artist genres are the standard proxy. Batched at the
 * API max of 50 per request.
 */
export async function getArtistGenres(
  client: SpotifyClient,
  artistIds: string[]
): Promise<Map<string, string[]>> {
  const unique = [...new Set(artistIds)].filter(Boolean);
  const genreMap = new Map<string, string[]>();

  for (const batch of chunk(unique, 50)) {
    const res = await client.get<{ artists: (FullArtist | null)[] }>(
      `/artists?ids=${batch.join(",")}`
    );
    for (const artist of res.artists) {
      if (artist) genreMap.set(artist.id, artist.genres);
    }
  }
  return genreMap;
}

/** Remove specific occurrences of tracks (by URI + position), pinned to a snapshot. */
export async function removeTracksAtPositions(
  client: SpotifyClient,
  playlistId: string,
  removals: { uri: string; positions: number[] }[],
  snapshotId: string
): Promise<string> {
  let snapshot = snapshotId;
  // API max: 100 objects per request.
  for (const batch of chunk(removals, 100)) {
    const res = await client.delete<{ snapshot_id: string }>(
      `/playlists/${playlistId}/tracks`,
      { tracks: batch, snapshot_id: snapshot }
    );
    snapshot = res.snapshot_id;
  }
  return snapshot;
}

/** Append tracks to a playlist (used by merge and by undo-restore). */
export async function addTracks(
  client: SpotifyClient,
  playlistId: string,
  uris: string[]
): Promise<void> {
  for (const batch of chunk(uris, 100)) {
    await client.post(`/playlists/${playlistId}/tracks`, { uris: batch });
  }
}

/**
 * Moves a contiguous block of tracks. Payload math lives in
 * reorder.ts so it's independently unit-testable; this is a thin
 * pass-through that returns the new snapshot_id for chaining.
 */
export async function reorderPlaylistItems(
  client: SpotifyClient,
  playlistId: string,
  payload: { range_start: number; insert_before: number; range_length: number },
  snapshotId: string
): Promise<string> {
  const res = await client.put<{ snapshot_id: string }>(
    `/playlists/${playlistId}/tracks`,
    { ...payload, snapshot_id: snapshotId }
  );
  return res.snapshot_id;
}

export async function updatePlaylistDetails(
  client: SpotifyClient,
  playlistId: string,
  details: { name?: string; description?: string }
): Promise<void> {
  await client.put<void>(`/playlists/${playlistId}`, details);
}

export async function createPlaylist(
  client: SpotifyClient,
  userId: string,
  name: string,
  description: string
): Promise<{ id: string }> {
  return client.post<{ id: string }>(`/users/${userId}/playlists`, {
    name,
    description,
    public: false,
  });
}
