import { blend, GLYPHS, program, rgb, toLinear, weights } from "@/app/lab/archive/_shared/signal/renderer";
import { LENS } from "@/app/lab/archive/_shared/signal/shaders";

export type LensSettings = {
  /** Distance between two signal heads, as a share of half the short side of the screen. */
  module: number;
  /** LEDs across a head. */
  cells: number;
  /** LED diameter, as a share of their pitch. */
  dot: number;
  /** 0 = grid, 1 = staggered rows, 2 = concentric rings. */
  layout: number;
  /** Width of the contours and of the bike's tubes, in head radii. */
  stroke: number;
  gain: number;
  /** Halo around each lit LED. */
  glow: number;
  /** Light of the heads away from the ball, as a share of full. */
  idle: number;
  /** Light of the unlit LEDs. */
  off: number;
  /** Glyph changes per s, on average for each head; 0 = still. */
  auto: number;
  /** Reach of the ball over the heads, as a share of half the short side. */
  wake: number;
  /** Width of each glyph's zone around its anchor, as a share of the screen. */
  morph: number;
  /** 0 = the zone glyphs blend with the ball's position, 1 = only the nearest one shows. */
  snap: number;
  /** Ball radius, as a share of half the short side. */
  radius: number;
  /** Distance from the ball's centre to the wall, in ball radii: past ~1.5 the image turns over. */
  wall: number;
  ior: number;
  dispersion: number;
  samples: number;
  absorb: number;
  tint: string;
  reflect: number;
  specular: number;
  halo: number;
  /** Rim of the ball lit in the colour of its zone's signal. */
  rim: number;
  /** Angle of the studio window reflected in the ball, in degrees. */
  light: number;
  mullions: number;
  soft: number;
  window: string;
  windowPower: number;
  warm: string;
  warmPower: number;
  ambient: string;
  /** Time the ball takes to reach the pointer, in s. */
  follow: number;
  /** 0 = settles without overshoot, towards 1 = springy. */
  bounce: number;
  exposure: number;
  bg: string;
  housing: string;
  grain: number;
  dpr: number;
};

export const lensDefaults: LensSettings = {
  module: 0.42,
  cells: 22,
  dot: 0.8,
  layout: 0,
  stroke: 0.09,
  gain: 1.6,
  glow: 0.6,
  idle: 0.25,
  off: 0.06,
  auto: 0.12,
  wake: 0.55,
  morph: 0.11,
  snap: 0,
  radius: 0.36,
  wall: 2.4,
  ior: 1.5,
  dispersion: 0.12,
  samples: 7,
  absorb: 0.15,
  tint: "#dfe8ff",
  reflect: 0.6,
  specular: 0.5,
  halo: 0.25,
  rim: 0.35,
  light: -99,
  mullions: 7,
  soft: 0.5,
  window: "#7aa4ff",
  windowPower: 1.4,
  warm: "#d67d00",
  warmPower: 2.5,
  ambient: "#171717",
  follow: 0.35,
  bounce: 0.35,
  exposure: 1.15,
  bg: "#030304",
  housing: "#0e0e10",
  grain: 0.06,
  dpr: 2,
};

export type Lens = {
  set(s: LensSettings): void;
  destroy(): void;
};

const UNIFORMS = [
  "uResolution",
  "uAuto",
  "uColor",
  "uBg",
  "uHousing",
  "uGrain",
  "uTint",
  "uWindow",
  "uWarm",
  "uAmbient",
  "uLight",
  "uPalette",
  "uShape",
  "uLook",
  "uOrb",
  "uOptics",
  "uGlass",
  "uExposure",
  "uTime",
  "uW",
] as const;

const PALETTE = GLYPHS.flatMap(([, c]) => toLinear(rgb(c)));
const lin = (hex: string, k = 1) => toLinear(rgb(hex)).map((v) => v * k);

/**
 * Draws the panel and the ball into `canvas`; the ball follows the pointer over the whole window.
 * `onFrame` gets the zone glyphs' weights after each frame.
 */
export function createLens(canvas: HTMLCanvasElement, onFrame?: (w: number[]) => void): Lens | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;
  const u = program(gl, LENS, UNIFORMS);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let s = lensDefaults;
  // Pointer and ball in screen uv: centred, over half the short side, y up.
  let target = [0, 0];
  let pos = [0, 0];
  let vel = [0, 0];
  let w = weights(0.5, 0.5, s);
  let last = 0;
  let frameNo = 0;
  let raf = 0;

  const move = (e: PointerEvent) => {
    const m = Math.min(innerWidth, innerHeight);
    target = [(2 * e.clientX - innerWidth) / m, (innerHeight - 2 * e.clientY) / m];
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

    // Damped spring, stepped finely enough to stay stable when springy.
    if (motion.matches || s.follow <= 0) {
      pos = target;
      vel = [0, 0];
    } else {
      const om = 4 / s.follow;
      const zeta = 1 - 0.85 * s.bounce;
      for (let left = dt; left > 0; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240);
        vel = vel.map((v, i) => v + (om * om * (target[i] - pos[i]) - 2 * zeta * om * v) * h);
        pos = pos.map((p, i) => p + vel[i] * h);
      }
    }

    const m = Math.min(W, H);
    const zone = weights((pos[0] * m + W) / 2 / W, 1 - (pos[1] * m + H) / 2 / H, s);
    const a = motion.matches ? 1 : 1 - Math.exp(-dt / 0.18);
    w = w.map((v, i) => v + (zone[i] - v) * a);

    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.uResolution, W, H);
    gl.uniform1fv(u.uW, w);
    gl.uniform3fv(u.uColor, blend(w));
    gl.uniform3fv(u.uPalette, PALETTE);
    gl.uniform3fv(u.uBg, lin(s.bg));
    gl.uniform3fv(u.uHousing, lin(s.housing));
    gl.uniform3f(u.uGrain, s.grain, frameNo++, s.layout);
    gl.uniform2f(u.uAuto, motion.matches ? 0 : s.auto, s.wake);
    gl.uniform1f(u.uTime, t / 1000);
    gl.uniform4f(u.uShape, s.module, s.cells, s.dot, s.stroke);
    gl.uniform4f(u.uLook, s.gain, s.glow, s.idle ** 2.2, s.off ** 2.2);
    gl.uniform4f(u.uOrb, pos[0], pos[1], s.radius, s.radius * (4 / 3.873) * s.wall);
    gl.uniform4f(u.uOptics, s.ior, s.dispersion, s.samples, s.absorb);
    gl.uniform3fv(u.uTint, lin(s.tint));
    gl.uniform4f(u.uGlass, s.reflect, s.specular, s.halo, s.rim);
    gl.uniform3f(u.uLight, (s.light * Math.PI) / 180, s.mullions, s.soft);
    gl.uniform3fv(u.uWindow, lin(s.window, s.windowPower));
    gl.uniform3fv(u.uWarm, lin(s.warm, s.warmPower));
    gl.uniform3fv(u.uAmbient, lin(s.ambient));
    gl.uniform1f(u.uExposure, s.exposure);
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
