export interface TrackRow {
  position: number;
  uri: string;
  name: string;
  artists: string;
  album: string;
  durationMs: number;
  addedAt: string | null;
  explicit: boolean;
}

export function formatTrackDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
