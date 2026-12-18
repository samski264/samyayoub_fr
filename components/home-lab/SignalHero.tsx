"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Orb } from "@/components/orb/renderer";
import { useGlassLayers } from "@/components/glass/GlassCanvas";
import { createLedPanel, ledPainter, type LedPainter, type Look } from "./ledPanel";
import { DS } from "./palette";

export type SchemaSettings = Look & {
  /** Width and height of the schemas, in mosaic tiles. */
  width: number;
  height: number;
  /** Space between the text and the schemas, in px, where the block gives them no room. */
  gap: number;
  /** Pace of what the schemas show; 0 = still. */
  speed: number;
  /** Time a scene stays before the next one, in s, while no line is pointed at. */
  stay: number;
  /** Time a scene takes to replace another, in s. */
  swap: number;
  /** How a scene replaces another: 0 = swept from the left, 1 = scattered, 2 = raining down. */
  dissolve: number;
  /** How much the column under the pointer shows, 0 to 1. */
  track: number;
  /** The only scene shown; -1 = each in turn. */
  pin: number;
  /** One colour per scene, in the lines' order. */
  colors: string[];
};

/** One tile per cell, a small bright dot in each, each scene in one colour of the design system. */
export const SCHEMAS: SchemaSettings = {
  per: 1,
  width: 42,
  height: 9,
  gap: 18,
  gain: 1.6,
  glow: 1.8,
  off: 0,
  line: 0.3,
  grain: 0.05,
  fill: 0.28,
  round: 0,
  speed: 1,
  stay: 6,
  swap: 0.8,
  dissolve: 0,
  track: 1,
  pin: -1,
  colors: [DS.accentBlue, DS.accent, DS.accentPeak],
};

type RGB = number[];
/** The cells being drawn: RGBA, a byte each, rows from the bottom. */
/** `fine`: one tile per cell, where what is drawn is twice as long in cells. */
type Grid = { cells: Uint8Array; W: number; H: number; fine: boolean };

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ease = (v: number) => v * v * (3 - 2 * v);
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Lights the cell at column x, row y from the bottom, unless it is already brighter. */
function put({ cells, W, H }: Grid, x: number, y: number, c: RGB, v = 1) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 4;
  if (v * 255 < cells[i + 3]) return;
  cells[i] = c[0];
  cells[i + 1] = c[1];
  cells[i + 2] = c[2];
  cells[i + 3] = v * 255;
}

// Signals: three channels scrolling by, each in its lane: from the top an analog sensor, a
// chip's bits and a machine's cycle.
function signals(g: Grid, t: number, c: RGB) {
  const lane = Math.max(Math.floor((g.H - 2) / 3), 2);
  let last: number[] | null = null;
  for (let x = 0; x < g.W; x++) {
    const a = t * 1.6 + x * (g.fine ? 0.11 : 0.22);
    const sensor =
      0.5 +
      0.5 *
        (0.62 * Math.sin(a) +
          0.28 * Math.sin(a * 2.3 + 1) +
          0.1 * Math.sin(a * 5.1));
    const [wide, pace, round] = g.fine ? [5, 7, 24] : [3, 4, 12];
    const bit =
      hash(Math.floor((x + Math.floor(t * pace)) / wide)) > 0.5 ? 1 : 0;
    const turn = ((x + Math.floor(t * pace * 1.4)) % round) / round;
    const cycle = turn < 0.5 ? turn * 2 : turn < 0.8 ? 1 : 0;
    const rows = [cycle, bit, sensor].map(
      (v, k) => k * (lane + 1) + Math.round(v * (lane - 1)),
    );
    rows.forEach((row, k) => {
      // Joined to the column before, so steps and edges draw as lines.
      const from = last ? last[k] : row;
      for (let y = Math.min(from, row); y <= Math.max(from, row); y++)
        put(g, x, y, c);
    });
    last = rows;
  }
}

// Builds: bars rising from definition to production, against the dimmer line of the spec;
// what passes it is brighter.
const CYCLE = 8;
function builds(g: Grid, t: number, c: RGB) {
  const pitch = g.W < 56 ? 2 : 3;
  const bars = Math.floor(g.W / pitch);
  const spec = Math.round(g.H * 0.78);
  const at = t % CYCLE;
  // How far the bars have come in, in bars, and how much of their height they have.
  const head = Math.min(at / 4.5, 1) * (bars + 2);
  const up = 1 - clamp((at - CYCLE + 0.6) / 0.6);
  for (let x = 0; x < g.W; x += 2) put(g, x, spec, c, 0.3);
  for (let i = 0; i < bars; i++) {
    const full =
      (0.1 + 0.9 * ease(i / (bars - 1))) *
      (g.H - 1) *
      (0.9 + 0.2 * hash(i * 7.3));
    const height = Math.round(Math.min(full, g.H) * ease(clamp(head - i)) * up);
    for (let y = 0; y < height; y++)
      for (let x = i * pitch; x < (i + 1) * pitch - 1; x++)
        put(g, x, y, c, y >= spec ? 1 : 0.6);
  }
}

// Commits: a main lane scrolling by, and dimmer branches leaving it and merging back.
// Branches: every `period` columns (`fine` first), `rise` of the height away from the main lane.
const BRANCHES = [
  { period: [26, 16], rise: 0.3 },
  { period: [41, 25], rise: -0.38 },
  { period: [57, 35], rise: 0.45 },
];
function commits(g: Grid, t: number, c: RGB) {
  const main = Math.floor(g.H / 2);
  // Columns scrolled a second, between two commits of the main lane and of a branch, then how
  // far into its period a branch leaves and how much sooner it merges, at least and at most.
  const [pace, every, each, lead, trail] = g.fine
    ? [5, 6, 4, [2, 4], [6, 6]]
    : [3, 4, 3, [1, 3], [4, 4]];
  const s = Math.floor(t * pace);
  for (let x = 0; x < g.W; x++) {
    const wx = x + s;
    put(g, x, main, c, wx % every ? 0.4 : 1);
    BRANCHES.forEach(({ period: periods, rise }, b) => {
      const period = periods[g.fine ? 0 : 1];
      const k = Math.floor(wx / period);
      if (hash(k * 13.7 + b * 3.1) < 0.2) return;
      const size = Math.max(Math.round(Math.abs(rise) * g.H), 1);
      const start = lead[0] + Math.floor(hash(k * 5.3 + b) * lead[1]);
      const length = Math.max(
        period - trail[0] - Math.floor(hash(k * 9.1 + b) * trail[1]),
        2 * size + 2,
      );
      const d = wx - k * period - start;
      if (d < 0 || d > length) return;
      const off = Math.min(d, length - d, size);
      // Commits only on the stretch away from the main lane.
      const node = off == size && wx % each == 0;
      put(g, x, main + Math.sign(rise) * off, c, node ? 1 : 0.4);
    });
  }
}

/** The scenes, one per line of the introduction, in its order. */
const DRAW = [signals, builds, commits];

type Props = {
  /** The orb whose mosaic the schemas are drawn in. */
  orb: Orb | null;
  settings: SchemaSettings;
  onActive: (scene: number) => void;
  /** The lines of the introduction, in the scenes' order: pointing at one shows its scene. */
  lines: RefObject<(HTMLElement | null)[]>;
  /** Scroll, in screen heights. */
  scroll: number;
  /**
   * The schemas' room in the introduction's block: they are drawn in it, scrolling with the text,
   * and it takes their size. Without it, held on the screen `gap` under the last line.
   */
  slot?: RefObject<HTMLElement | null>;
};

/**
 * Under the introduction of the home hero, in the tiles of the orb's mosaic, or at a coarser
 * definition of their own: the data behind each of its lines in turn, signals from machines, chips and
 * sensors, builds rising to the spec, the commits of a team and its branches. The line pointed at
 * picks the scene, one replaces another cell by cell, and the column under the pointer is tracked.
 * Held on the screen like the mosaic, and screened over it; fades on scroll, before the gradient
 * reaches it.
 */
export default function SignalHero({
  orb,
  settings,
  onActive,
  lines,
  scroll,
  slot,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const here = 1 - clamp((scroll - 0.03) / 0.27);
  const shown = useRef(here);
  const conf = useRef(settings);
  useEffect(() => {
    shown.current = here;
    conf.current = settings;
  }, [here, settings]);

  // The glass canvas that hosts the page's WebGL, if one does.
  const glass = useGlassLayers();

  useEffect(() => {
    // In the block's room when there is one, scrolling with the text; otherwise held on the screen.
    const room = slot?.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const wide = matchMedia("(min-width: 768px)");
    let layers: Grid[] = [];
    let cells = new Uint8Array(0);
    let pointer: [number, number] | null = null;
    let [from, to, swap] = [0, -1, 1];
    let stayed = 0;
    let clock = 0;
    let tracked = 0;
    let column = 0;
    let last = 0;

    const move = (e: PointerEvent) => (pointer = [e.clientX, e.clientY]);
    const leave = () => (pointer = null);
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);

    const inside = (r: DOMRect, [x, y]: [number, number]) =>
      x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

    /**
     * The schemas at `now` (ms), in `cells`: their size in cells, where they go, in client px (their
     * left, their bottom and a cell's side), and how they look; null while they are hidden.
     */
    const schemas = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      // Hidden on phones, and once scrolled away.
      const f = orb?.frame();
      const text = (lines.current ?? []).filter((el) => el != null);
      if (
        !wide.matches ||
        (!room && !shown.current) ||
        !orb ||
        !f?.tile ||
        !text.length
      )
        return null;
      const s = conf.current;
      const per = Math.max(Math.round(s.per), 1);
      const tile = f.tile / f.k;
      const cell = tile * per;
      const W = Math.max(Math.floor(s.width / per), 4);
      const H = Math.max(Math.floor(s.height / per), 4);
      // The block holds the schemas: its room takes their size.
      if (room) {
        const [w, h] = [`${W * cell}px`, `${H * cell}px`];
        if (room.style.width != w) room.style.width = w;
        if (room.style.height != h) room.style.height = h;
      }
      const r = room?.getBoundingClientRect();
      if (layers[0]?.W != W || layers[0].H != H || layers[0].fine != per < 2) {
        cells = new Uint8Array(W * H * 4);
        layers = [0, 1].map(() => ({
          cells: new Uint8Array(W * H * 4),
          W,
          H,
          fine: per < 2,
        }));
      }
      clock = still.matches ? 6 : clock + dt * s.speed;

      // The scene: the pinned one, else the line pointed at, else each in turn.
      const pointed = pointer
        ? text.findIndex((el) => inside(el.getBoundingClientRect(), pointer!))
        : -1;
      let target = to < 0 ? 0 : to;
      if (s.pin >= 0) {
        target = s.pin;
      } else if (pointed >= 0) {
        target = pointed;
        stayed = 0;
      } else if (!still.matches && (stayed += dt) > s.stay) {
        target = (to + 1) % DRAW.length;
      }
      if (target != to && swap >= 1) {
        from = to < 0 ? target : to;
        to = target;
        swap = still.matches ? 1 : 0;
        stayed = 0;
        onActive(to);
      }
      swap = Math.min(swap + dt / Math.max(s.swap, 0.01), 1);

      // The new scene replaces the old one cell by cell.
      layers[1].cells.fill(0);
      DRAW[to](layers[1], clock, rgb(s.colors[to]));
      if (swap < 1) {
        layers[0].cells.fill(0);
        DRAW[from](layers[0], clock, rgb(s.colors[from]));
      }
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const h = hash(x * 7.7 + y * 131.3);
          const at =
            s.dissolve == 1
              ? h
              : s.dissolve == 2
                ? hash(x * 3.3) * 0.6 + (1 - y / H) * 0.3 + h * 0.1
                : (x / W) * 0.7 + h * 0.3;
          const layer = layers[swap >= at ? 1 : 0].cells;
          cells[i] = layer[i];
          cells[i + 1] = layer[i + 1];
          cells[i + 2] = layer[i + 2];
          cells[i + 3] = layer[i + 3];
        }

      // In the block: from its room's top left, where it is now. Otherwise on the mosaic's tiles,
      // which start from the bottom of the orb's canvas, on the side its image is flipped to: the
      // nearest ones to the place under the text, as the page opens.
      const o = orb.canvas.getBoundingClientRect();
      const gx = f.s.mirror ? o.right : o.left;
      const under = text[text.length - 1].getBoundingClientRect().bottom;
      const left = r
        ? r.left
        : gx +
          Math.round((text[0].getBoundingClientRect().left - gx) / tile) * tile;
      const bottom = r
        ? r.top + H * cell
        : o.bottom -
          Math.round((o.bottom - (under + scrollY + s.gap) - H * cell) / tile) *
            tile;

      // The column under the pointer, while it is over the schemas.
      const over =
        pointer != null &&
        pointer[0] >= left &&
        pointer[0] < left + W * cell &&
        pointer[1] >= bottom - H * cell &&
        pointer[1] <= bottom;
      if (over)
        column = clamp(Math.floor((pointer![0] - left) / cell), 0, W - 1);
      tracked += ((over ? 1 : 0) - tracked) * (1 - Math.exp(-dt / 0.12));
      return { W, H, left, bottom, cell, look: { ...s, per }, strength: tracked * s.track };
    };

    const quit = () => {
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };

    if (glass) {
      // In the glass's canvas, over the orb: as their own canvas would be, screened over it.
      let painter: LedPainter | null = null;
      let made = -1;
      const remove = glass.add((gl, now, [w, h, kx, ky], generation) => {
        const d = schemas(now);
        if (!d) return false;
        if (generation != made) {
          painter = ledPainter(gl);
          made = generation;
        }
        // Their first cell's corner, from the canvas's bottom left.
        const x = d.left * kx;
        const y = h - d.bottom * ky;
        const [x0, y0] = [Math.floor(x), Math.floor(y)];
        const clip = [
          x0,
          y0,
          Math.ceil(x + d.W * d.cell * kx) - x0,
          Math.ceil(y + d.H * d.cell * ky) - y0,
        ];
        const box = { w, h, x, y, cell: d.cell * kx };
        painter!.draw(cells, d.W, d.H, box, d.look, column, d.strength, room ? 1 : shown.current, clip);
        return true;
      });
      return () => {
        remove();
        quit();
      };
    }

    // Created here rather than rendered by React: a remount must get a fresh canvas.
    const canvas = document.createElement("canvas");
    canvas.className = room
      ? "pointer-events-none absolute hidden mix-blend-screen md:block"
      : "block";
    (room ?? root.current!).prepend(canvas);
    const panel = createLedPanel(canvas);
    if (!panel) {
      canvas.remove();
      return quit;
    }
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const d = schemas(now);
      if (!d) return;
      const { W, H, left, bottom, cell } = d;
      const r = room?.getBoundingClientRect();
      // The canvas on whole device pixels around them, so that it is not resampled.
      const k = devicePixelRatio;
      const x0 = Math.floor(left * k);
      const y0 = Math.floor((bottom - H * cell) * k);
      const box = {
        w: Math.ceil((left + W * cell) * k) - x0,
        h: Math.ceil(bottom * k) - y0,
        x: left * k - x0,
        y: Math.ceil(bottom * k) - bottom * k,
        cell: cell * k,
      };
      const at = (r ? canvas : root.current!).style;
      at.left = `${x0 / k - (r?.left ?? 0)}px`;
      at.top = `${y0 / k - (r?.top ?? 0)}px`;
      canvas.style.width = `${box.w / k}px`;
      canvas.style.height = `${box.h / k}px`;
      panel.draw(cells, W, H, box, d.look, column, d.strength);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      quit();
      panel.destroy();
      canvas.remove();
    };
  }, [orb, lines, onActive, slot, glass]);

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="pointer-events-none fixed hidden mix-blend-screen md:block"
      style={{
        zIndex: -2,
        opacity: here,
        visibility: here ? "visible" : "hidden",
      }}
    />
  );
}
