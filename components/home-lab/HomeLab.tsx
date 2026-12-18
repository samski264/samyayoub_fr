"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import OrbBackdrop from "@/components/webgl/OrbBackdrop";
import GlassCanvas from "@/components/glass/GlassCanvas";
import type { GlassSettings } from "@/components/glass/renderer";
import { OrbPointerProvider, useOrbPointer } from "@/components/webgl/OrbPointer";
import {
  crystal,
  sink,
  type Orb,
  type OrbPointer,
  type OrbSettings,
} from "@/components/webgl/renderer";
import styles from "./home.module.css";
import { DS } from "./palette";
import { useExtraControls } from "./ExtraControls";
import RiseControls, { ORB_COLORS, RISE, type Rise } from "./RiseControls";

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
  ambient: "#141414",
  bg: DS.bgDark,
  glow: 0.46,
  mirror: 1,
  pitch: 0,
};

// Once the rise is over, the pale ball of "/lab (scrolled, fond blanc)" in samy.pen: what its
// orb-mosaic.glsl sets otherwise than ORB, besides the colours and tiles of the rise's settings.
// No grain: strongest in the midtones, it shows on the grey screen as it does not on the black.
// No mosaic either: the ball smooth, and the pointer lights no grid (see `clean` below).
const ORB_END = {
  scale: 2.95,
  absorb: 0.25,
  halo: 0.25,
  light: -90,
  soft: 0.29,
  grain: 0,
  pixel: 0,
};

/** The pointer's grid effects, down to none at `off` = 1. */
const clean = (p: OrbPointer, off: number): OrbPointer =>
  off
    ? {
        ...p,
        gridLines: p.gridLines * (1 - off),
        gridGlow: p.gridGlow * (1 - off),
        gridRelief: p.gridRelief * (1 - off),
        gridSize: p.gridSize * (1 - off),
      }
    : p;

// Portrait screens (rise mode): the ball centred and low, sized on the screen's width.
const PORTRAIT = { size: 0.95, offsetX: 0, offsetY: -0.22 };

/** The colour t of the way from hex a to hex b. */
const blend = (a: string, b: string, t: number) =>
  `#${[1, 3, 5]
    .map((i) => {
      const [x, y] = [
        parseInt(a.slice(i, i + 2), 16),
        parseInt(b.slice(i, i + 2), 16),
      ];
      return Math.round(x + (y - x) * t)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;

const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * The gradient band from `start` to `start + height`, in shares of the canvas height from the top;
 * it ends in the page's background, `tail` band heights from its start.
 */
const band = (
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

// Static mode: the 903 px orb frame over the 732 px hero, black down to the middle.
const STATIC: OrbSettings = {
  ...ORB,
  size: 1.082,
  offsetX: -0.27,
  offsetY: -0.18,
  ground: band(RISE.colors, RISE.stops, (0.5 * 732) / 903, (0.5 * 732) / 903),
};

// White tint and a 33 px blur at 2.5 (8 × blur × √passes / dpr).
const glass = ({
  opacity,
  blur,
  mergedThick,
  mergedEdge,
  mergedRim,
  mergedOpacity,
  light,
}: Rise): Partial<GlassSettings> => ({
  tint: "#ffffff",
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
const GLASS = glass(RISE);

type Props = {
  /** Page height, in design pixels; none when wide. */
  height?: number;
  /** Introduction under the title; line breaks are kept. */
  intro: ReactNode;
  /**
   * The hero as a black screen held behind the page, the orb still; on scroll the gradient rises
   * from the bottom behind the orb, faster than the page, and brings the white, while the mosaic
   * coarsens. Comes with its settings panel.
   * Otherwise a 732 px hero that scrolls away.
   */
  rise?: boolean;
  /** Initial and reset settings for the rise panel. */
  riseDefaults?: Rise;
  /**
   * More of the hero, drawn over the orb: given the orb, the scroll, in screen heights, and when
   * wide, the schemas' room in the introduction's block.
   */
  hero?: (
    orb: Orb | null,
    scroll: number,
    slot: HTMLDivElement | null,
  ) => ReactNode;
  /** The title, over the introduction. */
  title?: ReactNode;
  /**
   * The 2376 px frame of the / page in samy.pen, its content in the page's flow: the canvas is as
   * tall as it, with a centred, responsive 1280 px content column (see home.module.css).
   */
  wide?: boolean;
  children: ReactNode;
};

/** Home page lab: the orb hero, and glass panels over it drawn by GlassCanvas. */
export default function HomeLab({
  height,
  intro,
  rise = false,
  riseDefaults = RISE,
  hero,
  title = (
    <>
      I’m Samy a <strong>product engineer.</strong>
    </>
  ),
  wide = false,
  children,
}: Props) {
  const [backdrop, setBackdrop] = useState<Orb | null>(null);
  const [tune, setTune] = useState(riseDefaults);
  const extra = useExtraControls();
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  // Scroll, in screen heights, and the screen's width / height (rise mode).
  const [view, setView] = useState({ scroll: 0, aspect: 16 / 10 });
  // The orb, and how far its turn to the end is (0..1).
  const [orb, end] = useMemo<[OrbSettings, number]>(() => {
    if (!rise) return [STATIC, 0];
    // How far the tiles are shifted along the band, each way.
    const shift = (tune.columns + tune.scatter) / 2;
    // From under the screen, its highest tiles too, until the band's arched edges and its lowest
    // tiles have passed its top.
    const travel =
      1 +
      2 * shift +
      tune.tail * tune.band +
      sink(
        { ...tune, bend: Math.max(tune.bend, tune.bendEnd) },
        view.aspect,
      );
    // Past the rise, the band has left the screen: it stays there.
    const p = Math.min(Math.max(view.scroll / tune.rise, 0), 1);
    const q = p + (inOut(p) - p) * tune.ease;
    const start = 1 + shift - q * travel;
    // The grid lines go first, well before the band is up.
    const grid = 1 - Math.min(view.scroll / tune.gridOut, 1);
    // The orb's colours turn once the columns are well up, and the screen around it only once
    // they have left no black: until then they rise on the dark screen, not on a grey one.
    const turn = (from: number, to: number) => {
      const t = Math.min(Math.max((q - from) / (to - from), 0), 1);
      return t * t * (3 - 2 * t);
    };
    const end = turn(0.35, 0.85);
    const settings: OrbSettings = {
      ...ORB,
      ...(view.aspect < 0.8
        ? PORTRAIT
        : { size: tune.size, offsetX: tune.offsetX, offsetY: tune.offsetY }),
      windowPower: tune.windowPower,
      glow: tune.glow,
      warmPower: tune.warmPower,
      // The orb's colours turn with the rise.
      ...(Object.fromEntries(
        ORB_COLORS.map(([key]) => [
          key,
          blend(
            tune[key],
            tune[`${key}End`],
            key == "bg" ? turn(0.8, 1) : end,
          ),
        ]),
      ) as Pick<OrbSettings, (typeof ORB_COLORS)[number][0]>),
      // Its glass and light turn with them.
      reflect: tune.reflect + (tune.reflectEnd - tune.reflect) * end,
      specular: tune.specular + (tune.specularEnd - tune.specular) * end,
      ...(Object.fromEntries(
        Object.entries(ORB_END).map(([key, to]) => {
          const from = ORB[key as keyof typeof ORB_END];
          return [key, from + (to - from) * end];
        }),
      ) as typeof ORB_END),
      // By equal ratios, so the tiles grow at an even pace.
      tiles: tune.tiles && tune.tiles * (tune.tilesEnd / tune.tiles) ** q,
      lines: ORB.lines * grid * grid,
      groundBehind: true,
      groundTiles: [tune.scatter, tune.columns, tune.column],
      bend: tune.bend + (tune.bendEnd - tune.bend) * q,
      bendShape: tune.bendShape,
      bendCenter: tune.bendCenter,
      ground: band(
        tune.colors,
        tune.stops,
        start,
        tune.band,
        tune.page,
        tune.tail,
      ),
      // The page's background, once the band has brought it, is the light.
      meshLight: tune.light,
      meshLightBall: 1 + (tune.orbEnd - 1) * end,
      // And the orb melts into it.
      meshLightFuse: tune.orbFuse * end,
      meshLightLens: [tune.orbLens, tune.orbPull, tune.orbGlow],
      meshLightEdge: [tune.orbGhost, tune.orbEdge, tune.orbMerge],
      // Going back up the page, the light flows back from the orb.
      meshLightScroll: view.scroll,
    };
    return [settings, end];
  }, [rise, tune, view]);
  const pointer = useOrbPointer();
  const endPointer = useMemo(
    () => pointer && clean(pointer, end),
    [pointer, end],
  );
  const glassSettings = useMemo(
    () => (rise ? glass(tune) : GLASS),
    [rise, tune],
  );

  useEffect(() => {
    if (!rise) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      setView({
        scroll: Math.round((scrollY / innerHeight) * 2000) / 2000,
        aspect: innerWidth / innerHeight,
      });
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    request();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
    };
  }, [rise]);

  return (
    <GlassCanvas
      settings={glassSettings}
      backdrop={backdrop}
      // Rise: the orb over the whole screen, as the glass's canvas: one WebGL context for the page.
      host={rise}
      className={styles.page}
      style={{ background: rise ? tune.page : RISE.page }}
    >
      <div
        className={wide ? `${styles.canvas} ${styles.wide}` : styles.canvas}
        style={{ "--h": height, "--intro": rise ? 54 : 82 } as CSSProperties}
      >
        <header className={rise ? undefined : styles.hero}>
          {/* Rise: the default fixed full-screen layer. */}
          <OrbPointerProvider pointer={endPointer}>
            <OrbBackdrop
              settings={orb}
              onOrb={setBackdrop}
              hosted={rise}
              className={rise ? undefined : "absolute inset-0"}
              style={rise ? undefined : {}}
            />
          </OrbPointerProvider>
          {hero?.(backdrop, view.scroll, slot)}
          <div className={styles.intro}>
            <h1>{title}</h1>
            <p>{intro}</p>
            {/* Wide: the schemas' room in the block, as in the Top Row of samy.pen. */}
            {wide && (
              <div ref={setSlot} className={styles.schemas} aria-hidden="true" />
            )}
          </div>
        </header>
        {children}
      </div>
      {rise && (
        <RiseControls value={tune} defaults={riseDefaults} onChange={setTune}>
          {extra}
        </RiseControls>
      )}
    </GlassCanvas>
  );
}
