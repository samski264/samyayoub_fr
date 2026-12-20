import { VERT } from "@/components/webgl/context/shaders";
import { SIGNAL } from "./shaders";

/** The glyphs, in the shader's order, laid out 3 × 3 over the screen: each lights up under the pointer. */
export const GLYPHS = [
  ["Demi-tour", "#ff8c00"],
  ["Tout droit", "#3dff5a"],
  ["Piéton arrêté", "#ff2a14"],
  ["Gauche", "#ffaa22"],
  ["Feu", "#ff3018"],
  ["Droite", "#4dff4a"],
  ["Piéton qui marche", "#1ff0b8"],
  ["Vélo", "#22e8c0"],
  ["Anneaux", "#ffc21a"],
] as const;

/** Where glyph i sits, as a share of the screen from the top left. */
export const anchor = (i: number): [number, number] => [((i % 3) + 0.5) / 3, (Math.floor(i / 3) + 0.5) / 3];

export type SignalSettings = {
  /** Housing diameter, as a share of the short side of the screen. */
  size: number;
  /** LEDs across the diameter. */
  cells: number;
  /** LED diameter, as a share of their pitch. */
  dot: number;
  /** 0 = grid, 1 = staggered rows, 2 = concentric rings. */
  layout: number;
  /** Width of the contours and of the bike's tubes, in housing radii. */
  stroke: number;
  /** Width of each glyph's zone around its anchor, as a share of the screen: wider melts them more. */
  morph: number;
  /** 0 = the glyphs blend with the pointer's position, 1 = only the nearest one shows. */
  snap: number;
  /** Time the shape takes to follow the pointer, in s. */
  ease: number;
  gain: number;
  /** Halo around each lit LED. */
  glow: number;
  /** Glow of the whole shape, spilling onto the housing. */
  bloom: number;
  /** Light of the unlit LEDs. */
  off: number;
  grain: number;
  bg: string;
  housing: string;
  /** Highest device pixel ratio drawn. */
  dpr: number;
};

export const defaults: SignalSettings = {
  size: 0.78,
  cells: 40,
  dot: 0.78,
  layout: 0,
  stroke: 0.07,
  morph: 0.11,
  snap: 0,
  ease: 0.18,
  gain: 1.25,
  glow: 0.6,
  bloom: 0.35,
  off: 0.07,
  grain: 0.06,
  bg: "#050507",
  housing: "#111114",
  dpr: 2,
};

export type Signal = {
  set(s: SignalSettings): void;
  destroy(): void;
};

export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const toLinear = (c: number[]) => c.map((v) => v ** 2.2);
const COLORS = GLYPHS.map(([, c]) => toLinear(rgb(c)));
const UNIFORMS = ["uResolution", "uW", "uColor", "uBg", "uHousing", "uGrain", "uShape", "uLook"] as const;

/** The glyphs' colours blended with the weights `w`, linear. */
export const blend = (w: number[]) => [0, 1, 2].map((c) => w.reduce((acc, v, i) => acc + v * COLORS[i][c], 0));

/** A program drawing `fs` over the full-screen triangle, with the locations of `names`. */
export function program<N extends string>(gl: WebGL2RenderingContext, fs: string, names: readonly N[]) {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  gl.useProgram(p);
  return Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) as Record<N, WebGLUniformLocation | null>;
}

/** Weights of the glyphs for a pointer at (x, y), a share of the screen from the top left; they sum to 1. */
export function weights(x: number, y: number, s: Pick<SignalSettings, "morph" | "snap">) {
  const d = GLYPHS.map((_, i) => {
    const [ax, ay] = anchor(i);
    return (x - ax) ** 2 + (y - ay) ** 2;
  });
  const near = d.indexOf(Math.min(...d));
  const g = d.map((v) => Math.exp(-v / (2 * s.morph * s.morph)));
  const sum = g.reduce((a, b) => a + b, 0) || 1;
  return g.map((v, i) => (1 - s.snap) * (v / sum) + s.snap * (i == near ? 1 : 0));
}

/**
 * Draws the module into `canvas`, following the pointer over the whole window.
 * `onFrame` gets the glyphs' weights after each frame.
 */
export function createSignal(canvas: HTMLCanvasElement, onFrame?: (w: number[]) => void): Signal | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const u = program(gl, SIGNAL, UNIFORMS);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let s = defaults;
  let pointer: [number, number] = [0.5, 0.5];
  let w = weights(...pointer, s);
  let last = 0;
  let frameNo = 0;
  let raf = 0;

  const move = (e: PointerEvent) => {
    pointer = [e.clientX / innerWidth, e.clientY / innerHeight];
  };
  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", move, { passive: true });

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;

    const k = Math.min(devicePixelRatio, s.dpr);
    const W = Math.round(canvas.clientWidth * k);
    const H = Math.round(canvas.clientHeight * k);
    if (canvas.width != W || canvas.height != H) {
      canvas.width = W;
      canvas.height = H;
    }

    const target = weights(...pointer, s);
    const a = motion.matches || s.ease <= 0 ? 1 : 1 - Math.exp(-dt / s.ease);
    w = w.map((v, i) => v + (target[i] - v) * a);
    const color = blend(w).map((v) => v ** (1 / 2.2));

    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.uResolution, W, H);
    gl.uniform1fv(u.uW, w);
    gl.uniform3fv(u.uColor, color);
    gl.uniform3fv(u.uBg, rgb(s.bg));
    gl.uniform3fv(u.uHousing, rgb(s.housing));
    gl.uniform3f(u.uGrain, s.grain, frameNo++, s.layout);
    gl.uniform4f(u.uShape, s.size, s.cells, s.dot, s.stroke);
    gl.uniform4f(u.uLook, s.gain, s.glow, s.bloom, s.off);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    onFrame?.(w);
  };
  raf = requestAnimationFrame(frame);

  return {
    set(next) {
      s = next;
    },
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", move);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
