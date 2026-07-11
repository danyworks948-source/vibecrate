interface VinylDiscProps {
  /** 0–100 health score, drawn as the arc around the record. */
  score: number;
  grade: string;
  size?: number;
  spinning?: boolean;
}

/**
 * Vibecrate's signature element: playlist health rendered as a
 * vinyl record. The amber arc around the rim is the score; the
 * record label in the middle carries the grade.
 */
export function VinylDisc({ score, grade, size = 120, spinning = false }: VinylDiscProps) {
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <div
      role="img"
      aria-label={`Health score ${score} out of 100, grade ${grade}`}
      style={{ width: size, height: size }}
      className="relative"
    >
      <svg viewBox="0 0 120 120" className={spinning ? "disc-spin" : undefined}>
        {/* Record body + grooves */}
        <circle cx="60" cy="60" r="52" fill="#141118" />
        {[44, 38, 32, 26].map((gr) => (
          <circle
            key={gr}
            cx="60"
            cy="60"
            r={gr}
            fill="none"
            stroke="#2a2533"
            strokeWidth="1"
          />
        ))}
        {/* Label */}
        <circle cx="60" cy="60" r="18" fill="var(--amber)" />
        <circle cx="60" cy="60" r="2.5" fill="#141118" />
        {/* Score arc on the rim */}
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="var(--line)"
          strokeWidth="5"
          opacity="0.5"
        />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="var(--amber)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span
          className="font-display font-bold text-[#141118]"
          style={{ fontSize: size * 0.16 }}
        >
          {grade}
        </span>
      </div>
    </div>
  );
}
