import type { CSSProperties } from "react";

export type Glyph = "plus" | "arrow" | "disc";

// u, v in -1..1 across the disc, v pointing down.
export const lit: Record<Glyph, (u: number, v: number) => boolean> = {
  disc: (u, v) => Math.hypot(u, v) < 0.8,
  plus: (u, v) => (Math.abs(u) < 0.17 && Math.abs(v) < 0.62) || (Math.abs(v) < 0.17 && Math.abs(u) < 0.62),
  arrow: (u, v) =>
    (Math.abs(v) < 0.13 && u > -0.66 && u < 0.2) || (u >= 0.05 && u < 0.7 && Math.abs(v) <= (0.7 - u) * 0.95),
};

type Props = {
  glyph: Glyph;
  color: string;
  /** LEDs across the disc. */
  grid: number;
  className?: string;
  style?: CSSProperties;
};

/** A round LED matrix showing a glyph. */
export default function LedGlyph({ glyph, color, grid, className, style }: Props) {
  const n = Math.max(5, Math.floor(grid));
  const leds = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const v = ((j + 0.5) / n) * 2 - 1;
      if (Math.hypot(u, v) > 0.86) continue;
      leds.push(
        <circle key={j * n + i} cx={i + 0.5} cy={j + 0.5} r={0.36} fill={lit[glyph](u, v) ? color : "#ffffff14"} />,
      );
    }
  return (
    <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true" className={className} style={style}>
      <circle cx={n / 2} cy={n / 2} r={n / 2} fill="#0a0a0c" />
      {leds}
    </svg>
  );
}
