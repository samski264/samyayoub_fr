import type { CSSProperties } from "react";

/** A length in design pixels (see --u in home.module.css). */
export const u = (n: number) => `calc(${n} * var(--u))`;

/** A horizontal length on the 1728 px design frame, as a share of the frame's width. */
export const share = (n: number) => `${(n / 1728) * 100}%`;

/**
 * Position and size on the 1728 px design frame: the box narrows with the frame and keeps its
 * proportions; no height = fit the content.
 */
export const place = (x: number, y: number, width: number, height?: number): CSSProperties => ({
  position: "absolute",
  left: share(x),
  top: u(y),
  width: share(width),
  aspectRatio: height == null ? undefined : `${width} / ${height}`,
  borderRadius: u(14),
});
