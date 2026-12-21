import {
  crystal,
  type GlassSettings,
  type MeshLight,
  type OrbPointer,
  type OrbSettings,
} from "../context/renderer";
import { DS } from "@/components/designSystem";
import type { Look } from "../ledPanel";

/** Settings of the rise effect, tunable from the page. */
export type Rise = {
  /** Scroll, in screen heights, over which the gradient crosses the whole screen. */
  rise: number;
  /** Pace of the gradient over that scroll: 0 = with the scroll, 1 = eased in and out (cubic). */
  ease: number;
  /** Gradient band height, as a share of the screen's height. */
  band: number;
  /** Arch of the band, like a horizon at dusk (see OrbSettings.bend). */
  bend: number;
  /** The arch once the rise is over: it goes from bend to this with the scroll. */
  bendEnd: number;
  /** Shape and top of the arch (see OrbSettings.bendShape, bendCenter). */
  bendShape: number;
  bendCenter: number;
  /**
   * The band comes tile by tile, as columns of a chart rising: how far apart the columns are along
   * it, and each tile from its column, in screen heights; then a column's width, in tiles
   * (see OrbSettings.groundTiles).
   */
  columns: number;
  scatter: number;
  column: number;
  /** Scroll, in screen heights, by which the mosaic's grid lines are gone. */
  gridOut: number;
  /** Band colours from black to the page's white, and their positions in the band (0..1). */
  colors: string[];
  stops: number[];
  /** The page's background, which the band ends in. */
  page: string;
  /** Where the band reaches that background, in band heights: a little after its last colour. */
  tail: number;
  /** The soft light that background gives way to, its paper (see OrbSettings.meshLight). */
  light: MeshLight;
  /** Share of the orb kept in front of that light: 0 = none, as in samy.pen. */
  orbEnd: number;
  /** How much the orb turns into that light once the rise is over (see OrbSettings.meshLightFuse). */
  orbFuse: number;
  /** Refraction of the light through it, stretch of the light around it, its glow in the light. */
  orbLens: number;
  orbPull: number;
  orbGlow: number;
  /** How much the orb melts into the glass card by it, as a share of its radius: 0 = not. */
  orbMerge: number;
  /** Around a card, how much of the orb gives way to its sharp outline, and that outline's light. */
  orbGhost: number;
  orbEdge: number;
  size: number;
  offsetX: number;
  offsetY: number;
  windowPower: number;
  glow: number;
  reflect: number;
  specular: number;
  reflectEnd: number;
  specularEnd: number;
  /**
   * The orb's colours (see OrbSettings): the window and strip lights it refracts, the room, its
   * glass, the screen. Before the scroll, then (…End) once the rise is over.
   */
  window: string;
  warm: string;
  ambient: string;
  tint: string;
  bg: string;
  windowEnd: string;
  warmEnd: string;
  ambientEnd: string;
  tintEnd: string;
  bgEnd: string;
  warmPower: number;
  /** Mosaic tiles per screen height before the scroll, and once the rise is over. */
  tiles: number;
  tilesEnd: number;
  /** Glass tint opacity and blur. */
  opacity: number;
  blur: number;
  /**
   * A card the orb has become one with: its bevel, the orb's outer halo, its rim and tint
   * opacity (see GlassSettings.mergedThick).
   */
  mergedThick: number;
  mergedEdge: number;
  mergedRim: number;
  mergedOpacity: number;
};

export const RISE: Rise = {
  rise: 0.55,
  ease: 0,
  band: 0.4,
  bend: 0.15,
  bendEnd: 0,
  bendShape: 1,
  bendCenter: 0,
  columns: 0,
  scatter: 0.02,
  column: 1,
  gridOut: 0.08,
  colors: [DS.bgDark, DS.accentBlueDeep, DS.accentBlue, DS.bgLight, DS.bgLight],
  stops: [0, 0.18, 0.35, 1, 1],
  page: DS.bgLight,
  tail: 1.16,
  // mesh-light.glsl on the glass-canvas of "/lab (scrolled, fond blanc)" in samy.pen.
  light: {
    tint: DS.signalBlue,
    cold: DS.accentBlue,
    shade: DS.textMutedLight,
    light: DS.accentBlueLight,
    warm: DS.accent,
    strength: 0.8,
    warmMix: 0.15,
    sharp: 1.6,
    reach: 0.27,
    scale: 1,
    warp: 1,
    x: 0.84,
    y: 0.16,
    grain: 0.03,
    // Drawn to the orb rather than still, as in samy.pen: it reaches out to the orb as it turns.
    follow: 0.55,
    lean: 0.2,
    lag: 1.4,
    // And as the orb comes back, the light flows back from it.
    back: 1,
    drift: 0.5,
  },
  orbEnd: 0.45,
  orbFuse: 1,
  orbLens: 0.65,
  orbPull: 0,
  orbGlow: 1.05,
  orbMerge: 0.9,
  orbGhost: 1,
  orbEdge: 0.25,
  size: 0.57,
  offsetX: -0.31,
  offsetY: 0.05,
  windowPower: 3.55,
  glow: 0.46,
  reflect: 0,
  specular: 0,
  reflectEnd: 0.6,
  specularEnd: 0.4,
  window: DS.orbBlue,
  warm: DS.orbWarm,
  ambient: DS.ink,
  tint: DS.ink,
  bg: DS.bgDark,
  windowEnd: DS.orbBlue,
  warmEnd: DS.orbWarm,
  // The end as in "/lab (scrolled, fond blanc)" of samy.pen, with ORB_END in RisingScene.
  ambientEnd: DS.bgLight,
  tintEnd: DS.signalBlue,
  bgEnd: DS.textMutedLight,
  warmPower: 2.5,
  tiles: 200,
  tilesEnd: 180,
  // The DS glass tint: white at 18 %.
  opacity: 0.18,
  blur: 2.5,
  mergedThick: 22,
  mergedEdge: 0.35,
  mergedRim: 0.7,
  mergedOpacity: 0.1,
};

// The orb's colours, in the panel's order.
export const ORB_COLORS = [
  ["window", "Fenêtre (lumière principale)"],
  ["warm", "Néon chaud (liseré)"],
  ["ambient", "Ambiance et halo"],
  ["tint", "Teinte du verre"],
  ["bg", "Fond"],
] as const;

// The orb as tuned in pen.dev; size and offsets are relative to its frame's height.
export const ORB: OrbSettings = {
  ...crystal,
  scale: 3.575,
  relief: 0,
  creases: 1,
  absorb: 1.44,
  reflect: RISE.reflect,
  specular: RISE.specular,
  halo: 1,
  window: DS.orbBlue,
  windowPower: 3.55,
  warm: DS.orbWarm,
  ambient: DS.ink,
  bg: DS.bgDark,
  glow: 0.46,
  mirror: 1,
  pitch: 0,
};

/**
 * The gradient band from `start` to `start + height`, in shares of the canvas height from the top;
 * it ends in the page's background, `tail` band heights from its start.
 */
export const band = (
  colors: string[],
  stops: number[],
  start: number,
  height: number,
  page = RISE.page,
  tail = RISE.tail,
): [string, number][] => [
  ...colors.map((c, i): [string, number] => [c, start + stops[i] * height]),
  [page, start + tail * height],
];

// White tint and a 33 px blur at 2.5 (8 × blur × √passes / dpr).
export const glass = ({
  opacity,
  blur,
  mergedThick,
  mergedEdge,
  mergedRim,
  mergedOpacity,
  light,
}: Rise): Partial<GlassSettings> => ({
  tint: DS.bgLight,
  opacity,
  blur,
  thick: 10,
  mergedThick,
  // The orb's own blue, in the light.
  mergedColor: light.tint,
  mergedEdge,
  mergedRim,
  mergedOpacity,
});

/** The home orb's pointer effects: the light leans to the pointer, the dimples stay behind the ball, seen through its glass, more of them than the orb's own, and shift with the pointer wherever it is on the screen, gliding on a little when it stops; all of it stays as it is when the mouse leaves the window, and the mosaic's lines glow white right under it. */
export const POINTER: OrbPointer = {
  follow: 0,
  parallax: 0,
  lightFollow: 0.4,
  swell: 0,
  shine: 0,
  brush: 0,
  hoverDimples: 11,
  hoverDimpleSize: 0.31,
  dimpleMove: 0.3,
  dimpleFree: 0.6,
  dimpleBack: 1,
  dimpleDrift: 0,
  dimpleGather: 0.5,
  dimpleVary: 0.225,
  dimpleInertia: 0.6,
  hold: 1,
  reach: 0.15,
  ease: 0.7,
  bounce: 0,
  gridSpot: 0.02,
  gridTrail: 0.05,
  gridFloor: 0,
  gridLines: 1,
  gridGlow: 0.35,
  gridColor: DS.bgLight,
  gridReveal: 0,
  gridRelief: 0,
  gridSize: 0,
  gridSpeed: 2,
};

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
  colors: [DS.accentBlue, DS.accent, DS.signalMint],
};

export type OrbitSettings = {
  /** 0 = the orb stays at its place in the hero. */
  on: number;
  /** Scroll, in screen heights, past which the orb leaves the hero for the cards. */
  from: number;
  /** The ball's diameter, as a share of the card's shorter side. */
  size: number;
  /** How far from the card's centre it turns: 1 = its centre rides the card's edges. */
  radius: number;
  /** Time of a turn around the card, in s; 0 = still. */
  period: number;
  /** How fast it comes to the pointer's side of its card while that is over it; 0 = it turns on. */
  pull: number;
  /**
   * While the pointer is over its card, the ball takes the card's shape, its outline on the card's,
   * its corners rounded as the card's; 0 = it stays a ball.
   */
  wrap: number;
  /**
   * How near its outline has to come to a card's for the two to start being one, as a share of the
   * card's shorter side: the ball's outline then gives way to the card's (see Orb.aim), and the card's
   * glass to the orb's (its --orb-merge, see GlassSettings.mergedThick).
   */
  merge: number;
  /** Time it takes to get where it goes, in s. */
  ease: number;
};

export const ORBIT: OrbitSettings = {
  on: 1,
  from: 0.45,
  size: 0.8,
  radius: 1,
  period: 18,
  pull: 0.7,
  wrap: 1,
  merge: 0.45,
  ease: 1.1,
};
