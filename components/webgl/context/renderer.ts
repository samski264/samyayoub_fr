import { DS } from "@/components/designSystem";
import { BLUR, DOWN, GLASS_BLUR, ORB, PANEL, PANEL_VERT, POST, POST_COPY, VERT } from "./shaders";
import { guard, watchContext } from "./contextManager";
import { idle, onWake } from "./idle";
import { trace, vary } from "./perf";

/**
 * Effects of the pointer, followed over the whole window so that layers on top don't block it.
 * They add to the other settings rather than replace them, and stop with reduced motion.
 */
export type OrbPointer = {
  /** The ball turns its face towards the pointer, up to this angle in rad. */
  follow: number;
  /** The ball moves towards the pointer by this share of their distance; below 0 it moves away. */
  parallax: number;
  /** The window turns around the view axis to the pointer's side: 1 = all the way, -1 = to the opposite side. */
  lightFollow: number;
  /** Size gained with the pointer over the ball, as a share of the size. */
  swell: number;
  /** Glow added with the pointer over the ball. */
  shine: number;
  /** Grip of the pointer when it sweeps across the ball: 1 = the surface follows it, then spins on. */
  brush: number;
  /** Dimples added to the orb's own, carved in one after the other; 32 in all at most. Fixed, the pointer does not change it. */
  hoverDimples: number;
  /** Dimple radius, in ball radii. Above 0 it replaces the orb's own; the pointer does not change it. */
  hoverDimpleSize: number;
  /** Dimple shift per radius of pointer travel, in rad. The pattern stays where the movement left it. */
  dimpleMove: number;
  /** 0 = the dimples shift only with the pointer around the ball (see `reach`), 1 = wherever it moves on the screen. */
  dimpleFree: number;
  /**
   * 0..1: sends the dimples to the far side of the ball from the camera, where they show through
   * the glass; at 1 none is on its face, however the pointer shifts them.
   */
  dimpleBack: number;
  /** Shift of the dimples on their own, all the time, in rad/s; the pointer's travel adds to it. */
  dimpleDrift: number;
  /** With `dimpleBack`: gathers the dimples toward the point opposite the camera; 0 = spread over the whole far side. */
  dimpleGather: number;
  /** Spread of the dimples' radii, each way around their mean: 0 = all the same size. */
  dimpleVary: number;
  /** Time the dimples take to come to rest once the pointer stops, in s; 0 = they stop with it. */
  dimpleInertia: number;
  /**
   * 1 = a mouse that leaves the window leaves the effects as they are, 0 = they settle back.
   * The lit tiles of the mosaic fade either way.
   */
  hold: number;
  /** Distance past the ball's edge, in radii, over which swell, shine, brush and the dimple shift (unless `dimpleFree`) fade out. */
  reach: number;
  /** Response time of the effects, in s. */
  ease: number;
  /** 0 = settles without overshoot, towards 1 = springy. */
  bounce: number;
  /**
   * The mosaic's tiles light up around the pointer and fade behind it; the grid effects below
   * follow that heat, 0..1 per tile. Radius of the lit spot, as a share of the screen height.
   */
  gridSpot: number;
  /** Time the lit tiles take to fade once the pointer has passed, in s; 0 = no trail. */
  gridTrail: number;
  /** Heat everywhere, pointer or not: the grid effects at this share across the whole mosaic. */
  gridFloor: number;
  /** Grid line strength added where the tiles are lit (see `lines`). */
  gridLines: number;
  /** Light of `gridColor` drawn on the grid lines where the tiles are lit, so they show on black too. */
  gridGlow: number;
  gridColor: string;
  /** 0..1: the lit tiles melt back into the smooth image. */
  gridReveal: number;
  /** Tile relief added where the tiles are lit (see `tileRelief`). */
  gridRelief: number;
  /**
   * Tile size at the pointer, in octaves. Above 0 the tiles there grow, still square, up to about
   * 1.6, and push the ones around, which shrink to make room. Below 0 they split into 2 × 2, 4 × 4…
   * squares on the same grid, for a finer image. Over about the spot (`gridSpot`); then they ease
   * back as the trail fades (`gridTrail`).
   */
  gridSize: number;
  /** Pointer speed giving the full `gridSize`, in screen heights per s; 0 = full size change at rest too. */
  gridSpeed: number;
};

export const noPointer: OrbPointer = {
  follow: 0,
  parallax: 0,
  lightFollow: 0,
  swell: 0,
  shine: 0,
  brush: 0,
  hoverDimples: 0,
  hoverDimpleSize: 0,
  dimpleMove: 0,
  dimpleFree: 0,
  dimpleBack: 0,
  dimpleDrift: 0,
  dimpleGather: 0.2,
  dimpleVary: 0.225,
  dimpleInertia: 0,
  hold: 0,
  reach: 1,
  ease: 0.5,
  bounce: 0,
  gridSpot: 0.12,
  gridTrail: 0.8,
  gridFloor: 0,
  gridLines: 0,
  gridGlow: 0,
  gridColor: DS.signalBlue,
  gridReveal: 0,
  gridRelief: 0,
  gridSize: 0,
  gridSpeed: 2,
};

/**
 * The soft light of mesh-light.glsl in samy.pen: the orb's colours gathered around a centre, folded,
 * and fading out into a paper, the gradient's last colour (see OrbSettings.meshLight).
 */
export type MeshLight = {
  tint: string;
  cold: string;
  shade: string;
  light: string;
  warm: string;
  /** How much the colours cover the paper at their centre, 0..1. */
  strength: number;
  /** Weight of the warm colour, against 1 for the tint. */
  warmMix: number;
  /** Power of the distance: higher gives sharper patches of each colour. */
  sharp: number;
  /** How far from the centre the colours give way to the paper, in screen heights. */
  reach: number;
  scale: number;
  /** Folds of the plane the colours lie on, 0 = none. */
  warp: number;
  /** Centre, as a share of the width from the left and of the height from the bottom. */
  x: number;
  y: number;
  grain: number;
  /**
   * How far its colours reach out to the ball, each drawn out from its place toward it as a streak
   * that thins on its way: up to this share of the way there; 0 = still, as in samy.pen.
   */
  follow: number;
  /** Share of the way to the ball its centre comes, the whole light with it; 0 = it stays put. */
  lean: number;
  /** Time its colours take to catch up with the ball, in s; each its own, so they trail like a liquid. */
  lag: number;
  /**
   * As the ball comes back towards it, how much it flows the other way: from the ball back to its
   * place, its colours drawn out all the way to the ball, thick there and thinning towards home;
   * 0 = it only draws back in. Once the ball stops coming, it flows out to it again.
   */
  back: number;
  /** Drift of the colours and of the folds on their own, as mesh-light.glsl's u_drift; 0 = still. */
  drift: number;
};

// Where the light's colours sit around its centre, in its scale (mesh-light.glsl's pt() calls):
// tint, cold, shade, light, paper, warm.
const MESH_AT = [
  [0, 0],
  [0.24, 0.16],
  [-0.16, 0.22],
  [0.1, 0.42],
  [-0.03, 0.13],
  [0.32, 0.5],
];
// How much of MeshLight.follow each one takes (the paper none: it stays the light's ground), and
// its lag, as a share of MeshLight.lag.
const MESH_REACH = [1, 0.6, 0.4, 0.8, 0, 0.45];
const MESH_LAG = [1, 1.4, 1.8, 0.75, 1, 2.2];

export type OrbSettings = OrbPointer & {
  /** Ball radius, as a share of half the short side of the screen. */
  size: number;
  /** Height of the bumps, in ball radii; 0 = perfect sphere, much cheaper. */
  relief: number;
  /** Bump frequency over the ball. */
  scale: number;
  /** 0 = smooth lumps, 1 = rounded lumps split by sharp creases, as in ice. */
  creases: number;
  /** Noise octaves, 1 to 6: each adds finer detail and costs one more noise lookup. */
  octaves: number;
  /** Speed at which the relief morphs, 0 = frozen. */
  flow: number;
  /** Auto rotation, in rad/s. */
  spin: number;
  /** Up to 16; a fraction carves the last one in part. */
  dimples: number;
  /** Dimple radius, in ball radii. */
  dimpleSize: number;
  ior: number;
  /** Index spread from red to violet; 0 = no rainbow fringes. */
  dispersion: number;
  /** Wavelength samples: more gives smoother fringes, each costs one environment lookup. */
  samples: number;
  /** Light absorbed per radius crossed, for the colours away from the tint. */
  absorb: number;
  tint: string;
  reflect: number;
  specular: number;
  halo: number;
  exposure: number;
  /** Window direction around the view axis, in degrees (seen upside down through the ball). */
  light: number;
  mullions: number;
  /** Softness of the light edges and mullions, as if out of focus; 0 = sharp. */
  soft: number;
  window: string;
  windowPower: number;
  warm: string;
  warmPower: number;
  ambient: string;
  bg: string;
  /** Ball render resolution, as a share of the canvas: the raymarch cost goes with its square. */
  res: number;
  /** Blur radius, in % of the screen height. */
  blur: number;
  /** Horizontal + vertical blur passes: more is smoother and wider. */
  passes: number;
  /** 0 = sharp image, 1 = only the blurred one. */
  blurMix: number;
  /** Blurred image added on top, as a bloom. */
  glow: number;
  /** Red and blue pulled apart towards the screen edges. */
  aberration: number;
  grain: number;
  /** Grain cell, in device pixels. */
  grainSize: number;
  /** Mosaic tiles per screen height, 0 = no mosaic. */
  tiles: number;
  /** 0 = smooth image, 1 = one flat colour per tile. */
  pixel: number;
  /** Grid line between tiles: above 0 brightens the tile's colour, below 0 darkens the gaps. */
  lines: number;
  /** Diagonal shading inside each tile, lit from the top left. */
  tileRelief: number;
  /** Device pixel ratio cap of the final image; the ball itself follows `res`. */
  dpr: number;
  /** Ball centre offset, as a share of the canvas width and height (y up). */
  offsetX: number;
  offsetY: number;
  /** 1 = the final image flipped left to right, offset and mosaic included. */
  mirror: number;
  /** Starting tilt, in rad; dragging turns the ball from there. */
  pitch: number;
  /** Vertical gradient the image is screened over, as [colour, position from the top 0..1]; empty = none. */
  ground: [string, number][];
  /** Arches the gradient like a horizon at dusk: its edges sink by bend × (distance from the centre)², in screen heights. */
  bend: number;
  /** Shape of that arch: the power of the distance, 2 = a parabola, 1 = a point, higher = flat in the middle, steep at the edges. */
  bendShape: number;
  /** Where the arch peaks, as a share of the canvas width off its centre (+ = right). */
  bendCenter: number;
  /** The ball stays opaque in front of the gradient; only what is around it is screened over it. */
  groundBehind: boolean;
  /**
   * The gradient by mosaic tile, one colour each, the tiles shifted along it: by up to this much
   * each (first), and by column (second), in screen heights from the lowest to the highest; then
   * the width of a column, in tiles. [0, 0, 1] = the smooth gradient.
   */
  groundTiles: [number, number, number];
  /** What the gradient's last colour gives way to, opaque: that light, over it; null = the colour. */
  meshLight: MeshLight | null;
  /** With groundBehind and a light, the share of the ball kept in front of the gradient: 0 = none. */
  meshLightBall: number;
  /**
   * With a light, how much the ball turns into it, seen through the ball upside down, its own image
   * left as shading, highlights and fringes: 0 = the ball as drawn.
   */
  meshLightFuse: number;
  /**
   * Swell of the light in the ball's middle; how far the light is stretched out from it at its edge
   * and around it, in radii; and the ball's glow of tint in the light, against 1 for the light's own.
   */
  meshLightLens: [number, number, number];
  /**
   * With a light, once drawn out into a slab (see Orb.aim): how much of its image gives way to a
   * sharp outline, the light behind it bent by its edges (1 = all), and the light of that outline.
   * Then how much the ball melts into the glass card by it (see Orb.aim): their outlines join over
   * that share of the ball's radius, 0 = the ball as it is.
   */
  meshLightEdge: [number, number, number];
  /**
   * The page's scroll, in screen heights: going back up it, the light flows back from the ball, as
   * when the ball comes back towards it (see MeshLight.back).
   */
  meshLightScroll: number;
};

/** Clear ball refracting a window, as a crystal ball photographed out of focus in a dark room. */
export const crystal: OrbSettings = {
  size: 1.1,
  relief: 0,
  scale: 2.95,
  creases: 1,
  octaves: 3,
  flow: 0,
  spin: 0,
  dimples: 8,
  dimpleSize: 0.22,
  ior: 1.41,
  dispersion: 0.05,
  samples: 5,
  absorb: 0.25,
  tint: DS.ink,
  reflect: 0.6,
  specular: 0.4,
  halo: 0.25,
  exposure: 1.15,
  light: -99,
  mullions: 7,
  soft: 0.5,
  window: DS.signalBlue,
  windowPower: 1.4,
  warm: DS.accent,
  warmPower: 2.5,
  ambient: DS.ink,
  bg: DS.ink,
  res: 0.3,
  blur: 1.3,
  passes: 2,
  blurMix: 0.75,
  glow: 0.35,
  aberration: 0.3,
  grain: 0.11,
  grainSize: 1,
  tiles: 70,
  pixel: 1,
  lines: 0.4,
  tileRelief: 0,
  dpr: 1,
  offsetX: 0,
  offsetY: 0,
  mirror: 0,
  pitch: 0.3,
  ground: [],
  bend: 0,
  bendShape: 2,
  bendCenter: 0,
  groundBehind: false,
  groundTiles: [0, 0, 1],
  meshLight: null,
  meshLightBall: 1,
  meshLightFuse: 0,
  meshLightLens: [0, 0, 0],
  meshLightEdge: [0, 0, 0],
  meshLightScroll: 0,
  ...noPointer,
};

/** Melted ice: lumps and creases, dimples, strong blue and orange fringes. */
export const ice: OrbSettings = {
  ...crystal,
  size: 0.62,
  relief: 0.11,
  scale: 0.85,
  creases: 0.9,
  octaves: 3,
  flow: 0.06,
  spin: 0.1,
  dimples: 5,
  dimpleSize: 0.2,
  ior: 1.45,
  dispersion: 0.16,
  samples: 7,
  absorb: 0.15,
  tint: DS.accentBluePale,
  reflect: 1.6,
  specular: 2.5,
  halo: 0.2,
  exposure: 1.7,
  light: -60,
  mullions: 3,
  soft: 0.3,
  window: DS.accentBluePale,
  windowPower: 1.1,
  warm: DS.accent,
  warmPower: 3,
  ambient: DS.accentBlueDeep,
  res: 0.35,
  blur: 0.8,
  blurMix: 0.45,
  glow: 0.25,
  aberration: 0.6,
  grain: 0.16,
  grainSize: 1,
};

/** What a frame of the orb is drawn from: its settings and the state they led to. */
export type OrbFrame = {
  s: OrbSettings;
  /** Canvas size, then ball render size, in px. */
  w: number;
  h: number;
  lw: number;
  lh: number;
  /** Device pixel ratio of the canvas. */
  k: number;
  morph: number;
  rot: number[];
  size: number;
  /** How far the ball is drawn out each way along x and y, in its radii (ORB's uBox): 0, 0 = a ball. */
  box: number[];
  /** The glass card by the ball (see Orb.aim): centre, half size and corner radius, in canvas px, y up; 0s = none. */
  card: number[];
  /** How much its outline lies on a glass card's (see Orb.aim), 0 to 1. */
  merge: number;
  /**
   * With a mesh light, each of its colours as a streak, from its place to where the ball has drawn
   * it (see MeshLight.follow): x, y, then x, y, in screen heights from the bottom left; 6 × 4 values.
   */
  mesh: number[];
  /** Phase of the light's folds as they drift, in rad. */
  meshPhase: number;
  /** How much the light flows back from the ball rather than out to it (see MeshLight.back), 0 to 1. */
  meshEbb: number;
  /** Dimples and their radius. */
  dimples: number;
  dimpleSize: number;
  /** Rotation of the dimple pattern in view space, column-major. */
  cup: number[];
  ox: number;
  oy: number;
  /** Window angle, in rad. */
  light: number;
  glow: number;
  /** Grain frame, 0 = still. */
  grain: number;
  /** Tile size change at the pointer, as POST's uWarp. */
  warp: number[];
  /** Side of a mosaic tile in device px, 0 = no mosaic; then POST's uHeatO. */
  tile: number;
  heatO: number[];
  /** Heat of each mosaic tile (0..255), hw per row from tile heatO. */
  heat: Uint8Array;
  hw: number;
  /** Bumped when the heat changes, when the ball does, and when the image does other than by its grain. */
  heatId: number;
  scene: number;
  version: number;
};

export type Orb = {
  /** The box the image fills: the orb's canvas, or for a hosted orb the element given in its place. */
  canvas: HTMLElement;
  /**
   * Drawn by a host in its own context (see createOrb) rather than in a canvas of its own: the
   * host calls step() in each of its frames, then paints frame() with an orbPainter.
   */
  hosted: boolean;
  /** Hosted: the host's request for a frame, null once it lets the orb go; the orb asks for frames through it. */
  host: (request: (() => void) | null) => void;
  /** Hosted: moves the orb on to `now` (ms, as rAF gives it); whether its image changed, and whether it wants another frame. */
  step: (now: number) => [boolean, boolean];
  /** A new `pitch` resets the ball's tilt. */
  set: (s: Partial<OrbSettings>) => void;
  /** The state of the last frame, for an orbPainter in another context. */
  frame: () => OrbFrame;
  /**
   * Sends the ball where `to` says, asked every frame: its centre in client px and its diameter in
   * px, or null for the place and size of its settings. With a width and a height after them, in
   * px, the ball is drawn out into a slab that wide and that high on the screen, as thick as the
   * diameter, which is that of its rounded edges and corners. After those, the glass card by the
   * ball, which it melts into (see meshLightEdge): its left, top, width, height and corner radius,
   * in client px. Last, how much its outline lies on a card's, 0 to 1 (see outline): its own
   * outline's light gives way to the card's. It gets there in about `ease` seconds (a function
   * can choose a duration each frame), at once with reduced motion. null = back to its settings for good.
   */
  aim: (to: (() => number[] | null) | null, ease?: number | (() => number)) => void;
  /** Calls `cb` after each frame whose image changed other than by its grain; returns the unsubscribe. */
  listen: (cb: () => void) => () => void;
  /** Frames drawn and CPU ms spent since the last call. */
  stats: () => [number, number];
  destroy: () => void;
};

export type OrbPainter = {
  /**
   * Draws `f` into `out` (null = the canvas), w × h px. A copy painter draws the orb canvas's box
   * `rect` (x, y from the bottom, width, height, in out's px) over `page` (sRGB).
   */
  paint: (f: OrbFrame, out: WebGLFramebuffer | null, w: number, h: number, rect?: number[], page?: number[]) => void;
};

/**
 * The ball's outline as `f` draws it, drawn out into its slab: its centre (x as on the screen,
 * mirrored with the image), its radius, which rounds the slab's corners, then how far the slab's
 * edges are past it along x and y; in canvas px, y up.
 */
export const outline = (f: OrbFrame) => {
  // As ORB draws it: centred at 0.5 + the offset, its radius `size` of half the short side.
  const r = (f.size * Math.min(f.w, f.h)) / 2;
  const x = f.w * (0.5 + f.ox);
  // Where the camera, 4 radii away, sees the ball at the slab's end (the inverse of the frame's box).
  const out = (b: number) => (((4 * b + Math.sqrt(b * b + 15)) / 15) * 3.873 - 1) * r;
  return [f.s.mirror ? f.w - x : x, f.h * (0.5 + f.oy), r, out(f.box[0]), out(f.box[1])];
};

const UNIFORMS = [
  "uResolution",
  "uMorph",
  "uRot",
  "uCup",
  "uBack",
  "uVary",
  "uBox",
  "uShape",
  "uDetail",
  "uOptics",
  "uLook",
  "uLight",
  "uTint",
  "uWindow",
  "uWarm",
  "uAmbient",
  "uBg",
  "uTex",
  "uDir",
  "uScene",
  "uBlur",
  "uPost",
  "uGrain",
  "uMosaic",
  "uPlace",
  "uGround",
  "uGrounds",
  "uBend",
  "uBehind",
  "uRise",
  "uHeat",
  "uGrid",
  "uGridLight",
  "uWarp",
  "uHeatO",
  "uRect",
  "uPage",
  "uMeshOn",
  "uMeshCol",
  "uMeshShape",
  "uMeshPlace",
  "uMeshPts",
  "uBall",
  "uBallBox",
  "uBallLens",
  "uBallEdge",
  "uCard",
  "uCardR",
  "uMerge",
] as const;

// Settings the ball and its blur are drawn from; the others only reach the final pass.
const SCENE: (keyof OrbSettings)[] = [
  "relief",
  "scale",
  "creases",
  "octaves",
  "dimples",
  "dimpleSize",
  "ior",
  "dispersion",
  "samples",
  "absorb",
  "tint",
  "reflect",
  "specular",
  "halo",
  "exposure",
  "mullions",
  "soft",
  "window",
  "windowPower",
  "warm",
  "warmPower",
  "ambient",
  "bg",
  "blur",
  "passes",
];

const GROUND_STOPS = 8;

type Program = { p: WebGLProgram; u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null> };
type Target = [WebGLFramebuffer, WebGLTexture];

/** sRGB hex to linear RGB, times k. */
const linear = (hex: string, k = 1): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => (v / 255) ** 2.2 * k;
  return [c(n >> 16), c((n >> 8) & 255), c(n & 255)];
};

const srgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Angle in degrees, to [-180, 180]. */
const wrap = (a: number) => a - 360 * Math.round(a / 360);

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / Math.max(b - a, 1e-3), 0), 1);
  return t * t * (3 - 2 * t);
};

/** How far the arch's edges sink below its top, in screen heights: the deepest of the canvas. */
export const sink = (s: Pick<OrbSettings, "bend" | "bendShape" | "bendCenter">, aspect: number) =>
  Math.max(s.bend, 0) * (aspect * (0.5 + Math.abs(s.bendCenter))) ** s.bendShape;

/** Whether the image is all white: the ground ends in white over the whole canvas, its bend included, and the ball is screened over it too. */
const covered = (s: OrbSettings, aspect: number) => {
  const end = s.ground.at(-1);
  return !s.groundBehind && !s.meshLight && !!end && srgb(end[0]).every((v) => v == 1) && end[1] <= -sink(s, aspect);
};

/** Whether values moved by more than shows. */
const moved = (a: number[], b: number[]) => a.length != b.length || a.some((v, i) => Math.abs(v - b[i]) > 1e-5);

const compile = (gl: WebGL2RenderingContext, fs: string): Program => {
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
  return { p, u: Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(p, n)])) as Program["u"] };
};

const fbo = (gl: WebGL2RenderingContext, w: number, h: number): Target => {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  const f = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return [f, t];
};

/**
 * The orb's passes in a WebGL2 context, the ball and its blur redrawn only when `scene` changes.
 * A copy is for glass, which blurs it far past its detail (see POST_COPY): another context draws
 * it from the orb's frame rather than reading its canvas, which WebKit does through the CPU.
 */
export function orbPainter(gl: WebGL2RenderingContext, copy = false): OrbPainter {
  const orb = compile(gl, ORB);
  const blur = compile(gl, BLUR);
  const post = compile(gl, copy ? POST_COPY : POST);
  // Low-resolution ball, then two targets of the same size for the blur ping-pong.
  let targets: Target[] = [];
  let tw = 0;
  let th = 0;
  let scene = -1;
  let heatId = -1;
  const heatTex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, heatTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const bind = (f: WebGLFramebuffer | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, w, h);
  };

  return {
    paint: (f, out, w, h, rect = [0, 0, w, h], page = [0, 0, 0]) => {
      const { s, lw, lh } = f;
      if (tw != lw || th != lh) {
        for (const [fb, t] of targets) {
          gl.deleteFramebuffer(fb);
          gl.deleteTexture(t);
        }
        targets = [fbo(gl, lw, lh), fbo(gl, lw, lh), fbo(gl, lw, lh)];
        tw = lw;
        th = lh;
        scene = -1;
      }
      const [sc, a, b] = targets;

      if (f.scene != scene) {
        scene = f.scene;
        bind(sc[0], lw, lh);
        gl.useProgram(orb.p);
        const u = orb.u;
        gl.uniform2f(u.uResolution, lw, lh);
        gl.uniform1f(u.uMorph, f.morph);
        gl.uniformMatrix3fv(u.uRot, false, f.rot);
        gl.uniformMatrix3fv(u.uCup, false, f.cup);
        gl.uniform2f(u.uBack, s.dimpleBack || 0, s.dimpleGather ?? 0.2);
        gl.uniform1f(u.uVary, s.dimpleVary ?? 0.225);
        gl.uniform4f(u.uShape, f.size, s.relief, s.scale, s.creases);
        gl.uniform2fv(u.uBox, f.box);
        gl.uniform3f(u.uDetail, s.octaves, f.dimples, f.dimpleSize);
        gl.uniform4f(u.uOptics, s.ior, s.dispersion, s.samples, s.absorb);
        gl.uniform4f(u.uLook, s.reflect, s.specular, s.halo, s.exposure);
        gl.uniform3f(u.uLight, f.light, s.mullions, s.soft);
        gl.uniform3f(u.uTint, ...linear(s.tint));
        gl.uniform3f(u.uWindow, ...linear(s.window, s.windowPower));
        gl.uniform3f(u.uWarm, ...linear(s.warm, s.warmPower));
        gl.uniform3f(u.uAmbient, ...linear(s.ambient));
        gl.uniform3f(u.uBg, ...linear(s.bg));
        gl.uniform3f(u.uPlace, f.ox, f.oy, s.mirror);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // The outer tap lands at the blur radius, in UV along each axis.
        const step = (s.blur * 0.01) / 3.231;
        gl.useProgram(blur.p);
        gl.uniform2f(blur.u.uResolution, lw, lh);
        let src = sc;
        for (let i = 0; i < s.passes; i++) {
          bind(a[0], lw, lh);
          gl.bindTexture(gl.TEXTURE_2D, src[1]);
          gl.uniform2f(blur.u.uDir, (step * lh) / lw, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          bind(b[0], lw, lh);
          gl.bindTexture(gl.TEXTURE_2D, a[1]);
          gl.uniform2f(blur.u.uDir, 0, step);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          src = b;
        }
      }

      if (f.heatId != heatId) {
        heatId = f.heatId;
        gl.bindTexture(gl.TEXTURE_2D, heatTex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, f.hw, f.heat.length / f.hw, 0, gl.RED, gl.UNSIGNED_BYTE, f.heat);
      }

      bind(out, w, h);
      gl.useProgram(post.p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, (s.passes ? b : sc)[1]);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, heatTex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sc[1]);
      gl.uniform1i(post.u.uScene, 0);
      gl.uniform1i(post.u.uBlur, 1);
      gl.uniform1i(post.u.uHeat, 2);
      gl.uniform2f(post.u.uResolution, f.w, f.h);
      gl.uniform4f(post.u.uPost, s.passes ? s.blurMix : 0, s.passes ? f.glow : 0, s.aberration, s.grain);
      gl.uniform2f(post.u.uGrain, s.grainSize * f.k, f.grain);
      gl.uniform4f(post.u.uMosaic, f.tile, s.pixel, s.lines, s.tileRelief);
      gl.uniform2fv(post.u.uHeatO, f.heatO);
      gl.uniform4f(post.u.uGrid, s.gridLines, s.gridGlow, s.gridReveal, s.gridRelief);
      gl.uniform4f(post.u.uGridLight, ...srgb(s.gridColor), s.gridFloor);
      gl.uniform4fv(post.u.uWarp, f.warp);
      gl.uniform3f(post.u.uPlace, f.ox, f.oy, s.mirror);
      gl.uniform4fv(post.u.uRect, rect);
      gl.uniform3fv(post.u.uPage, page);
      const stops = s.ground.slice(0, GROUND_STOPS);
      gl.uniform1i(post.u.uGrounds, stops.length);
      gl.uniform3f(post.u.uBend, s.bend, s.bendShape, s.bendCenter);
      gl.uniform1f(post.u.uBehind, s.groundBehind ? 1 : 0);
      gl.uniform3f(post.u.uRise, ...s.groundTiles);
      if (stops.length) gl.uniform4fv(post.u.uGround, stops.flatMap(([c, p]) => [...srgb(c), p]));
      const ml = s.meshLight;
      gl.uniform3f(post.u.uMeshOn, ml ? 1 : 0, ml?.grain ?? 0, ml ? s.meshLightBall : 1);
      if (ml) {
        gl.uniform3fv(post.u.uMeshCol, [ml.tint, ml.cold, ml.shade, ml.light, ml.warm].flatMap(srgb));
        gl.uniform4f(post.u.uMeshShape, ml.strength, ml.warmMix, ml.sharp, ml.reach);
        gl.uniform4f(post.u.uMeshPlace, ml.scale, ml.warp, f.meshPhase, f.meshEbb);
        gl.uniform4fv(post.u.uMeshPts, f.mesh);
        const [x, y, r, bx, by] = outline(f);
        gl.uniform4f(post.u.uBall, x, y, r, s.meshLightFuse);
        gl.uniform2f(post.u.uBallBox, bx, by);
        gl.uniform3f(post.u.uBallLens, ...s.meshLightLens);
        gl.uniform3f(post.u.uBallEdge, ...s.meshLightEdge);
        gl.uniform4fv(post.u.uCard, f.card.slice(0, 4));
        gl.uniform1f(post.u.uCardR, f.card[4]);
        gl.uniform1f(post.u.uMerge, f.merge);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Unit 1 holds a blur target: unbound so the next blur doesn't render into a bound texture.
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}

/**
 * The orb drawn into `canvas`, in a WebGL2 context of its own; null without WebGL2.
 * Stopped while the page is hidden, and through the losses of its context; `dead` when it is lost
 * for good (see watchContext).
 * Hosted, `canvas` is any element, which only gives the image its place and size: the orb has no
 * context, and the host given to it (see Orb.host) runs its frames and draws it in its own.
 */
export function createOrb(canvas: HTMLCanvasElement, hosted?: false, dead?: () => void): Orb | null;
export function createOrb(canvas: HTMLElement, hosted: true): Orb;
export function createOrb(canvas: HTMLElement, hosted = false, dead?: () => void): Orb | null {
  const gl = hosted ? null : (canvas as HTMLCanvasElement).getContext("webgl2", { antialias: false, depth: false });
  if (!hosted && !gl) return null;

  let s = vary({ ...crystal });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  // Made in the first frame, and again in the first after the context is restored.
  let painter: OrbPainter | null = null;
  // Hosted: the host's request for a frame, once it has taken the orb.
  let request: (() => void) | null = null;
  let raf = 0;
  let last = 0;
  let morph = 0;
  let tick = 0;
  let frames = 0;
  let cpu = 0;
  let onScreen = true;
  // Ball orientation and its angular velocity from a drag, which decays once released.
  let yaw = 0;
  let pitch = 0.3;
  let vy = 0;
  let vp = 0;
  let drag: [number, number, number] | null = null;
  // Pointer in client px, null once it has left the window; `seen` is where it was last frame.
  let ptr: [number, number] | null = null;
  // The mouse has left the window, and `ptr` is where it did (see `hold`).
  let away = false;
  let seen: [number, number] | null = null;
  // Springs of the pointer effects, values and velocities: turn (yaw, pitch, rad), shift (x, y),
  // window angle (deg) and hover (0..1).
  const fx = [0, 0, 0, 0, 0, 0];
  const fv = [0, 0, 0, 0, 0, 0];
  // Where the ball is sent (see Orb.aim), and how far it has got: its shift from the settings'
  // place (x, y, shares of the canvas) and its size as a ratio of theirs; values, then velocities.
  let aim: (() => number[] | null) | null = null;
  let aimEase: number | (() => number) = 1;
  const av = [0, 0, 1, 0, 0, 0];
  // How far its edge is drawn out past the ball's along x and y, as a share of the canvas's short
  // side, then the velocities (OrbFrame.box follows from it).
  const bv = [0, 0, 0, 0];
  // Dimple pattern, turned by the pointer's travel and left where that travel stopped.
  let cupYaw = 0;
  let cupPitch = 0;
  // Their speed, in rad/s, when they have inertia.
  let cupVy = 0;
  let cupVp = 0;
  // Heat of each mosaic tile, as OrbFrame's: hw × hh tiles from tile hx, hy.
  let heat = new Float32Array(1);
  let hh = 1;
  let hx = 0;
  let hy = 0;
  // Tile size change at the pointer: its centre in the image's device px, and how much of it is on (0..1).
  let warpAt = [0, 0];
  let warp = 0;
  // The mesh light drawn toward the ball (see MeshLight.follow): the shift of its centre, then each
  // colour's reach, in screen heights, as x, y and their velocities; null until it has a light.
  let lean: number[] | null = null;
  const reach = MESH_AT.map(() => [0, 0, 0, 0]);
  // Time of its drift, s, and the phase of its folds.
  let clock = 0;
  let phase = 0;
  // The ball's distance from the light's place last frame, in screen heights (-1 = none yet), how
  // fast it comes back towards it, smoothed, in screen heights per s, and the flow back it gives.
  let gap = -1;
  let coming = 0;
  // The page's scroll last frame (see OrbSettings.meshLightScroll), and how fast it goes back up, the same way.
  let scrolled = 0;
  let rising = 0;
  let ebb = 0;
  const f: OrbFrame = {
    s,
    w: 1,
    h: 1,
    lw: 1,
    lh: 1,
    k: 1,
    morph: 0,
    rot: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    size: 0,
    dimples: 0,
    dimpleSize: 0,
    cup: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    ox: 0,
    oy: 0,
    light: 0,
    glow: 0,
    grain: 0,
    warp: [0, 0, 1, 0],
    tile: 0,
    heatO: [0, 0],
    box: [0, 0],
    card: [0, 0, 0, 0, 0],
    merge: 0,
    mesh: new Array(24).fill(0),
    meshPhase: 0,
    meshEbb: 0,
    heat: new Uint8Array(1),
    hw: 1,
    heatId: 0,
    scene: 0,
    version: 0,
  };
  // Settings changed since the last frame, for the whole image and for the ball; then what each was
  // last drawn from, and the version on the canvas.
  let dirty = true;
  let sceneDirty = true;
  let sceneKey: number[] = [];
  let postKey: number[] = [];
  let painted = -1;
  const listeners = new Set<() => void>();

  /** The frame at `now`, painted unless hosted: whether its image changed, and whether the orb wants another. */
  const step = (now: number): [boolean, boolean] => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    const t0 = performance.now();
    const still = motion.matches ? 0 : 1;
    // Its motion of its own (flow, spin, drifts, grain) stands still while the visitor is away.
    const free = still && !idle() ? 1 : 0;
    morph += dt * s.flow * free;
    tick += free;
    if (!drag) {
      yaw += (s.spin * free + vy) * dt;
      pitch += vp * dt;
      const k = Math.exp(-dt * 2.5);
      vy *= k;
      vp *= k;
    }

    // The dimples drift on their own, at two paces so the pattern does not come back the same.
    cupYaw += (s.dimpleDrift || 0) * dt * free;
    cupPitch += (s.dimpleDrift || 0) * 0.37 * dt * free;

    // With inertia, they glide on at the speed the pointer left them, which dies out.
    if (s.dimpleInertia > 0 && still) {
      cupYaw += cupVy * dt;
      cupPitch += cupVp * dt;
      const k = Math.exp(-dt / s.dimpleInertia);
      cupVy = Math.abs(cupVy) < 1e-4 ? 0 : cupVy * k;
      cupVp = Math.abs(cupVp) < 1e-4 ? 0 : cupVp * k;
    } else cupVy = cupVp = 0;

    // Where the ball is sent, as a shift and a ratio from its settings, reached without overshoot.
    const to = aim?.();
    const sent = [0, 0, 1];
    const drawn = [0, 0];
    if (to) {
      const r = canvas.getBoundingClientRect();
      // How far the slab's edge is past the ball's, as a share of the canvas's short side: sprung
      // as a length on the screen, so that it goes straight from the ball's outline to the slab's.
      for (let i = 0; i < 2 && to.length > 4; i++)
        drawn[i] = Math.max((to[3 + i] - to[2]) / 2 / Math.min(r.width, r.height), 0);
      sent[0] = (s.mirror ? -1 : 1) * ((to[0] - r.left) / r.width - 0.5) - s.offsetX;
      sent[1] = 0.5 - (to[1] - r.top) / r.height - s.offsetY;
      sent[2] = to[2] / Math.min(r.width, r.height) / s.size;
    }
    const ao = 4 / Math.max(typeof aimEase === "function" ? aimEase() : aimEase, 0.05);
    for (let n = Math.ceil(dt * 240), h = dt / n; n > 0; n--)
      for (let i = 0; i < 3; i++) {
        av[i + 3] += (ao * ao * (sent[i] - av[i]) - 2 * ao * av[i + 3]) * h;
        av[i] += av[i + 3] * h;
        if (i < 2) {
          bv[i + 2] += (ao * ao * (drawn[i] - bv[i]) - 2 * ao * bv[i + 2]) * h;
          bv[i] += bv[i + 2] * h;
        }
      }
    if (!still) {
      av.splice(0, 6, ...sent, 0, 0, 0);
      bv.splice(0, 4, ...drawn, 0, 0);
    }
    // The ball's place and size before the pointer's effects.
    const spot = [s.offsetX + av[0], s.offsetY + av[1], s.size * av[2]];

    // Pointer effects: goals from where the pointer is around the ball, reached by the springs.
    const goal = [0, 0, 0, 0, 0, 0];
    let turn = 0;
    const hover = s.swell || s.shine || s.brush || s.dimpleMove;
    if (still && ptr && (s.follow || s.parallax || s.lightFollow || hover)) {
      const r = canvas.getBoundingClientRect();
      const m = s.mirror ? -1 : 1;
      const rad = Math.max((spot[2] * Math.min(r.width, r.height)) / 2, 1);
      // From the ball's centre to the pointer, in px, as in the unmirrored image with y up.
      const dx = m * (ptr[0] - r.left - r.width * (0.5 + m * spot[0]));
      const dy = r.top + r.height * (0.5 - spot[1]) - ptr[1];
      const d = Math.hypot(dx, dy) / rad;
      const look = s.follow / rad / Math.sqrt(1 + d * d);
      goal[0] = -dx * look;
      goal[1] = dy * look;
      goal[2] = (s.parallax * dx) / r.width;
      goal[3] = (s.parallax * dy) / r.height;
      // The ball shows the window upside down: it sits opposite the side the window lights it from.
      // Near the centre the pointer's side is unclear, so the turn fades in over the first radius.
      turn = wrap((Math.atan2(dy, dx) * 180) / Math.PI + 180 - s.light) * s.lightFollow * Math.min(d, 1);
      goal[5] = 1 - smoothstep(1, 1 + s.reach, d);
      if (seen && ptr != seen && dt && !drag) {
        const step = (ptr[0] - seen[0]) / rad;
        const rise = (seen[1] - ptr[1]) / rad;
        if (s.brush) {
          const grip = s.brush * goal[5];
          vy += ((-m * step) / dt - vy) * grip;
          vp += (rise / dt - vp) * grip;
        }
        // Screen axes: the image is mirrored afterwards, so x is flipped here to match it.
        const slide = (s.dimpleMove || 0) * (goal[5] + (1 - goal[5]) * (s.dimpleFree || 0));
        if (s.dimpleInertia > 0) {
          // The pointer sets their speed, smoothed over a few frames; they glide on it below.
          const a = 1 - Math.exp(-dt / 0.06);
          cupVy += ((-m * step * slide) / dt - cupVy) * a;
          cupVp += ((rise * slide) / dt - cupVp) * a;
        } else {
          cupYaw -= m * step * slide;
          cupPitch += rise * slide;
        }
      }
    }
    goal[4] = fx[4] + wrap(turn - fx[4]);
    const prev = seen;
    seen = ptr;
    const om = 4 / Math.max(s.ease, 0.05);
    const z = 1 - 0.9 * s.bounce;
    // Small steps keep the spring stable however stiff it is.
    for (let n = Math.ceil(dt * 240), h = dt / n; n > 0; n--)
      for (let i = 0; i < 6; i++) {
        fv[i] += (om * om * (goal[i] - fx[i]) - 2 * z * om * fv[i]) * h;
        fx[i] += fv[i] * h;
      }
    const size = spot[2] * (1 + s.swell * fx[5]);
    // The slab in the ball's radii, at the size the ball has now: its edge on the screen is where
    // the camera, 4 radii away, sees the ball at its end.
    const drawnOut = [0, 1].map((i) => {
      const t = (1 + (2 * Math.max(bv[i], 0)) / Math.max(size, 1e-3)) / 3.873;
      return Math.max(4 * t - Math.sqrt(1 + t * t), 0);
    });
    const dimples = Math.min(Math.max(s.dimples + s.hoverDimples, 0), 32);
    const dimpleSize = s.hoverDimpleSize > 0 ? s.hoverDimpleSize : s.dimpleSize;
    const [ccy, csy, ccp, csp] = [Math.cos(cupYaw), Math.sin(cupYaw), Math.cos(cupPitch), Math.sin(cupPitch)];
    // Yaw then pitch, view space: +yaw sends the front toward +x, +pitch toward +y.
    const yx = (x: number, y: number, z: number) => [ccy * x + csy * z, y, -csy * x + ccy * z];
    const [c0, c1, c2] = [yx(1, 0, 0), yx(0, ccp, -csp), yx(0, csp, ccp)];
    const cup = [c0[0], c0[1], c0[2], c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]];
    const ox = spot[0] + fx[2];
    const oy = spot[1] + fx[3];

    const k = Math.min(devicePixelRatio, s.dpr);
    const w = Math.max(1, Math.round(canvas.clientWidth * k));
    const h = Math.max(1, Math.round(canvas.clientHeight * k));
    if (canvas instanceof HTMLCanvasElement && !hosted && (canvas.width != w || canvas.height != h)) {
      canvas.width = w;
      canvas.height = h;
    }

    // The mosaic: square tiles from the image's bottom left corner, in its device px with y up,
    // mirrored with it.
    const tile = s.tiles > 0 ? h / s.tiles : 0;
    const box = canvas.getBoundingClientRect();
    const card =
      to && to.length > 9
        ? [(to[5] + to[7] / 2 - box.left) * k, h - (to[6] + to[8] / 2 - box.top) * k, (to[7] / 2) * k, (to[8] / 2) * k, to[9] * k]
        : [0, 0, 0, 0, 0];
    const merge = to && to.length > 10 ? to[10] : 0;

    // Mosaic heat: fades, then is stamped along the pointer's path since last frame.
    let speed = 0;
    if (tile && (s.gridLines || s.gridGlow || s.gridReveal || s.gridRelief || s.gridSize)) {
      // The tiles the canvas shows; the heat covers them with PAD to spare around them.
      const PAD = 8;
      const [x0, x1, y0, y1] = [0, Math.floor(w / tile), 0, Math.floor(h / tile)];
      const fits = x0 >= hx && y0 >= hy && x1 < hx + f.hw && y1 < hy + hh;
      if (!fits || f.hw * hh != heat.length || f.hw > x1 - x0 + 1 + 4 * PAD || hh > y1 - y0 + 1 + 4 * PAD) {
        const cols = x1 - x0 + 1 + 2 * PAD;
        const rows = y1 - y0 + 1 + 2 * PAD;
        const next = new Float32Array(cols * rows);
        if (f.hw * hh == heat.length)
          for (let ty = Math.max(hy, y0 - PAD); ty < Math.min(hy + hh, y0 - PAD + rows); ty++)
            for (let tx = Math.max(hx, x0 - PAD); tx < Math.min(hx + f.hw, x0 - PAD + cols); tx++)
              next[(ty - y0 + PAD) * cols + tx - x0 + PAD] = heat[(ty - hy) * f.hw + tx - hx];
        heat = next;
        f.heat = new Uint8Array(cols * rows);
        f.hw = cols;
        [hh, hx, hy] = [rows, x0 - PAD, y0 - PAD];
        f.heatId++;
      }
      const cols = f.hw;
      const fade = s.gridTrail > 0 ? Math.exp(-dt / s.gridTrail) : 0;
      for (let i = 0; i < heat.length; i++) heat[i] *= fade;
      if (still && ptr && !away) {
        // Client px to the image's device px: mirrored like the image, y up.
        const at = (p: [number, number]) => {
          const x = (p[0] - box.left) * k;
          return [s.mirror ? w - x : x, h - (p[1] - box.top) * k];
        };
        const [bx, by] = at(ptr);
        const [ax, ay] = at(prev ?? ptr);
        warpAt = [bx, by];
        speed = s.gridSpeed > 0 ? Math.min(Math.hypot(bx - ax, by - ay) / (dt || 1) / (s.gridSpeed * h), 1) : 1;
        const rad = Math.max(s.gridSpot * h, tile * 0.5);
        const n = Math.min(Math.ceil(Math.hypot(bx - ax, by - ay) / (rad * 0.5)), 64) || 1;
        for (let j = 1; j <= n; j++) {
          const x = ax + ((bx - ax) * j) / n;
          const y = ay + ((by - ay) * j) / n;
          const tx0 = Math.max(Math.floor((x - rad) / tile) - hx, 0);
          const tx1 = Math.min(Math.floor((x + rad) / tile) - hx, cols - 1);
          const ty0 = Math.max(Math.floor((y - rad) / tile) - hy, 0);
          const ty1 = Math.min(Math.floor((y + rad) / tile) - hy, hh - 1);
          for (let ty = ty0; ty <= ty1; ty++)
            for (let tx = tx0; tx <= tx1; tx++) {
              const [qx, qy] = [(tx + hx + 0.5) * tile - x, (ty + hy + 0.5) * tile - y];
              const v = 1 - smoothstep(0, rad, Math.hypot(qx, qy));
              const i = ty * cols + tx;
              if (v > heat[i]) heat[i] = v;
            }
        }
      }
      let hot = false;
      for (let i = 0; i < heat.length; i++) {
        const v = (heat[i] * 255) | 0;
        if (v != f.heat[i]) {
          f.heat[i] = v;
          hot = true;
        }
      }
      if (hot) f.heatId++;
    }
    // Quick to rise with the speed, then fades like the trail; frames without a pointer event read 0.
    if (speed > warp) warp += (speed - warp) * (1 - Math.exp(-dt / 0.08));
    else warp = speed + (warp - speed) * Math.exp(-dt / Math.max(s.gridTrail, 0.2));
    // Bigger: tiles at the pointer 1 + a times as big, a up to 2.1, past 2.2 their neighbours would vanish.
    // Finer: a is minus the octaves, the tiles split over the whole spot.
    const grow = s.gridSize > 0;
    const push = grow ? Math.min(2 ** (s.gridSize * warp) - 1, 2.1) : s.gridSize * warp;
    const lw = Math.max(1, Math.round(canvas.clientWidth * s.res));
    const lh = Math.max(1, Math.round(canvas.clientHeight * s.res));
    const [ay, ap] = [yaw + fx[0], pitch + fx[1]];
    const [cy, sy, cp, sp] = [Math.cos(ay), Math.sin(ay), Math.cos(ap), Math.sin(ap)];
    const light = ((s.light + fx[4]) * Math.PI) / 180;
    const glow = s.glow + s.shine * fx[5];

    // The mesh light reaching out to the ball: each colour drawn out from its place toward the
    // ball's centre, its centre coming some of the way too, each at its own pace; in screen heights.
    const ml = s.meshLight;
    let mesh = f.mesh;
    if (ml) {
      const a = w / h;
      const bx = w * (0.5 + ox);
      const ball = [(s.mirror ? w - bx : bx) / h, 0.5 + oy];
      const home = [ml.x * a, ml.y];
      const lag = Math.max(ml.lag, 0.05);
      clock += dt * free;
      phase += dt * free * ml.drift * 0.15;
      // Critically damped, reached in about `tau` s; at once the first time and with reduced motion.
      const snap = !lean || !still;
      const spring = (v: number[], goal: number[], tau: number) => {
        if (snap) {
          v.splice(0, 4, goal[0], goal[1], 0, 0);
          return;
        }
        const om = 4 / tau;
        for (let n = Math.ceil(dt * 240), st = dt / n; n > 0; n--)
          for (let i = 0; i < 2; i++) {
            v[i + 2] += (om * om * (goal[i] - v[i]) - 2 * om * v[i + 2]) * st;
            v[i] += v[i + 2] * st;
          }
      };
      const body = (lean ??= [0, 0, 0, 0]);
      // The body of the light is slower than what it reaches out with.
      spring(body, [(ball[0] - home[0]) * ml.lean, (ball[1] - home[1]) * ml.lean], lag * 1.6);
      // The ball coming back towards the light's place, or the page going back up, turns the flow
      // the other way: at once as they do, slowly back out once they no longer do. The ball's slow
      // turn around a card hardly counts, and a jump (a resize, a jump in the page) not at all.
      const dist = Math.hypot(ball[0] - home[0], ball[1] - home[1]);
      const page = s.meshLightScroll;
      if (snap) [gap, coming, scrolled, rising, ebb] = [dist, 0, page, 0, 0];
      else if (dt) {
        const k = 1 - Math.exp(-dt / 0.15);
        const v = Math.abs(gap - dist) < 0.25 ? (gap - dist) / dt : 0;
        const u = Math.abs(scrolled - page) < 0.5 ? (scrolled - page) / dt : 0;
        coming += (v - coming) * k;
        rising += (u - rising) * k;
        [gap, scrolled] = [dist, page];
        const goal = ml.back * Math.max(smoothstep(0.08, 0.4, coming), smoothstep(0.1, 0.6, rising));
        ebb += (goal - ebb) * (1 - Math.exp(-dt / (goal > ebb ? 0.3 : lag)));
      }
      const sc = ml.scale;
      const go = ml.drift * 0.05 * sc;
      mesh = MESH_AT.flatMap(([x, y], i) => {
        const at = [
          home[0] + body[0] + x * sc + go * Math.sin(clock * 0.21 + i + 1),
          home[1] + body[1] + y * sc + go * Math.cos(clock * 0.17 + (i + 1) * 1.7),
        ];
        // Flowing back, all the way to the ball.
        const k = ml.follow && MESH_REACH[i] * (ml.follow + ebb * (1 - ml.follow));
        spring(reach[i], [(ball[0] - at[0]) * k, (ball[1] - at[1]) * k], lag * MESH_LAG[i]);
        return [at[0], at[1], at[0] + reach[i][0], at[1] + reach[i][1]];
      });
    } else lean = null;

    const sk = [lw, lh, morph, ay, ap, size, dimples, dimpleSize, ...drawnOut, cupYaw, cupPitch, s.dimpleBack || 0, s.dimpleGather ?? 0.2, s.dimpleVary ?? 0.225, ox, oy, light];
    const pk = [w, h, glow, push, push && warpAt[0], push && warpAt[1], f.heatId, tile, ...card, merge, ...mesh, phase, ebb];
    if (sceneDirty || moved(sk, sceneKey)) {
      sceneKey = sk;
      f.scene++;
      dirty = true;
    }
    if (dirty || moved(pk, postKey)) {
      postKey = pk;
      f.version++;
    }
    dirty = sceneDirty = false;
    Object.assign(f, {
      s,
      w,
      h,
      lw,
      lh,
      k,
      morph,
      rot: [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy],
      size,
      box: drawnOut,
      card,
      merge,
      mesh,
      meshPhase: phase,
      meshEbb: ebb,
      dimples,
      dimpleSize,
      cup,
      ox,
      oy,
      light,
      glow,
      grain: still ? tick : 0,
      warp: [warpAt[0], warpAt[1], Math.max(s.gridSpot * h * (grow ? 0.5 : 1), 1), push],
      tile,
      heatO: [hx, hy],
    });

    // Under a white ground the image stays white: drawn once, then the loop waits for new settings.
    const white = covered(s, w / h);
    const changed = f.version != painted;
    // The grain is new every frame, but the image stays the same.
    const grain = !!(free && f.grain && s.grain && !white);
    const fresh = changed || grain;
    if (fresh) {
      if (gl) guard(gl, () => (painter ??= orbPainter(gl)).paint(f, null, w, h));
      frames++;
      painted = f.version;
    }
    if (changed) for (const cb of listeners) cb();
    cpu += performance.now() - t0;
    // Another frame while it still moves, settling or of its own, and after the first one since it
    // stopped, which has no time to move on. Once the visitor is away (see idle) it stops where it
    // is: what they set moving has all but settled, the slowest of it (the light's lag) by far less
    // than a pixel. Stopped, it starts again from where it was, on the pointer, the scroll, a
    // resize, new settings or aim, and the visitor's return.
    const more = !white && onScreen && (!dt || (!idle() && changed) || grain);
    if (!more) last = 0;
    return [fresh, more];
  };

  const frame = (now: number) => {
    raf = 0;
    if (step(now)[1]) start();
  };

  // Hosted, the host runs the frames: asked for one, it calls step().
  const start = () => {
    if (!onScreen) return;
    if (hosted) request?.();
    else if (!raf && !gl!.isContextLost() && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  // Drag to turn the ball; the release speed carries on and fades.
  const down = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, e.timeStamp];
    vy = vp = 0;
    start();
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    start();
    const dt = Math.max((e.timeStamp - drag[2]) / 1000, 1e-3);
    const dx = (e.clientX - drag[0]) * 0.006;
    const dy = (e.clientY - drag[1]) * 0.006;
    yaw += dx;
    pitch += dy;
    vy = vy * 0.6 + (dx / dt) * 0.4;
    vp = vp * 0.6 + (dy / dt) * 0.4;
    drag = [e.clientX, e.clientY, e.timeStamp];
  };
  const up = () => {
    drag = null;
    start();
  };
  const point = (e: PointerEvent) => {
    // Back in the window, maybe far from where it left: that jump is not travel.
    if (away) seen = null;
    away = false;
    ptr = [e.clientX, e.clientY];
    start();
  };
  // A lifted finger, or a mouse out of the window unless held, lets the effects settle back.
  const lift = (e: PointerEvent) => {
    if (e.pointerType != "mouse") ptr = null;
    start();
  };
  const out = (e: MouseEvent) => {
    if (e.relatedTarget) return;
    if (s.hold) away = true;
    else ptr = null;
    start();
  };
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) start();
    else stop();
  });
  // Its size, and where it is sent (see aim), which may follow the page.
  const ro = new ResizeObserver(() => start());
  const unwake = onWake(start);

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  // Hosted, the host keeps its context.
  const unwatch = gl
    ? watchContext(gl, {
        lost: stop,
        restored() {
          painter = null;
          painted = -1;
          start();
        },
        hidden: stop,
        shown: start,
        dead,
      })
    : () => {};
  addEventListener("pointermove", point, { passive: true });
  addEventListener("pointerdown", point, { passive: true });
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  document.addEventListener("mouseout", out);
  addEventListener("scroll", start, { passive: true });
  io.observe(canvas);
  ro.observe(canvas);
  start();

  return {
    canvas,
    hosted,
    host: (next) => {
      request = next;
      if (next) {
        // Its frames start over in the host's.
        last = 0;
        painted = -1;
        start();
      }
    },
    step,
    set: (given) => {
      const next = vary(given);
      if (next.pitch != null && next.pitch != s.pitch) {
        pitch = next.pitch;
        vp = 0;
      }
      if (SCENE.some((key) => key in next && next[key] !== s[key])) sceneDirty = true;
      dirty = true;
      s = { ...s, ...next };
      start();
    },
    frame: () => f,
    aim: (to, ease = 1) => {
      aim = to;
      aimEase = ease;
      start();
    },
    listen: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    stats: () => {
      const r: [number, number] = [frames, cpu];
      frames = cpu = 0;
      return r;
    },
    destroy: () => {
      stop();
      io.disconnect();
      ro.disconnect();
      unwake();
      removeEventListener("scroll", start);
      listeners.clear();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      unwatch();
      removeEventListener("pointermove", point);
      removeEventListener("pointerdown", point);
      removeEventListener("pointerup", lift);
      removeEventListener("pointercancel", lift);
      document.removeEventListener("mouseout", out);
      request = null;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export type GlassSettings = {
  /** Device pixel ratio cap. */
  dpr: number;
  /** Blur tap spread, in 1/4-resolution texels. */
  blur: number;
  /** Horizontal + vertical blur passes. */
  passes: number;
  tint: string;
  opacity: number;
  rim: number;
  /** Drag of the glass by the pointer's motion; 0 = off. */
  liquid: number;
  /** Response to pointer speed: 1 = linear, above 1 slow moves barely register and fast ones hit harder. */
  curve: number;
  /** Kick from the pointer's acceleration: stopping short lets the glass run on, starting drags it back. */
  inertia: number;
  /** Kick when the pointer enters a panel, scaled by its speed. */
  impact: number;
  /** Soft limit of the drag, in CSS px. */
  limit: number;
  /** Spring frequency, in Hz. */
  spring: number;
  /** Damping ratio: low wobbles, 1 settles without overshoot. */
  damping: number;
  /** How much the glass itself (outline, bevel, surface) follows the drag; 0 = only the scene. */
  matter: number;
  /** Bevel width of the glass edge, in CSS px; 0 = flat. */
  thick: number;
  /**
   * A panel an orb has become one with, as much as its --orb-merge (0 to 1) says: its bevel width
   * (CSS px), an outer halo twice as wide in the orb's colour at `mergedEdge` opacity,
   * an even rim and its tint's opacity.
   */
  mergedThick: number;
  mergedColor: string;
  mergedEdge: number;
  mergedRim: number;
  mergedOpacity: number;
};

export type Renderer = {
  set(s: Partial<GlassSettings>): void;
  /** Frames rendered and total CPU ms since the last call. */
  stats(): [number, number];
  /**
   * The orb under the glass: redrawn here from its state whenever it changes,
   * where its canvas sits on the page, over the root's background colour, and blurred under the panels.
   * A hosted orb (see Orb.hosted) is drawn here whole, sharp on the canvas and blurred under the
   * panels, its frames run in this one's: then the page has a single WebGL context.
   */
  backdrop(orb: Orb | null): void;
  /** A new frame, for the layers (see Layer). */
  request(): void;
  destroy(): void;
};

/**
 * Drawn on the canvas, over the glass, in each of its frames: given its context with the canvas
 * bound, the time (ms, as rAF gives it), the canvas's size in px, its px per client px along x
 * and y and the client px it reaches above the screen, and the context's generation, which changes when it is lost and restored: what was made
 * in it is to be made again. It may leave blending and the scissor test on.
 * Whether it wants another frame: not for its motion of its own while the visitor is away (see
 * idle), drawn still meanwhile; the renderer goes on when they come back. The canvas is over the screen whenever it draws: a client point
 * (x, y) is at (x × kx, h − (y + over) × ky) from its bottom left.
 */
export type Layer = (
  gl: WebGL2RenderingContext,
  now: number,
  view: [w: number, h: number, kx: number, ky: number, over: number],
  generation: number,
) => boolean;

type GlassProgram = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
/** Transformed bounds, CSS matrix, [size, origin], layout x, layout y, radius, opacity, liquid, orb merge. */
type Quad = [DOMRect, Float32Array, number[], number, number, number, number, number[], number];
/** Per panel: centre x, y, drag x, y, drag velocity x, y, last pointer x, y (panel space). */
type Liquid = number[];

/** Pointer speed (CSS px/s) at which the response curve has a gain of 1. */
const SPEED = 600;

const GLASS_UNIFORMS =
  "uResolution uDir uM uBox uPos uView uTint uGlass uLiquid uThick uMatter uMerge uMerged uOrb uHalo uHighlight".split(
    " ",
  );

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export const defaults: GlassSettings = {
  dpr: 1.5,
  blur: 0.5,
  passes: 6,
  tint: DS.bgLight,
  opacity: 0.41,
  rim: 0.45,
  liquid: 0.8,
  curve: 1.6,
  inertia: 0.6,
  impact: 0.8,
  limit: 10,
  spring: 2,
  damping: 0.35,
  matter: 1,
  thick: 36,
  mergedThick: 36,
  mergedColor: DS.bgLight,
  mergedEdge: 0,
  mergedRim: 0.45,
  mergedOpacity: 0.41,
};

// Of every context, so that a layer drawn in a new renderer's knows to make its things again (see Layer).
let generations = 0;

/**
 * The glass of the panels under `root` (see GlassPanel), drawn in `canvas`, then `layers` over it.
 * The canvas is shown once it shows the orb or a layer, and the root marked `glass-on` once it shows
 * the orb: until then, and while its context is lost, the page shows its CSS fallbacks. Stopped while
 * the page is hidden; `dead` when the context is lost for good (see watchContext).
 */
export function createRenderer(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  layers: ReadonlySet<Layer> = new Set(),
  dead?: () => void,
): Renderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const s = vary({ ...defaults });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  // Made in the first frame, and again in the first after the context is restored.
  let down: GlassProgram, blur: GlassProgram, panel: GlassProgram;
  let stale = true;
  // Whether the canvas shows the orb, as drawn last; and whether it shows anything, layers included.
  let drawn = false;
  let shown = false;
  let live: Orb | null = null;
  let unlisten = () => {};
  // The live orb drawn in this context, built on first use.
  let orbCopy: OrbPainter | null = null;
  // A hosted orb: its painter, built on first use, and its image at its own resolution, painted
  // again only when it changes, from which the canvas and the blur are drawn. With the canvas's
  // margins, that image is `orbT` with its first and last rows drawn out over them, the orb itself
  // painted in `orbIn`.
  let orbPaint: OrbPainter | null = null;
  let orbT: Target | null = null;
  let orbIn: Target | null = null;
  let orbSize = [0, 0];
  let orbDirty = true;
  // Whether the orb wants frames, as its last step said.
  let orbMore = false;
  // The version of its image the blur under the glass was made from (see OrbFrame.version).
  let blurred = -1;
  // Of the context, for the layers (see Layer).
  let generation = 0;
  let layered = false;
  // The root's background colour, around the live backdrop.
  let pageColor: [number, number, number] = [0, 0, 0];
  // Two 1/4-resolution targets for the blur ping-pong.
  let targets: Target[] = [];
  let tw = 0;
  let th = 0;
  let panels: [HTMLElement, number][] = [];
  let raf = 0;
  let last = 0;
  let lost = false;
  let onScreen = true;
  let frames = 0;
  let cpu = 0;
  let changed = false;
  let lastSig = "";
  // Device-pixel size of the canvas box and its real DPR, from the ResizeObserver.
  let box = [0, 0, 1];
  // Client px the canvas reaches above the screen, and as many below (see glass.css).
  let over = 0;
  const liquids = new Map<Element, Liquid>();
  let hovered: Element | null = null;
  // Pointer: last x, y, time (ms), smoothed velocity x, y (CSS px/s).
  const ptr = [0, 0, 0, 0, 0];

  const program = (fs: string, vs = VERT): GlassProgram => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost())
        console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    const u: GlassProgram["u"] = {};
    for (const n of GLASS_UNIFORMS) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  };

  const init = () => {
    down = program(DOWN);
    blur = program(GLASS_BLUR);
    panel = program(PANEL, PANEL_VERT);
    orbCopy = orbPaint = orbT = orbIn = null;
    orbDirty = true;
    blurred = -1;
    generation = ++generations;
    targets = [];
    tw = th = 0;
  };

  // Hidden while it shows nothing; the root marked only once it shows the orb, whose glass the panels
  // then take: until then, the page shows their fallbacks (see glass.css).
  const mark = () => {
    const on = drawn && !lost;
    root.classList.toggle("glass-on", on);
    canvas.style.visibility = shown && !lost ? "" : "hidden";
    trace?.event(on ? "glass-on" : "glass-off");
  };

  const scan = () => {
    const [r = 0, g = 0, b = 0] = getComputedStyle(root).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
    pageColor = [r / 255, g / 255, b / 255];
    panels = [...root.querySelectorAll<HTMLElement>("[data-glass]")].map((el) => [
      el,
      parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
    ]);
    po.disconnect();
    for (const [el] of panels) po.observe(el);
    request();
  };

  const reduced = () => motion.matches;
  // The context may be lost before its event comes.
  const active = () => !lost && !gl.isContextLost() && onScreen && !document.hidden;
  // A hosted orb drawn here: it fills the canvas, as its layer fills the screen.
  const hosting = () => !!live?.hosted;
  // Keeps the canvas over the viewport, wherever the root is (scrolled, or held by position: sticky).
  // It scrolls with the page between two frames, so that the glass stays on its panels until it is
  // drawn again for where they are. Drawing a hosted orb, which is held on the screen, the canvas
  // is fixed there instead, while no glass is to be seen.
  let followed = 0;
  const follow = (fixed = false) => {
    followed = fixed ? 0 : -root.getBoundingClientRect().top;
    canvas.style.position = fixed ? "fixed" : "";
    canvas.style.transform = fixed ? "" : `translateY(${followed}px)`;
  };

  // A frame to draw. A hosted orb only schedules one, to move on: it is drawn if its image changed.
  let wanted = false;
  const schedule = () => {
    if (!raf && active()) raf = requestAnimationFrame(frame);
  };
  const request = () => {
    wanted = true;
    schedule();
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const resize = () => {
    const k = Math.min(1, s.dpr / box[2]);
    const w = Math.max(1, Math.round(box[0] * k));
    const h = Math.max(1, Math.round(box[1] * k));
    if (canvas.width != w || canvas.height != h) {
      canvas.width = w;
      canvas.height = h;
      // Resizing clears the canvas: redraw now rather than show a blank frame.
      if (active()) draw();
    }
  };

  const bind = (t: Target | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t && t[0]);
    gl.viewport(0, 0, w, h);
  };

  const pass = (pr: GlassProgram, src: Target, dst: Target, w: number, h: number, dx = 0, dy = 0) => {
    bind(dst, w, h);
    gl.useProgram(pr.p);
    gl.bindTexture(gl.TEXTURE_2D, src[1]);
    gl.uniform2f(pr.u.uResolution, w, h);
    gl.uniform2f(pr.u.uDir, dx, dy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** Computed style, CSS matrix, layout x, y (viewport, before transforms), transform origin. */
  const place = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    // From the root's box rather than the document's, so a sticky root is followed.
    const rb = root.getBoundingClientRect();
    let x = rb.left + root.clientLeft;
    let y = rb.top + root.clientTop;
    for (let e: HTMLElement | null = el; e && e != root; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    const [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat);
    return [cs, new DOMMatrix(cs.transform == "none" ? undefined : cs.transform), x, y, ox, oy] as const;
  };

  const draw = (now = performance.now()) => guard(gl, () => render(now));

  const render = (now: number) => {
    const t0 = performance.now();
    if (stale) {
      init();
      stale = false;
    }
    trace?.begin(gl);
    // For the trace: the hosted orb painted again in this frame.
    let painted = false;
    const hosted = hosting();
    const w = canvas.width;
    const h = canvas.height;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const kx = w / cw;
    const ky = h / ch;

    const quads: Quad[] = [];
    let sig = "";
    for (const [el, r] of panels) {
      const b = el.getBoundingClientRect();
      if (b.bottom < -over || b.top > ch - over || b.right < 0 || b.left > cw) continue;
      const [cs, m, x, y, ox, oy] = place(el);
      const merge = parseFloat(cs.getPropertyValue("--orb-merge")) || 0;
      sig += cs.transform + cs.opacity + merge;
      const l = liquids.get(el) ?? [0, 0, 0, 0];
      // Soft limit: tanh keeps small drags linear and eases big ones towards the limit.
      const d = Math.hypot(l[2], l[3]);
      const k = d > 1e-3 ? (s.limit * Math.tanh(d / s.limit)) / d : 1;
      quads.push([
        b,
        m.toFloat32Array(),
        [el.offsetWidth, el.offsetHeight, ox, oy],
        x,
        y,
        r,
        +cs.opacity,
        [l[0], l[1], l[2] * k, l[3] * k],
        merge,
      ]);
    }
    // A transform still changing (transition, animation) needs another frame.
    changed = sig != lastSig;
    lastSig = sig;
    // The orb's canvas is a fixed layer under this one, moved by the compositor so it never lags
    // the scroll; this one only draws the glass, blurred from its own copy of the orb. Hosted, the
    // orb is drawn here too. No glass until there is an orb.
    if (!live) quads.length = 0;
    follow(hosted && !quads.length);

    const qw = Math.ceil(w / 4);
    const qh = Math.ceil(h / 4);
    if (quads.length && (tw != w || th != h)) {
      for (const t of targets) {
        gl.deleteFramebuffer(t[0]);
        gl.deleteTexture(t[1]);
      }
      targets = [fbo(gl, qw, qh), fbo(gl, qw, qh)];
      tw = w;
      th = h;
      blurred = -1;
    }
    const [a, b] = targets;

    // Clear, so that the orb's own canvas, or the page, shows where there is no glass. Transparent:
    // a layer may have set another colour.
    if (!hosted) {
      bind(null, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    // Blurred again for a hosted orb only when its image changed other than by its grain, which
    // the blur would smooth away: its grain is new every frame.
    let blurAgain = true;
    if (hosted) {
      // Painted again only when it has changed, at its own resolution; sharp over the whole
      // canvas, and the source of the blur under the glass.
      const f = live!.frame();
      // The canvas's margin at the orb's resolution, and its image's height with both.
      const my = Math.round((over * f.h) / (ch - 2 * over));
      const fh = f.h + 2 * my;
      if (!orbT || orbSize[0] != f.w || orbSize[1] != fh) {
        for (const t of new Set([orbT, orbIn]))
          if (t) {
            gl.deleteFramebuffer(t[0]);
            gl.deleteTexture(t[1]);
          }
        orbT = fbo(gl, f.w, fh);
        orbIn = my ? fbo(gl, f.w, f.h) : orbT;
        orbSize = [f.w, fh];
        orbDirty = true;
        blurred = -1;
      }
      if (orbDirty) {
        orbPaint ??= orbPainter(gl);
        orbPaint.paint(f, orbIn![0], f.w, f.h);
        if (my) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, orbIn![0]);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, orbT[0]);
          gl.blitFramebuffer(0, 0, f.w, f.h, 0, my, f.w, my + f.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.blitFramebuffer(0, 0, f.w, 1, 0, 0, f.w, my, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.blitFramebuffer(0, f.h - 1, f.w, f.h, 0, my + f.h, f.w, fh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        }
        orbDirty = false;
        painted = true;
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, orbT[0]);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, f.w, fh, 0, 0, w, h, gl.COLOR_BUFFER_BIT, f.w == w && fh == h ? gl.NEAREST : gl.LINEAR);
      blurAgain = quads.length > 0 && f.version != blurred;
      if (blurAgain) {
        pass(down, orbT, a, qw, qh);
        blurred = f.version;
      }
    } else if (live && quads.length) {
      // Straight at the blur's resolution, from the orb's state: reading its canvas from this
      // context would go through the CPU on WebKit, every frame.
      const r = live.canvas.getBoundingClientRect();
      const qx = qw / cw;
      const qy = qh / ch;
      orbCopy ??= orbPainter(gl, true);
      orbCopy.paint(live.frame(), a[0], qw, qh, [r.left * qx, (ch - over - r.bottom) * qy, r.width * qx, r.height * qy], pageColor);
    }

    if (quads.length) {
      for (let i = 0; blurAgain && i < s.passes; i++) {
        pass(blur, a, b, qw, qh, s.blur, 0);
        pass(blur, b, a, qw, qh, 0, s.blur);
      }

      // Each panel over the canvas.
      bind(null, w, h);
      gl.useProgram(panel.p);
      gl.bindTexture(gl.TEXTURE_2D, a[1]);
      gl.uniform2f(panel.u.uResolution, w, h);
      gl.uniform2f(panel.u.uView, cw, ch);
      gl.uniform1f(panel.u.uThick, s.thick);
      gl.uniform1f(panel.u.uMatter, s.matter);
      gl.uniform4f(panel.u.uTint, ...rgb(s.tint), s.opacity);
      gl.uniform4f(panel.u.uMerged, s.mergedThick, s.mergedRim, s.mergedOpacity, s.mergedEdge);
      gl.uniform3f(panel.u.uOrb, ...rgb(s.mergedColor));
      gl.uniform3f(panel.u.uHighlight, ...rgb(DS.bgLight));
      gl.enable(gl.BLEND);
      // Premultiplied output, so antialiased edges composite cleanly over the orb.
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const [bb, m, size, x, y, r, a, l, merge] of quads) {
        // The expanded quad bounds the halo; the DOM box would clip it after projection.
        const halo = merge && s.mergedEdge ? 2 * s.mergedThick : 0;
        if (halo) gl.disable(gl.SCISSOR_TEST);
        else {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(
            Math.floor(bb.left * kx) - 1,
            Math.floor((ch - over - bb.bottom) * ky) - 1,
            Math.ceil(bb.width * kx) + 2,
            Math.ceil(bb.height * ky) + 2,
          );
        }
        gl.uniform1f(panel.u.uHalo, halo);
        gl.uniformMatrix4fv(panel.u.uM, false, m);
        gl.uniform4fv(panel.u.uBox, size);
        gl.uniform2f(panel.u.uPos, x, y + over);
        gl.uniform3f(panel.u.uGlass, r, s.rim, a);
        gl.uniform4fv(panel.u.uLiquid, l);
        gl.uniform1f(panel.u.uMerge, merge);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
    }

    // Over the hosted orb, opaque: a layer may screen itself over it. Without an orb, over the page.
    layered = false;
    if (layers.size) {
      const view: [number, number, number, number, number] = [w, h, kx, ky, over];
      for (const l of layers) {
        bind(null, w, h);
        if (l(gl, now, view, generation)) layered = true;
        gl.disable(gl.BLEND);
        gl.disable(gl.SCISSOR_TEST);
      }
    }

    if (drawn != !!live || shown != (!!live || layers.size > 0)) {
      drawn = !!live;
      shown = drawn || layers.size > 0;
      mark();
    }
    frames++;
    cpu += performance.now() - t0;
    trace?.frame(gl, now, t0, quads, {
      w,
      h,
      layers: layers.size,
      painted,
      blurred: blurAgain && quads.length > 0,
      follow: followed,
      light: hosted ? live!.frame().s.meshLightScroll : null,
    });
  };

  function frame(now: number) {
    raf = 0;
    if (!active()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    // Drag: damped spring; the centre trails the pointer.
    let liquid = false;
    const h = Math.min(dt, 1 / 30);
    const w = 2 * Math.PI * s.spring;
    const c = 1 - Math.exp(-h * 12);
    for (const [el, l] of liquids) {
      for (const i of [0, 1]) {
        l[i] += (l[i + 6] - l[i]) * c;
        l[i + 4] -= (w * w * l[i + 2] + 2 * s.damping * w * l[i + 4]) * h;
        l[i + 2] += l[i + 4] * h;
      }
      if (Math.hypot(l[2], l[3], l[4] / 10, l[5] / 10, l[6] - l[0], l[7] - l[1]) > 0.02) liquid = true;
      else if (el != hovered) liquids.delete(el);
      else l[2] = l[3] = l[4] = l[5] = 0;
    }
    orbMore = false;
    if (hosting()) {
      const [fresh, more] = live!.step(now);
      if (fresh) orbDirty = wanted = true;
      orbMore = more;
    }
    // Not drawn, the canvas keeps the last frame.
    if (wanted || liquid) {
      wanted = false;
      draw(now);
    }
    if (changed || liquid || layered) request();
    else if (orbMore) schedule();
    else last = 0;
  }

  // The canvas only moves in draw(), with the content drawn for that scroll position: moved
  // here, it would show the previous frame's glass shifted off its panels until the redraw.
  // Until then it scrolls with the page, so the glass stays on its panels.
  const onScroll = request;
  // Each pointer move over a panel kicks the drag: by the distance moved, shaped by the
  // pointer's speed (curve), plus its change of velocity (inertia) and, on entry, its speed (impact).
  const onMove = (e: PointerEvent) => {
    const dt = Math.min(Math.max((e.timeStamp - ptr[2]) / 1000, 1 / 240), 0.1);
    const vx = ptr[3];
    const vy = ptr[4];
    ptr[3] += ((e.clientX - ptr[0]) / dt - vx) * 0.5;
    ptr[4] += ((e.clientY - ptr[1]) / dt - vy) * 0.5;
    ptr[0] = e.clientX;
    ptr[1] = e.clientY;
    ptr[2] = e.timeStamp;

    const p = (e.target as Element).closest<HTMLElement>("[data-glass]");
    const entered = p != hovered;
    hovered = p;
    if (!p || !s.liquid || reduced()) return;
    // Pointer in the panel's own space: invert the CSS transform on the z = 0 plane.
    const [, m, px, py, ox, oy] = place(p);
    m.m13 = m.m23 = m.m43 = m.m31 = m.m32 = m.m34 = 0;
    m.m33 = 1;
    const q = m.inverse().transformPoint(new DOMPoint(e.clientX - px - ox, e.clientY - py - oy));
    const x = q.x / q.w + ox;
    const y = q.y / q.w + oy;
    const g = s.liquid * (Math.max(Math.hypot(ptr[3], ptr[4]), 1) / SPEED) ** (s.curve - 1);
    let l = liquids.get(p);
    if (!l) liquids.set(p, (l = [x, y, 0, 0, 0, 0, x, y]));
    if (entered) {
      l[0] = x;
      l[1] = y;
      l[4] += ptr[3] * g * s.impact * 0.02;
      l[5] += ptr[4] * g * s.impact * 0.02;
    } else {
      l[4] += (x - l[6]) * g - (ptr[3] - vx) * s.liquid * s.inertia * 0.01;
      l[5] += (y - l[7]) * g - (ptr[4] - vy) * s.liquid * s.inertia * 0.01;
    }
    l[6] = x;
    l[7] = y;
    request();
  };
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) hovered = null;
  };
  const ro = new ResizeObserver(([e]) => {
    const dp = e.devicePixelContentBoxSize?.[0];
    const css = e.contentBoxSize[0];
    box = dp
      ? [dp.inlineSize, dp.blockSize, dp.inlineSize / css.inlineSize || 1]
      : [css.inlineSize * devicePixelRatio, css.blockSize * devicePixelRatio, devicePixelRatio];
    over = -parseFloat(getComputedStyle(canvas).top) || 0;
    scan();
    resize();
  });
  try {
    ro.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    ro.observe(canvas);
  }
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) request();
    else stop();
  });
  io.observe(canvas);
  // Panels: added or removed under the root, or resized.
  const po = new ResizeObserver(request);
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });
  // Tuning variables or mode classes changed on the root: the panels' transforms may have too.
  const ao = new MutationObserver(request);
  ao.observe(root, { attributeFilter: ["style", "class"] });

  addEventListener("scroll", onScroll, { passive: true });
  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerout", onOut);
  // A CSS transition or animation starting on a panel: render until its transform settles.
  root.addEventListener("transitionrun", request);
  root.addEventListener("animationstart", request);
  motion.addEventListener("change", request);
  const unwatch = watchContext(gl, {
    lost() {
      lost = true;
      drawn = shown = false;
      stop();
      mark();
    },
    restored() {
      lost = false;
      stale = true;
      request();
    },
    hidden: stop,
    shown: request,
    dead,
  });
  // The layers' motion of their own stops while the visitor is away (see idle): back, they want frames.
  const unwake = onWake(request);

  scan();
  follow();
  mark();

  return {
    set(next) {
      Object.assign(s, vary(next));
      blurred = -1;
      resize();
      request();
    },
    backdrop(orb) {
      unlisten();
      live = orb;
      orbDirty = true;
      if (orb?.hosted) {
        orb.host(schedule);
        unlisten = () => orb.host(null);
      } else unlisten = orb ? orb.listen(request) : () => {};
      request();
    },
    request,
    stats() {
      const r: [number, number] = [frames, cpu];
      frames = cpu = 0;
      return r;
    },
    destroy() {
      stop();
      unlisten();
      ro.disconnect();
      io.disconnect();
      po.disconnect();
      mo.disconnect();
      ao.disconnect();
      removeEventListener("scroll", onScroll);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerout", onOut);
      root.removeEventListener("transitionrun", request);
      root.removeEventListener("animationstart", request);
      motion.removeEventListener("change", request);
      unwatch();
      unwake();
      root.classList.remove("glass-on");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
