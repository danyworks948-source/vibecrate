import type { PositionedTrack } from "../spotify/types";
import { findDuplicatesInPlaylist } from "./duplicates";

export interface HealthComponent {
  label: string;
  /** 0–100 */
  score: number;
  /** Weight in the composite, sums to 1 across components. */
  weight: number;
  detail: string;
}

export interface HealthReport {
  /** 0–100 composite. */
  score: number;
  grade: "A" | "B" | "C" | "D";
  components: HealthComponent[];
}

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

const gradeFor = (score: number): HealthReport["grade"] =>
  score >= 85 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : "D";

/**
 * Composite playlist health. Each component is a 0–100 subscore:
 *
 * - Cleanliness: % of tracks that are not duplicates.
 * - Availability: % of tracks that are streamable (not local files).
 * - Freshness: days since the last track was added, on a decaying
 *   scale — a playlist untouched for 2 years scores near zero.
 * - Variety: distinct primary artists relative to size, so a
 *   200-track playlist with 5 artists is flagged as monotonous.
 * - Size: soft penalty outside the 15–300 track "usable" band.
 */
export function computeHealth(tracks: PositionedTrack[]): HealthReport {
  const total = tracks.length;

  if (total === 0) {
    return {
      score: 0,
      grade: "D",
      components: [
        {
          label: "Empty playlist",
          score: 0,
          weight: 1,
          detail: "No tracks to evaluate.",
        },
      ],
    };
  }

  const dupCount = findDuplicatesInPlaylist(tracks).reduce(
    (n, g) => n + g.duplicates.length,
    0
  );
  const cleanliness = clamp(100 * (1 - dupCount / total));

  const localCount = tracks.filter((t) => t.track.is_local).length;
  const availability = clamp(100 * (1 - localCount / total));

  const lastAdded = tracks.reduce((latest, t) => {
    const ts = t.addedAt ? Date.parse(t.addedAt) : 0;
    return Math.max(latest, ts);
  }, 0);
  const daysStale = lastAdded
    ? (Date.now() - lastAdded) / 86_400_000
    : Infinity;
  // Full marks within 30 days, decays to 0 at ~2 years.
  const freshness = clamp(100 * (1 - Math.max(0, daysStale - 30) / 700));

  const primaryArtists = new Set(
    tracks.map((t) => t.track.artists[0]?.id).filter(Boolean)
  ).size;
  // Expect roughly 1 distinct artist per 4 tracks as a healthy floor.
  const variety = clamp(100 * (primaryArtists / Math.max(1, total / 4)));

  const size =
    total < 15
      ? clamp((total / 15) * 100)
      : total > 300
        ? clamp(100 - (total - 300) / 10)
        : 100;

  const components: HealthComponent[] = [
    {
      label: "Cleanliness",
      score: Math.round(cleanliness),
      weight: 0.3,
      detail: dupCount
        ? `${dupCount} duplicate ${dupCount === 1 ? "track" : "tracks"} found.`
        : "No duplicates.",
    },
    {
      label: "Availability",
      score: Math.round(availability),
      weight: 0.15,
      detail: localCount
        ? `${localCount} local ${localCount === 1 ? "file" : "files"} that won't stream everywhere.`
        : "Every track is streamable.",
    },
    {
      label: "Freshness",
      score: Math.round(freshness),
      weight: 0.25,
      detail:
        daysStale === Infinity
          ? "No add dates available."
          : `Last added ${Math.round(daysStale)} days ago.`,
    },
    {
      label: "Variety",
      score: Math.round(variety),
      weight: 0.2,
      detail: `${primaryArtists} distinct artists across ${total} tracks.`,
    },
    {
      label: "Size",
      score: Math.round(size),
      weight: 0.1,
      detail:
        total < 15
          ? "Very short — under 15 tracks."
          : total > 300
            ? "Very long — over 300 tracks gets hard to maintain."
            : `${total} tracks is a comfortable size.`,
    },
  ];

  const score = Math.round(
    components.reduce((sum, c) => sum + c.score * c.weight, 0)
  );

  return { score, grade: gradeFor(score), components };
}
