import type { CSSProperties } from "react";
import { DS } from "@/components/designSystem";

type KindGlyph = "work" | "startup" | "lab" | "side";
export type Glyph = "plus" | "arrow" | "disc" | KindGlyph;
export type Matrix = "round" | "pencil";

// The v2 Kind Button masks in samy.pen (assets/scripts/led-glyph.js).
const masks: Record<KindGlyph, string[]> = {
  work: ["........", ".##..##.", ".##..##.", "........", "........", ".##..##.", ".##..##.", "........"],
  startup: ["...##...", "..####..", ".######.", "...##...", "...##...", "...##...", "...##...", "........"],
  lab: ["..####..", "...##...", "...##...", "..####..", ".##..##.", ".######.", "########", ".######."],
  side: ["...##...", "..####..", ".##..##.", "##....##", "##....##", ".##..##.", "..####..", "...##..."],
};

const round = {
  disc: (u, v) => Math.hypot(u, v) < 0.8,
  plus: (u, v) => (Math.abs(u) < 0.17 && Math.abs(v) < 0.62) || (Math.abs(v) < 0.17 && Math.abs(u) < 0.62),
  arrow: (u, v) =>
    (Math.abs(v) < 0.13 && u > -0.66 && u < 0.2) || (u >= 0.05 && u < 0.7 && Math.abs(v) <= (0.7 - u) * 0.95),
} satisfies Record<"disc" | "plus" | "arrow", (u: number, v: number) => boolean>;

// u, v in -1..1 across the disc, v pointing down.
export const isLit = (glyph: Glyph, u: number, v: number, matrix: Matrix) => {
  if (glyph === "work" || glyph === "startup" || glyph === "lab" || glyph === "side") {
    return masks[glyph][Math.floor((v + 1) * 4)]?.[Math.floor((u + 1) * 4)] === "#";
  }
  if (matrix === "pencil" && glyph === "arrow") {
    const b = Math.abs(v);
    return (b < 0.13 && u > -0.66 && u < 0.2) || (u >= 0.05 && b <= 0.76 - u);
  }
  if (matrix === "pencil" && glyph === "plus") {
    const a = Math.abs(u), b = Math.abs(v);
    return (a < 0.17 && b < 0.66) || (b < 0.17 && a < 0.66);
  }
  return round[glyph](u, v);
};

type Props = {
  glyph: Glyph;
  color: string;
  /** LEDs across the disc. */
  grid: number;
  matrix?: Matrix;
  className?: string;
  style?: CSSProperties;
};

/** A round LED matrix showing a glyph. */
export default function LedGlyph({ glyph, color, grid, matrix = "round", className, style }: Props) {
  const n = Math.max(5, Math.floor(grid));
  const leds = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const v = ((j + 0.5) / n) * 2 - 1;
      if (Math.hypot(u, v) > (matrix === "pencil" ? 0.96 : 0.86)) continue;
      const key = j * n + i;
      const fill = isLit(glyph, u, v, matrix) ? color : DS.ledOff;
      leds.push(matrix === "pencil"
        ? <rect key={key} data-led={key} x={i + 0.25} y={j + 0.25} width={0.5} height={0.5} fill={fill} />
        : <circle key={key} data-led={key} cx={i + 0.5} cy={j + 0.5} r={0.36} fill={fill} />);
    }
  return (
    <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true" className={className} style={style}>
      <circle cx={n / 2} cy={n / 2} r={n / 2} fill={DS.ink} />
      {leds}
    </svg>
  );
}
