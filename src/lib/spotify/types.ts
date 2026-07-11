/**
 * Minimal, hand-rolled types for the subset of the Spotify Web API
 * Vibecrate consumes. Kept narrow on purpose: we type what we use.
 */

export interface Paging<T> {
  href: string;
  items: T[];
  limit: number;
  next: string | null;
  offset: number;
  total: number;
}

export interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyUser {
  id: string;
  display_name: string | null;
  images?: SpotifyImage[];
}

export interface SimplifiedPlaylist {
  id: string;
  name: string;
  description: string | null;
  images: SpotifyImage[] | null;
  owner: SpotifyUser;
  public: boolean | null;
  collaborative: boolean;
  snapshot_id: string;
  tracks: { href: string; total: number };
}

export interface SpotifyArtist {
  id: string;
  name: string;
}

export interface FullArtist extends SpotifyArtist {
  genres: string[];
  images: SpotifyImage[];
  popularity: number;
}

export interface SpotifyAlbum {
  id: string;
  name: string;
  release_date: string; // "2019", "2019-06", or "2019-06-14"
  images: SpotifyImage[];
}

export interface SpotifyTrack {
  id: string | null; // null for local files
  uri: string;
  name: string;
  duration_ms: number;
  explicit: boolean;
  popularity: number;
  is_local: boolean;
  artists: SpotifyArtist[];
  album: SpotifyAlbum;
}

export interface PlaylistTrackItem {
  added_at: string | null;
  added_by: { id: string } | null;
  is_local: boolean;
  track: SpotifyTrack | null; // null for removed/unavailable tracks
}

export interface FullPlaylist extends SimplifiedPlaylist {
  tracks: Paging<PlaylistTrackItem> & { href: string; total: number };
}

/** A playlist track with its position in the playlist attached. */
export interface PositionedTrack {
  position: number;
  addedAt: string | null;
  track: SpotifyTrack;
}
