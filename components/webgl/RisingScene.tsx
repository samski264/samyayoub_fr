"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import OrbBackdrop from "@/components/webgl/OrbBackdrop";
import Context from "@/components/webgl/context/Context";
import { trace } from "@/components/webgl/context/perf";
import { OrbPointerProvider, useOrbPointer } from "@/components/webgl/OrbPointer";
import {
  sink,
  type Orb,
  type OrbPointer,
  type OrbSettings,
} from "@/components/webgl/context/renderer";
import styles from "./RisingScene.module.css";
import { useSettings } from "./controls/Controls";
import { ORB, ORB_COLORS, band, glass } from "./controls/settings";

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

type Props = {
  children: (scene: { background: ReactNode; orb: Orb | null; scroll: number }) => ReactNode;
};

/** One WebGL context for the full-screen orb, the glass panels and the LED layers. */
export default function RisingScene({ children }: Props) {
  const [backdrop, setBackdrop] = useState<Orb | null>(null);
  const tune = useSettings().rise;
  // Scroll, in screen heights, and the screen's width / height (rise mode).
  const [view, setView] = useState({ scroll: 0, aspect: 16 / 10 });
  // The orb, how far its turn to the end is (0..1), and whether the top of the screen is still dark.
  const [orb, end, dark] = useMemo<[OrbSettings, number, boolean]>(() => {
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
    // Dark until the band's highest tiles reach the top of the screen.
    return [settings, end, start > shift];
  }, [tune, view]);
  const pointer = useOrbPointer();
  const endPointer = useMemo(
    () => pointer && clean(pointer, end),
    [pointer, end],
  );
  const glassSettings = useMemo(() => glass(tune), [tune]);

  // The dark behind the page too, while the orb draws it at the top of the screen: Safari gives the
  // strip of its status bar, and what shows past the top of the page, that colour.
  useEffect(() => {
    if (!dark || !backdrop) return;
    document.documentElement.style.backgroundColor = tune.bg;
    return () => {
      document.documentElement.style.backgroundColor = "";
    };
  }, [dark, backdrop, tune.bg]);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const scroll = Math.round((scrollY / innerHeight) * 2000) / 2000;
      trace?.scroll(scroll);
      setView({ scroll, aspect: innerWidth / innerHeight });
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
  }, []);

  return (
    <Context
      settings={glassSettings}
      backdrop={backdrop}
      host
      // glass-scroll: the panels' scroll-driven entry, which also keeps Safari's scroll position fresh (see glass.css).
      className={`${styles.page} glass-scroll`}
      style={{ background: tune.page }}
    >
      {children({
        background: (
          <OrbPointerProvider pointer={endPointer}>
            <OrbBackdrop settings={orb} onOrb={setBackdrop} hosted />
          </OrbPointerProvider>
        ),
        orb: backdrop,
        scroll: view.scroll,
      })}
    </Context>
  );
}
