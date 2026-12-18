import { program, rgb } from "@/app/lab/archive/_shared/signal/renderer";
import { GLYPH_CHARS, LEDGER } from "./shaders";

/** The charts, in the shader's order, laid out 3 × 2 over the screen: each takes over under the pointer. */
export const CHARTS = ["Barres", "Courbes", "Camemberts", "Arbre", "Calendrier", "Chandeliers"] as const;

/** Where chart i sits, as a share of the screen from the top left. */
export const anchor = (i: number): [number, number] => [((i % 3) + 0.5) / 3, (Math.floor(i / 3) + 0.5) / 2];

export type LedgerSettings = {
  /** Row height, in CSS px. */
  row: number;
  /** Cell width, in row heights. */
  ratio: number;
  /** 1 = column letters and row numbers along the edges. */
  headers: number;
  /** Chart size, as a share of the sheet. */
  size: number;
  /** 0 = the chart filled exactly, 1 = one sample per cell, as if typed into the sheet. */
  quantize: number;
  /** A cell is lit once the chart comes within this share of half its height from its centre. */
  dilate: number;
  /** Hatch spacing, in CSS px. */
  hatch: number;
  /** Hatch line width, in CSS px; about 0.7 × spacing fills solid. */
  weight: number;
  /** Exact contour of the chart over the cells, in CSS px; 0 = none. */
  outline: number;
  /** Rises and falls drawn in their colours rather than in ink. */
  tone: number;
  /** Width of each chart's zone around its anchor, as a share of the screen: wider melts them more. */
  morph: number;
  /** 0 = the charts blend with the pointer's position, 1 = only the nearest one shows. */
  snap: number;
  /** Time the chart takes to follow the pointer, in s. */
  ease: number;
  /** Share of the cells holding a figure. */
  density: number;
  /** New values per cell per s, on average. */
  rate: number;
  /** Flash of a cell whose value just rose or fell. */
  flash: number;
  /** Ink of the figures outside the chart. */
  digits: number;
  /** Ink of the grid lines. */
  lines: number;
  /** Radius of the lit spot around the pointer, as a share of the screen height. */
  spot: number;
  /** Time the lit cells take to fade once the pointer has passed, in s; 0 = no trail. */
  trail: number;
  /** Lit cells sample the chart 2^n × 2^n times, n up to this, for a finer outline. */
  reveal: number;
  /** Accent tint of the lit cells. */
  glow: number;
  /** Figures of the lit cells brought to full ink. */
  lift: number;
  /** Grid lines added in the lit cells. */
  liftLines: number;
  paper: string;
  ink: string;
  accent: string;
  up: string;
  down: string;
  grain: number;
  /** Highest device pixel ratio drawn. */
  dpr: number;
};

export const defaults: LedgerSettings = {
  row: 22,
  ratio: 2.8,
  headers: 1,
  size: 0.84,
  quantize: 1,
  dilate: 0.5,
  hatch: 5,
  weight: 1.1,
  outline: 1.25,
  tone: 0,
  morph: 0.12,
  snap: 0,
  ease: 0.25,
  density: 0.6,
  rate: 0.12,
  flash: 1,
  digits: 0.3,
  lines: 0.12,
  spot: 0.1,
  trail: 1,
  reveal: 2,
  glow: 0.6,
  lift: 1,
  liftLines: 0.25,
  paper: "#eeece6",
  ink: "#151515",
  accent: "#217346",
  up: "#1f8a4c",
  down: "#d1453b",
  grain: 0.05,
  dpr: 2,
};

/** Colour sets, applied over the other settings. */
export const THEMES: [string, Partial<LedgerSettings>][] = [
  ["Papier", { paper: defaults.paper, ink: defaults.ink, accent: defaults.accent, up: defaults.up, down: defaults.down, tone: 0 }],
  ["Nuit", { paper: "#0c0d10", ink: "#e9e7e1", accent: "#598eff", up: "#3ddc84", down: "#ff5a4a", tone: 0.8 }],
  ["Terminal", { paper: "#040805", ink: "#39ff88", accent: "#ffb000", up: "#39ff88", down: "#ff4040", tone: 0 }],
];

export type Ledger = {
  set(s: LedgerSettings): void;
  destroy(): void;
};

/** Selected cells: first column, row, last column, row, from the top left. */
export type Range = [number, number, number, number];

/** Column letters, as the header shows them. */
const letters = (c: number) =>
  c < 26 ? GLYPH_CHARS[13 + c] : GLYPH_CHARS[13 + Math.floor(c / 26) - 1] + GLYPH_CHARS[13 + (c % 26)];

/** The range as a spreadsheet writes it, B4 or B4:D9. */
export const address = ([c0, r0, c1, r1]: Range) =>
  `${letters(c0)}${r0 + 1}` + (c0 == c1 && r0 == r1 ? "" : `:${letters(c1)}${r1 + 1}`);

/** Weights of the charts for a pointer at (x, y), a share of the screen from the top left; they sum to 1. */
export function weights(x: number, y: number, s: Pick<LedgerSettings, "morph" | "snap">) {
  const d = CHARTS.map((_, i) => {
    const [ax, ay] = anchor(i);
    return (x - ax) ** 2 + (y - ay) ** 2;
  });
  const near = d.indexOf(Math.min(...d));
  const g = d.map((v) => Math.exp(-v / (2 * s.morph * s.morph)));
  const sum = g.reduce((a, b) => a + b, 0) || 1;
  return g.map((v, i) => (1 - s.snap) * (v / sum) + s.snap * (i == near ? 1 : 0));
}

const UNIFORMS = [
  "uResolution",
  "uChart",
  "uPaper",
  "uInk",
  "uAccent",
  "uUp",
  "uDown",
  "uGrain",
  "uCell",
  "uFrame",
  "uFill",
  "uData",
  "uText",
  "uHeatFx",
  "uRange",
  "uW",
  "uFont",
  "uHeat",
] as const;

// Atlas cell of one glyph, in px; the shader assumes this aspect (GA).
const GW = 34;
export const GH = 64;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** The glyphs in the site's mono, white on clear, one GW × GH cell each. */
function atlas(family: string) {
  const c = document.createElement("canvas");
  c.width = GLYPH_CHARS.length * GW;
  c.height = GH;
  const x = c.getContext("2d")!;
  x.font = `400 52px ${family}`;
  x.fillStyle = "#fff";
  x.textAlign = "center";
  const top = x.measureText("0").actualBoundingBoxAscent;
  [...GLYPH_CHARS].forEach((ch, i) => x.fillText(ch, (i + 0.5) * GW, (GH + top) / 2));
  return c;
}

/**
 * Binds the glyph atlas to texture unit 0, which must be the active one: clear at first, filled
 * once the site's mono has loaded, unless `alive` says the context is gone by then.
 */
export function glyphTexture(gl: WebGL2RenderingContext, alive: () => boolean) {
  const font = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, font);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-ibm-plex-mono").trim() || "monospace";
  document.fonts
    .load(`400 52px ${family}`)
    .catch(() => {})
    .then(() => {
      if (!alive()) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, font);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas(family));
      gl.generateMipmap(gl.TEXTURE_2D);
    });
}

/**
 * Draws the sheet into `canvas`, following the pointer over the whole window; dragging on the
 * canvas selects a range. `onFrame` gets the charts' weights and the selection after each frame.
 */
export function createLedger(canvas: HTMLCanvasElement, onFrame?: (w: number[], range: Range | null) => void): Ledger | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const u = program(gl, LEDGER, UNIFORMS);
  gl.uniform1i(u.uFont, 0);
  gl.uniform1i(u.uHeat, 1);

  let alive = true;
  glyphTexture(gl, () => alive);

  const heatTex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, heatTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let s = defaults;
  // Pointer in client px, null once it has left the window; `seen` is where it was last frame.
  let ptr: [number, number] | null = null;
  let seen: [number, number] | null = null;
  // Cell where a drag started, while the button is held.
  let from: [number, number] | null = null;
  let w = weights(0.5, 0.5, s);
  // Heat of each cell, row by row from the top left.
  let heat = new Float32Array(1);
  let bytes = new Uint8Array(1);
  let cols = 0;
  let rows = 0;
  let time = 0;
  let last = 0;
  let frameNo = 0;
  let raf = 0;
  // Last frame's sheet: device px per CSS px, cell size and headers (device px), canvas top left (client px).
  const geo = { k: 1, cw: 0, ch: 0, hw: 0, hh: 0, left: 0, top: 0 };

  /** Client px to device px from the sheet's top left. */
  const at = (p: [number, number]) => [(p[0] - geo.left) * geo.k - geo.hw, (p[1] - geo.top) * geo.k - geo.hh];
  /** Cell under client point p; null off the sheet. */
  const cellAt = (p: [number, number]): [number, number] | null => {
    if (!geo.cw) return null;
    const [x, y] = at(p);
    const c: [number, number] = [Math.floor(x / geo.cw), Math.floor(y / geo.ch)];
    return c[0] >= 0 && c[1] >= 0 && c[0] < cols && c[1] < rows ? c : null;
  };

  const point = (e: PointerEvent) => {
    ptr = [e.clientX, e.clientY];
  };
  const down = (e: PointerEvent) => {
    point(e);
    from = cellAt(ptr!);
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

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    if (!motion.matches) time += dt;

    const k = Math.min(devicePixelRatio, s.dpr);
    const W = Math.round(canvas.clientWidth * k);
    const H = Math.round(canvas.clientHeight * k);
    if (canvas.width != W || canvas.height != H) {
      canvas.width = W;
      canvas.height = H;
    }

    // Sheet geometry in device px, cells rounded to whole px so the grid lines stay sharp.
    const ch = Math.max(Math.round(s.row * k), 4);
    const cw = Math.max(Math.round(s.row * s.ratio * k), 4);
    const hw = s.headers ? Math.round(s.row * 2 * k) : 0;
    const hh = s.headers ? ch : 0;
    const c = Math.max(Math.ceil((W - hw) / cw), 1);
    const r = Math.max(Math.ceil((H - hh) / ch), 1);
    if (c != cols || r != rows) {
      cols = c;
      rows = r;
      heat = new Float32Array(c * r);
      bytes = new Uint8Array(c * r);
    }
    const rect = canvas.getBoundingClientRect();
    Object.assign(geo, { k, cw, ch, hw, hh, left: rect.left, top: rect.top });

    // Heat: fades, then is stamped along the pointer's path since last frame.
    const fade = s.trail > 0 ? Math.exp(-dt / s.trail) : 0;
    for (let i = 0; i < heat.length; i++) heat[i] *= fade;
    if (ptr && !motion.matches) {
      const [bx, by] = at(ptr);
      const [ax, ay] = at(seen ?? ptr);
      const rad = Math.max(s.spot * H, ch * 0.5);
      const n = Math.min(Math.ceil(Math.hypot(bx - ax, by - ay) / (rad * 0.5)), 64) || 1;
      for (let j = 1; j <= n; j++) {
        const x = ax + ((bx - ax) * j) / n;
        const y = ay + ((by - ay) * j) / n;
        const x0 = Math.max(Math.floor((x - rad) / cw), 0);
        const x1 = Math.min(Math.floor((x + rad) / cw), cols - 1);
        const y0 = Math.max(Math.floor((y - rad) / ch), 0);
        const y1 = Math.min(Math.floor((y + rad) / ch), rows - 1);
        for (let ty = y0; ty <= y1; ty++)
          for (let tx = x0; tx <= x1; tx++) {
            const v = 1 - smoothstep(0, rad, Math.hypot((tx + 0.5) * cw - x, (ty + 0.5) * ch - y));
            const i = ty * cols + tx;
            if (v > heat[i]) heat[i] = v;
          }
      }
    }
    seen = ptr;
    for (let i = 0; i < heat.length; i++) bytes[i] = (heat[i] * 255) | 0;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, heatTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    gl.activeTexture(gl.TEXTURE0);

    // The cell under the pointer, or the range dragged from `from` to it.
    const hover = ptr && cellAt(ptr);
    const a = from ?? hover;
    const b = hover ?? from;
    const range: Range | null =
      a && b ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] : null;

    const target = ptr ? weights(ptr[0] / innerWidth, ptr[1] / innerHeight, s) : w;
    const e = motion.matches || s.ease <= 0 ? 1 : 1 - Math.exp(-dt / s.ease);
    w = w.map((v, i) => v + (target[i] - v) * e);

    const sw = W - hw;
    const sh = H - hh;
    const gh = ch * 0.62;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.uResolution, W, H);
    gl.uniform4f(u.uCell, cw, ch, hw, hh);
    gl.uniform4f(u.uFrame, hw + sw / 2, hh + sh / 2, s.size * 0.5 * Math.min(sw / 1.6, sh), 0);
    gl.uniform4f(u.uFill, s.hatch * k, s.weight * k, s.outline * k, s.quantize);
    gl.uniform2f(u.uChart, s.dilate, s.tone);
    gl.uniform4f(u.uData, time, s.rate, s.density, s.flash);
    gl.uniform4f(u.uText, gh, Math.max(Math.log2(GH / gh), 0), s.digits, s.lines);
    gl.uniform4f(u.uHeatFx, s.reveal, s.glow, s.lift, s.liftLines);
    gl.uniform4fv(u.uRange, range ?? [-1, -1, -1, -1]);
    gl.uniform1fv(u.uW, w);
    gl.uniform3fv(u.uPaper, rgb(s.paper));
    gl.uniform3fv(u.uInk, rgb(s.ink));
    gl.uniform3fv(u.uAccent, rgb(s.accent));
    gl.uniform3fv(u.uUp, rgb(s.up));
    gl.uniform3fv(u.uDown, rgb(s.down));
    gl.uniform3f(u.uGrain, s.grain, frameNo++, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    onFrame?.(w, range);
  };
  raf = requestAnimationFrame(frame);

  return {
    set(next) {
      s = next;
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
