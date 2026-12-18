import { GH, glyphTexture, type Range } from "@/components/ledger/renderer";
import type { Lattice } from "@/components/orb/renderer";
import { program, rgb } from "@/components/signal/renderer";
import { PIVOT } from "./shaders";

/** The datasets, laid out 3 × 2 over the screen: the bars take the shape of the one under the pointer. */
export const DATASETS = ["Croissance", "Saisons", "Pareto", "Cloche", "Marché", "Trimestres"] as const;

/** Where dataset i sits, as a share of the screen from the top left. */
export const anchor = (i: number): [number, number] => [((i % 3) + 0.5) / 3, (Math.floor(i / 3) + 0.5) / 2];

/** Figure printed on a bar at full height. */
const SCALE = 999;
/** Time the view takes to turn towards the pointer, in s. */
const TURN = 0.35;

export type PivotSettings = {
  /** Size of the block, as a share of the screen. */
  size: number;
  /** Angle of the view around the block and above the sheet, in degrees. */
  yaw: number;
  pitch: number;
  /** Turn and tilt of the view with the pointer from one edge of the screen to the centre, in rad. */
  follow: number;
  tilt: number;
  cols: number;
  rows: number;
  /**
   * 1 = the sheet lies in the screen, its cells upright squares a whole number of device px wide,
   * and each bar is its cell pulled out of the screen: its top slides towards `yaw` on screen
   * (0 = up, 90 = right), by 1 / tan(`pitch`) cells per cell of height. The block no longer slides.
   */
  flat: number;
  /** Height of a bar at full value, in cells. */
  height: number;
  /** Share of their height the bars stand at: 0 = all sunk into the sheet. */
  level: number;
  /** Bar width, as a share of its cell. */
  bar: number;
  /** Cells of sheet drawn around the block; 0 = endless. */
  sheet: number;
  /** 1 = column letters and row numbers in front of the block. */
  headers: number;
  /** Width of each dataset's zone around its anchor, as a share of the screen: wider melts them more. */
  morph: number;
  /** 0 = the datasets blend with the pointer's position, 1 = only the nearest one shows. */
  snap: number;
  /** Time the blend takes to follow the pointer, in s. */
  ease: number;
  /** Pace at which the data drifts; 0 = frozen. */
  speed: number;
  /** New values per bar per s, on average; 0 = the bars follow the data continuously. */
  rate: number;
  /** Flash of a top whose value just rose or fell. */
  flash: number;
  /** Hatches of a bar that just moved drawn in the colour of the move. */
  tone: number;
  /** Radius of the pointer's reach, in cells. */
  spot: number;
  /** Time the bars take to settle back once the pointer has passed, in s; 0 = at once. */
  trail: number;
  /** Height added to the bars under the pointer, in cells; below 0 they sink. */
  lift: number;
  /** Response time of the bars, in s. */
  spring: number;
  /** 0 = the bars settle without overshoot, towards 1 = springy. */
  bounce: number;
  /** Accent tint of the bars around the pointer. */
  glow: number;
  /** Edges of the bars and grid of the sheet lit in the accent around the pointer, as the home mosaic's lines. */
  edge: number;
  /** Share of its gap a bar under the pointer swells into. */
  swell: number;
  /** The block follows the pointer by this share of the screen from its centre to an edge; below 0 it flees. */
  shift: number;
  /** Times the bars under the pointer split in 2 × 2: 1 = into 4 parts, 2 = into 16 at the pointer; 0 = never. */
  split: number;
  /** How far the parts of a split bar stray from its height, as a share of it. */
  spread: number;
  /** Hatch lines per cell on the light side. */
  hatch: number;
  /** Density of the dark side, in times the light side's. */
  shade: number;
  /** Hatch line width, in CSS px; 0 = no hatches. */
  weight: number;
  /** Flat tone of the faces, as a share of the ink, lighter on the tops than on the sides; 0 = bare paper. */
  wash: number;
  /** Tone added to a top with its value, as a share of the ink at full value. */
  fill: number;
  /** Width of the edges, in CSS px. */
  outline: number;
  /** Height of the figures, in cells. */
  label: number;
  /** Ink of the figures on the tops. */
  figures: number;
  /** Ink of the sheet's grid. */
  lines: number;
  /** Rays per pixel: 1, 2 or 4. */
  aa: number;
  paper: string;
  ink: string;
  accent: string;
  up: string;
  down: string;
  grain: number;
  /** Highest device pixel ratio drawn. */
  dpr: number;
};

export const defaults: PivotSettings = {
  size: 0.86,
  yaw: 38,
  pitch: 33,
  follow: 0.16,
  tilt: 0.06,
  flat: 0,
  cols: 12,
  rows: 7,
  height: 3.6,
  level: 1,
  bar: 0.76,
  sheet: 5,
  headers: 1,
  morph: 0.12,
  snap: 0,
  ease: 0.25,
  speed: 1,
  rate: 0.5,
  flash: 0.6,
  tone: 0,
  spot: 2.4,
  trail: 0.6,
  lift: 0.7,
  spring: 0.45,
  bounce: 0.45,
  glow: 0.4,
  edge: 0,
  swell: 0,
  shift: 0,
  split: 1,
  spread: 0.3,
  hatch: 7,
  shade: 2,
  weight: 1,
  wash: 0,
  fill: 0,
  outline: 1.25,
  label: 0.3,
  figures: 0.9,
  lines: 0.14,
  aa: 4,
  paper: "#eeece6",
  ink: "#151515",
  accent: "#217346",
  up: "#1f8a4c",
  down: "#d1453b",
  grain: 0.05,
  dpr: 2,
};

/**
 * The chart at its barest, to sit beside the home orb: fewer and slimmer bars in thin light lines
 * on black, flat faces instead of hatches, no colours but the orb's blue under the pointer, and
 * calmer data.
 */
export const sober: PivotSettings = {
  ...defaults,
  size: 0.92,
  yaw: 40,
  pitch: 34,
  follow: 0.08,
  tilt: 0.03,
  cols: 9,
  rows: 5,
  height: 3.2,
  bar: 0.62,
  sheet: 3,
  speed: 0.6,
  rate: 0.25,
  flash: 0,
  spot: 2,
  trail: 0.8,
  lift: 0.4,
  spring: 0.6,
  bounce: 0.15,
  glow: 0.8,
  edge: 1,
  swell: 0.6,
  shift: 0.015,
  split: 0,
  weight: 0,
  wash: 0.1,
  outline: 0.75,
  label: 0.26,
  figures: 0.5,
  lines: 0.1,
  paper: "#000000",
  ink: "#d7d9e0",
  accent: "#598eff",
  grain: 0,
};

/** Colour sets, applied over the other settings. */
export const THEMES: [string, Partial<PivotSettings>][] = [
  ["Papier", { paper: defaults.paper, ink: defaults.ink, accent: defaults.accent, up: defaults.up, down: defaults.down, tone: 0 }],
  ["Nuit", { paper: "#0c0d10", ink: "#e9e7e1", accent: "#598eff", up: "#3ddc84", down: "#ff5a4a", tone: 1 }],
  ["Terminal", { paper: "#040805", ink: "#39ff88", accent: "#ffb000", up: "#39ff88", down: "#ff4040", tone: 0 }],
];

/** The selected bars as the tops show them, and where the one under the pointer is on screen. */
export type Reading = {
  range: Range;
  count: number;
  sum: number;
  mean: number;
  /** Centre of the top of the bar under the pointer, in client px. */
  x: number;
  y: number;
};

/** A square grid drawn elsewhere on the page, in client px: one of its corners, and the side of a cell. */
export type Grid = { x: number; y: number; cell: number };

export type Pivot = {
  set(s: PivotSettings): void;
  /**
   * Flat, the sheet takes the grid `grid` gives at each frame, cell for cell, in place of its own
   * size: the block stays in the middle of the canvas, to the nearest cell. null = its own size.
   */
  follow(grid: (() => Grid | null) | null): void;
  /** The sheet's grid on screen in the frame of time t, as requestAnimationFrame gives it; null before the first one. */
  lattice(t: number): Lattice | null;
  destroy(): void;
};

/** Weights of the datasets for a pointer at (x, y), a share of the screen from the top left; they sum to 1. */
export function weights(x: number, y: number, s: Pick<PivotSettings, "morph" | "snap">) {
  const d = DATASETS.map((_, i) => {
    const [ax, ay] = anchor(i);
    return (x - ax) ** 2 + (y - ay) ** 2;
  });
  const near = d.indexOf(Math.min(...d));
  const g = d.map((v) => Math.exp(-v / (2 * s.morph * s.morph)));
  const sum = g.reduce((a, b) => a + b, 0) || 1;
  return g.map((v, i) => (1 - s.snap) * (v / sum) + s.snap * (i == near ? 1 : 0));
}

const h1 = (x: number) => {
  const v = Math.sin(x * 127.1 + 0.31) * 43758.5453;
  return v - Math.floor(v);
};
/** Smooth noise of x, 0..1. */
const vn = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  return h1(i) + (h1(i + 1) - h1(i)) * f * f * (3 - 2 * f);
};
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Value, 0..1, of each dataset for the bar at column c and row r, at x and z across the block
 * (0..1, the far rows at 1, so the tall bars stand behind) and at time t.
 */
const DATA: ((x: number, z: number, t: number, c: number, r: number) => number)[] = [
  // Growth: each row compounds a little faster than the one in front of it.
  (x, z, t, c, r) => {
    const k = 2 + 1.5 * z;
    return (
      ((0.3 + 0.7 * z) * (0.85 + 0.15 * Math.sin(t * 0.5 + r)) * Math.expm1(k * x)) / Math.expm1(k) +
      0.07 * vn(c * 1.7 + r * 5.3 + t * 0.6)
    );
  },
  // Seasons: a yearly wave travelling along the columns, over a slow trend.
  (x, z, t) => (0.3 + 0.7 * z) * (0.5 + 0.2 * (x - 0.5) + 0.38 * Math.sin(6.2832 * (x * 1.5 - t * 0.1) + z * 1.4)),
  // Pareto: the columns sorted, a few tall ones then a long tail.
  (x, z, t, c, r) =>
    (0.45 + 0.55 * z) * (0.9 + 0.1 * Math.sin(t * 0.4 + r)) * Math.exp(-3.4 * x) + 0.05 * vn(c * 2.3 + r * 1.9 + t * 0.4),
  // Bell: a distribution whose mode drifts.
  (x, z, t) => {
    const cx = 0.5 + 0.28 * Math.sin(t * 0.23);
    const cz = 0.6 + 0.25 * Math.cos(t * 0.17);
    return 0.04 + 0.92 * Math.exp(-((x - cx) ** 2 / 0.045 + (z - cz) ** 2 / 0.09));
  },
  // Market: one price per row, scrolling.
  (x, z, t, c, r) => (0.4 + 0.6 * z) * (0.1 + 0.6 * vn(c * 0.3 + t * 0.5 + r * 11.3) + 0.3 * vn(c * 1.1 + t * 1.1 + r * 3.7)),
  // Quarters: three columns to a step, each row its own staircase.
  (x, z, t, c, r) => {
    const q = Math.floor(c / 3);
    return (0.45 + 0.55 * z) * (0.1 + (0.12 + 0.1 * h1(r * 3.3)) * q + 0.25 * vn(q * 2.1 + r * 7.7 + t * 0.2) + 0.03 * (c % 3));
  },
];

const UNIFORMS = [
  "uResolution",
  "uHover",
  "uSheet",
  "uSplit",
  "uWash",
  "uTone",
  "uCamR",
  "uCamU",
  "uCamD",
  "uCamA",
  "uCamB",
  "uPaper",
  "uInk",
  "uAccent",
  "uRise",
  "uFall",
  "uGrain",
  "uView",
  "uGrid",
  "uFill",
  "uText",
  "uSel",
  "uFx",
  "uPtr",
  "uHot",
  "uFont",
  "uData",
] as const;

/**
 * Draws the chart into `canvas`, following the pointer over the whole window; dragging on the
 * canvas selects a range of bars. `onFrame` gets the datasets' weights and the selection after
 * each frame.
 */
export function createPivot(canvas: HTMLCanvasElement, onFrame?: (w: number[], reading: Reading | null) => void): Pivot | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const u = program(gl, PIVOT, UNIFORMS);
  gl.uniform1i(u.uFont, 0);
  gl.uniform1i(u.uData, 1);

  let alive = true;
  glyphTexture(gl, () => alive);

  const dataTex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, dataTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let s = defaults;
  // Pointer in client px, null once it has left the window.
  let ptr: [number, number] | null = null;
  // Where the pointer's ray met the block last frame, in cells.
  let seen: [number, number] | null = null;
  // Bar where a drag started, while the button is held.
  let from: [number, number] | null = null;
  let w = weights(0.5, 0.5, s);
  let cols = 0;
  let rows = 0;
  // Per bar, row by row from the nearest: value and lift with their speeds, the value aimed at,
  // last move, heat, tick count, height drawn (cells); `tex` is what the shader reads.
  let val = new Float32Array(0);
  let vel = val;
  let lift = val;
  let lvel = val;
  let goal = val;
  let flash = val;
  let heat = val;
  let ticks = val;
  let hgt = val;
  let tex = val;
  // The view's angles, in rad.
  let yaw = 0;
  let pitch = 0;
  // The block's shift with the pointer, as a share of the canvas.
  let slide = [0, 0];
  let time = 0;
  let last = 0;
  let frameNo = 0;
  let raf = 0;
  // Last frame's view: right, up, forward, point at the centre of the screen, px per cell, device
  // px per CSS px, canvas size (device px) and top left (client px), gap, height the rays start from.
  const cam = { R: [1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], A: [1, 0, 0], B: [0, 1, 0], T: [0, 0, 0], zoom: 0, k: 1, W: 0, H: 0, left: 0, top: 0, gap: 0, roof: 0 };
  // Time of the frame the view was last set for, and the time since the one before, in s.
  let stamp = -1;
  let dt = 0;
  let grid: (() => Grid | null) | null = null;

  /** Where the ray through client point p ends, in cells, and the bar it meets, if any: as the shader's trace(). */
  const cast = (p: [number, number]): { x: number; z: number; cell: [number, number] | null } | null => {
    if (!cam.zoom) return null;
    const { R, U, D, T, gap } = cam;
    const sx = ((p[0] - cam.left) * cam.k - cam.W / 2) / cam.zoom;
    const sy = (cam.H / 2 - (p[1] - cam.top) * cam.k) / cam.zoom;
    const t0 = (cam.roof - (T[1] + sx * R[1] + sy * U[1])) / D[1];
    const px = T[0] + sx * R[0] + sy * U[0] + D[0] * t0;
    const pz = T[2] + sx * R[2] + sy * U[2] + D[2] * t0;
    const dx = Math.abs(D[0]) < 1e-5 ? 1e-5 : D[0];
    const dz = Math.abs(D[2]) < 1e-5 ? 1e-5 : D[2];
    const tG = -cam.roof / D[1];
    let cx = Math.floor(px);
    let cz = Math.floor(pz);
    let tx = (cx + (dx > 0 ? 1 : 0) - px) / dx;
    let tz = (cz + (dz > 0 ? 1 : 0) - pz) / dz;
    for (let i = 0; i < 256; i++) {
      if (cx >= 0 && cz >= 0 && cx < cols && cz < rows) {
        const g = gap * Math.min(Math.max(1 - s.swell * heat[cz * cols + cx], 0), 1);
        const ax = (cx + g - px) / dx;
        const bx = (cx + 1 - g - px) / dx;
        const az = (cz + g - pz) / dz;
        const bz = (cz + 1 - g - pz) / dz;
        const n = Math.max(Math.min(ax, bx), Math.min(az, bz), (hgt[cz * cols + cx] - cam.roof) / D[1]);
        if (n <= Math.min(Math.max(ax, bx), Math.max(az, bz)) && n <= tG) return { x: px + dx * n, z: pz + dz * n, cell: [cx, cz] };
      }
      if (Math.min(tx, tz) >= tG) break;
      if (tx < tz) {
        cx += Math.sign(dx);
        tx += Math.abs(1 / dx);
      } else {
        cz += Math.sign(dz);
        tz += Math.abs(1 / dz);
      }
    }
    const x = px + dx * tG;
    const z = pz + dz * tG;
    const inside = x >= 0 && z >= 0 && x < cols && z < rows;
    return { x, z, cell: inside ? [Math.floor(x), Math.floor(z)] : null };
  };

  const point = (e: PointerEvent) => {
    ptr = [e.clientX, e.clientY];
  };
  const down = (e: PointerEvent) => {
    point(e);
    from = cast(ptr!)?.cell ?? null;
  };
  const up = (e: PointerEvent) => {
    from = null;
    if (e.pointerType != "mouse") ptr = null;
  };
  const out = (e: MouseEvent) => {
    if (!e.relatedTarget) ptr = null;
  };
  addEventListener("pointermove", point, { passive: true });
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  canvas.addEventListener("pointerdown", down);
  document.addEventListener("mouseout", out);

  /**
   * Sets the canvas and the view for the frame of time t, once per frame: whoever draws the sheet's
   * grid in another canvas asks for it in its own frame, before or after this one.
   */
  const look = (t: number) => {
    if (t == stamp) return;
    stamp = t;
    dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    const still = motion.matches;
    if (!still) time += dt;

    const k = Math.min(devicePixelRatio, s.dpr);
    const W = Math.round(canvas.clientWidth * k);
    const H = Math.round(canvas.clientHeight * k);
    if (canvas.width != W || canvas.height != H) {
      canvas.width = W;
      canvas.height = H;
    }

    const c = Math.max(Math.round(s.cols), 1);
    const r = Math.max(Math.round(s.rows), 1);
    if (c != cols || r != rows) {
      cols = c;
      rows = r;
      const n = c * r;
      [val, vel, lift, lvel, goal, flash, heat, ticks, hgt] = Array.from({ length: 9 }, () => new Float32Array(n));
      tex = new Float32Array(n * 4);
      seen = from = null;
    }

    // The view: its angles follow the pointer, its scale fits the block as seen from the angles set.
    const rad = Math.PI / 180;
    const mx = ptr && !still ? (ptr[0] / innerWidth) * 2 - 1 : 0;
    const my = ptr && !still ? (ptr[1] / innerHeight) * 2 - 1 : 0;
    const ev = still || !frameNo ? 1 : 1 - Math.exp(-dt / TURN);
    yaw += (s.yaw * rad + s.follow * mx - yaw) * ev;
    pitch += (s.pitch * rad + s.tilt * my - pitch) * ev;
    // Kept looking towards +x and +z, from above: the shader only draws the faces seen from there.
    const flat = s.flat > 0.5;
    const ya = Math.min(Math.max(yaw, 0.06), Math.PI / 2 - 0.06);
    const pi = Math.min(Math.max(pitch, 0.2), 1.45);
    const [sy, cy, sp, cp] = [Math.sin(ya), Math.cos(ya), Math.sin(pi), Math.cos(pi)];
    const [y0, p0] = [s.yaw * rad, s.pitch * rad];
    let R = [cy, 0, -sy];
    let U = [sy * sp, cp, cy * sp];
    let D = [cp * sy, -sp, cp * cy];
    // A world vector v is v·A to the right and v·B up on screen, in cells.
    let [A, B] = [R, U];
    let spanX = cols * Math.cos(y0) + rows * Math.sin(y0);
    let spanY = (cols * Math.sin(y0) + rows * Math.cos(y0)) * Math.sin(p0) + s.height * Math.cos(p0);
    // Flat: the sheet lies in the screen, its cells upright squares, and the rays lean, so a bar is
    // its cell pulled out of the screen: its top slides `lean` cells per cell of height, towards the yaw.
    const lean = (a: number, b: number) => [Math.sin(a) / Math.tan(b), Math.cos(a) / Math.tan(b)];
    const [lx, lz] = lean(ya, pi);
    const [lx0, lz0] = lean(y0, p0);
    if (flat) {
      R = [1, 0, 0];
      U = [0, 0, 1];
      D = [lx, -1, lz];
      A = [1, lx, 0];
      B = [0, lz, 1];
      spanX = cols + s.height * lx0;
      spanY = rows + s.height * lz0;
    }
    const rect = canvas.getBoundingClientRect();
    const fit = s.size * Math.min(W / spanX, H / spanY);
    const g = flat && grid ? grid() : null;
    const zoom = g ? g.cell * k : flat ? Math.max(Math.floor(fit), 1) : fit;
    slide = [slide[0] + (s.shift * mx - slide[0]) * ev, slide[1] + (s.shift * my - slide[1]) * ev];
    const [ox, oy] = flat ? [0, 0] : [(slide[0] * W) / zoom, (slide[1] * H) / zoom];
    const T = [cols / 2, s.height * 0.3, rows / 2].map((v, i) => v - R[i] * ox + U[i] * oy);
    // Flat, the block and its tallest bars are centred, and the sheet's corner falls on a device px, so every line of the grid does.
    if (flat) {
      // Or, following a grid, on the nearest of its corners: `at`, one of them, from the canvas's bottom left.
      const snap = (size: number, mid: number, at: number, step: number) =>
        (size / 2 - at - Math.round((size / 2 - mid * zoom - at) / step) * step) / zoom;
      T[0] = snap(W, (cols + s.height * lx0) / 2, g ? (g.x - rect.left) * k : 0, g ? zoom : 1);
      T[1] = 0;
      T[2] = snap(H, (rows + s.height * lz0) / 2, g ? (rect.bottom - g.y) * k : 0, g ? zoom : 1);
    }
    const gap = (1 - s.bar) / 2;
    Object.assign(cam, { R, U, D, A, B, T, zoom, k, W, H, left: rect.left, top: rect.top, gap });
  };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    look(t);
    const still = motion.matches;
    const { R, U, D, A, B, T, zoom, k, W, H, gap } = cam;
    const n = cols * rows;

    // The pointer's ray, against the bars as they were drawn last frame.
    const hit = ptr ? cast(ptr) : null;

    // Heat: fades, then is stamped along the path of the pointer over the block since last frame.
    const fade = s.trail > 0 ? Math.exp(-dt / s.trail) : 0;
    for (let i = 0; i < n; i++) heat[i] *= fade;
    if (hit && !still) {
      const [ax, az] = seen ?? [hit.x, hit.z];
      const reach = Math.max(s.spot, 0.5);
      const steps = Math.min(Math.ceil(Math.hypot(hit.x - ax, hit.z - az) / (reach * 0.5)), 32) || 1;
      for (let j = 1; j <= steps; j++) {
        const x = ax + ((hit.x - ax) * j) / steps;
        const z = az + ((hit.z - az) * j) / steps;
        const x1 = Math.min(Math.floor(x + reach), cols - 1);
        const z1 = Math.min(Math.floor(z + reach), rows - 1);
        for (let tz = Math.max(Math.floor(z - reach), 0); tz <= z1; tz++)
          for (let tx = Math.max(Math.floor(x - reach), 0); tx <= x1; tx++) {
            const v = 1 - smoothstep(0, reach, Math.hypot(tx + 0.5 - x, tz + 0.5 - z));
            const i = tz * cols + tx;
            if (v > heat[i]) heat[i] = v;
          }
      }
    }
    seen = hit && [hit.x, hit.z];

    const target = ptr ? weights(ptr[0] / innerWidth, ptr[1] / innerHeight, s) : w;
    const e = still || s.ease <= 0 ? 1 : 1 - Math.exp(-dt / s.ease);
    w = w.map((v, i) => v + (target[i] - v) * e);

    // The value each bar aims at: the datasets' blend, read at the time of the bar's last tick.
    const decay = Math.exp(-dt * 3);
    for (let i = 0; i < n; i++) {
      const bc = i % cols;
      const br = Math.floor(i / cols);
      let at = time;
      let ticked = false;
      if (s.rate > 0) {
        const rt = s.rate * (0.5 + h1(i * 0.37 + 1.3));
        const off = h1(i * 0.71 + 5.1) * 9;
        const no = Math.floor(time * rt + off);
        at = (no - off) / rt;
        ticked = no == ticks[i] + 1;
        ticks[i] = no;
      }
      let g = 0;
      for (let d = 0; d < DATA.length; d++)
        if (w[d] > 0.002) g += w[d] * DATA[d]((bc + 0.5) / cols, (br + 0.5) / rows, at * s.speed, bc, br);
      g = Math.min(Math.max(g, 0), 1);
      flash[i] *= decay;
      if (ticked && Math.abs(g - goal[i]) > 0.004) flash[i] = Math.sign(g - goal[i]);
      goal[i] = g;
    }

    // Springs, as the home orb's: small steps keep them stable however stiff they are.
    if (still) {
      val.set(goal);
      lift.fill(0);
    } else {
      const om = 4 / Math.max(s.spring, 0.05);
      const z = 1 - 0.9 * s.bounce;
      for (let m = Math.ceil(dt * 240), h = dt / m; m > 0; m--)
        for (let i = 0; i < n; i++) {
          vel[i] += (om * om * (goal[i] - val[i]) - 2 * z * om * vel[i]) * h;
          val[i] += vel[i] * h;
          lvel[i] += (om * om * (s.lift * heat[i] - lift[i]) - 2 * z * om * lvel[i]) * h;
          lift[i] += lvel[i] * h;
        }
    }

    // The rays start above the tallest bar; the parts of a split one stand up to `tall` times taller than it.
    const tall = (1 + s.spread) ** 2;
    let roof = 0;
    for (let i = 0; i < n; i++) {
      hgt[i] = Math.max(val[i] * s.height + lift[i], 0) * s.level;
      roof = Math.max(roof, hgt[i] * (heat[i] * s.split > 0.15 ? tall : 1));
      tex[i * 4] = hgt[i];
      tex[i * 4 + 1] = Math.min(Math.max(Math.round(val[i] * SCALE), 0), 9999);
      tex[i * 4 + 2] = flash[i];
      tex[i * 4 + 3] = heat[i];
    }
    cam.roof = roof += 0.01;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dataTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, rows, 0, gl.RGBA, gl.FLOAT, tex);
    gl.activeTexture(gl.TEXTURE0);

    // The bar under the pointer, or the range dragged from `from` to it.
    const hover = hit?.cell ?? null;
    const a = from ?? hover;
    const b = hover ?? from;
    let reading: Reading | null = null;
    if (a && b) {
      const range: Range = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
      let sum = 0;
      for (let z = range[1]; z <= range[3]; z++) for (let x = range[0]; x <= range[2]; x++) sum += tex[(z * cols + x) * 4 + 1];
      const count = (range[2] - range[0] + 1) * (range[3] - range[1] + 1);
      // Top of bar b, from world to client px.
      const q = [b[0] + 0.5 - T[0], hgt[b[1] * cols + b[0]] - T[1], b[1] + 0.5 - T[2]];
      const dot = (v: number[]) => (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) * zoom;
      reading = { range, count, sum, mean: sum / count, x: cam.left + (W / 2 + dot(A)) / k, y: cam.top + (H / 2 - dot(B)) / k };
    }

    // Glyph boxes are GH atlas px tall; on screen, the shorter of their two sides sets the mip.
    const short = Math.min(Math.hypot(A[0], B[0]), Math.hypot(A[2], B[2]));
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.uResolution, W, H);
    gl.uniform2fv(u.uHover, hover ?? [-1, -1]);
    gl.uniform2f(u.uSheet, s.sheet, s.headers);
    gl.uniform2f(u.uSplit, still ? 0 : s.split, s.spread);
    gl.uniform1f(u.uWash, s.wash);
    gl.uniform1f(u.uTone, s.fill);
    gl.uniform3fv(u.uCamR, R);
    gl.uniform3fv(u.uCamU, U);
    gl.uniform3fv(u.uCamD, D);
    gl.uniform3fv(u.uCamA, A);
    gl.uniform3fv(u.uCamB, B);
    gl.uniform4f(u.uView, T[0], T[1], T[2], zoom);
    gl.uniform4f(u.uGrid, cols, rows, gap, roof);
    gl.uniform4f(u.uFill, s.hatch, s.weight * k, s.outline * k, s.shade);
    gl.uniform4f(u.uText, s.label, Math.max(Math.log2(GH / (s.label * zoom * short)), 0), s.figures, s.lines);
    gl.uniform4fv(u.uSel, reading?.range ?? [-1, -1, -1, -1]);
    gl.uniform4f(u.uFx, s.flash, s.tone, s.glow, s.aa);
    gl.uniform3f(u.uPtr, hit?.x ?? 0, hit?.z ?? 0, hit && !still ? Math.max(s.spot, 0.5) : 0);
    gl.uniform2f(u.uHot, s.edge, s.swell);
    gl.uniform3fv(u.uPaper, rgb(s.paper));
    gl.uniform3fv(u.uInk, rgb(s.ink));
    gl.uniform3fv(u.uAccent, rgb(s.accent));
    gl.uniform3fv(u.uRise, rgb(s.up));
    gl.uniform3fv(u.uFall, rgb(s.down));
    gl.uniform3f(u.uGrain, s.grain, frameNo++, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    onFrame?.(w, reading);
  };
  raf = requestAnimationFrame(frame);

  return {
    set(next) {
      s = next;
    },
    follow(next) {
      grid = next;
    },
    lattice(t) {
      look(t);
      const { A, B, T, zoom, k, W, H } = cam;
      if (!zoom) return null;
      // The sheet's corner (0, 0, 0) and one cell along x and along z, from world to client px.
      const at = (v: number[]) => -(T[0] * v[0] + T[1] * v[1] + T[2] * v[2]) * zoom;
      return {
        o: [cam.left + (W / 2 + at(A)) / k, cam.top + (H / 2 - at(B)) / k],
        u: [(A[0] * zoom) / k, (-B[0] * zoom) / k],
        v: [(A[2] * zoom) / k, (-B[2] * zoom) / k],
      };
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", point);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerdown", down);
      document.removeEventListener("mouseout", out);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
