import type { SpotifyTrack } from "../spotify/types";

/**
 * Suffixes that mark a re-release of the same recording. We strip
 * these so "Song - Remastered 2011" matches "Song". Deliberately
 * NOT stripped: "live", "acoustic", "remix" — those are different
 * recordings a user usually wants to keep.
 */
const SAME_RECORDING_MARKERS =
  /\s*[-–(\[]\s*(remaster(ed)?( \d{4})?|\d{4} remaster(ed)?|single version|album version|radio edit|bonus track|deluxe( edition)?|expanded( edition)?|anniversary( edition)?)\s*[)\]]?\s*$/i;

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(SAME_RECORDING_MARKERS, "")
    .replace(/["'’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function normalizeArtists(artists: { name: string }[]): string {
  return artists
    .map((a) => a.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""))
    .sort()
    .join("|");
}

/**
 * Fuzzy identity key for a track: same normalized title + same
 * artist set. Duration is checked separately with a tolerance
 * window rather than baked into the key.
 */
export function fuzzyKey(track: SpotifyTrack): string {
  return `${normalizeTitle(track.name)}::${normalizeArtists(track.artists)}`;
}

/** Two durations count as "the same recording" within 3 seconds. */
export function durationsMatch(aMs: number, bMs: number): boolean {
  return Math.abs(aMs - bMs) <= 3000;
}
