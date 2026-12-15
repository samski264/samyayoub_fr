"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import OrbBackdrop from "@/app/lab/glass/OrbBackdrop";
import GlassCanvas from "@/components/glass/GlassCanvas";
import type { GlassSettings } from "@/components/glass/renderer";
import { crystal, type Orb, type OrbSettings } from "@/components/orb/renderer";
import styles from "./home.module.css";
import { useExtraControls } from "./ExtraControls";
import RiseControls, { RISE } from "./RiseControls";

// The orb as tuned in pen.dev; size and offsets are relative to its frame's height.
export const ORB: OrbSettings = {
  ...crystal,
  scale: 3.575,
  relief: 0,
  creases: 1,
  absorb: 1.44,
  reflect: 0.54,
  specular: 0.5,
  halo: 1,
  window: "#598eff",
  windowPower: 3.55,
  ambient: "#141414",
  bg: "#000000",
  glow: 0.46,
  mirror: 1,
  pitch: 0,
};

// Portrait screens (rise mode): the ball centred and low, sized on the screen's width.
const PORTRAIT = { size: 0.95, offsetX: 0, offsetY: -0.22 };

// The band ends in the page's white, a little after its last colour.
const TAIL = 1.06;

const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The gradient band from `start` to `start + height`, in shares of the canvas height from the top. */
const band = (colors: string[], stops: number[], start: number, height: number): [string, number][] => [
  ...colors.map((c, i): [string, number] => [c, start + stops[i] * height]),
  ["#ffffff", start + TAIL * height],
];

// Static mode: the 903 px orb frame over the 732 px hero, black down to the middle.
const STATIC: OrbSettings = {
  ...ORB,
  size: 1.082,
  offsetX: -0.27,
  offsetY: -0.18,
  ground: band(RISE.colors, RISE.stops, (0.5 * 732) / 903, (0.5 * 732) / 903),
};

// White tint and a 33 px blur at 2.5 (8 × blur × √passes / dpr), no glow or grain.
const glass = (opacity: number, blur: number): Partial<GlassSettings> => ({
  source: "orb",
  tint: "#ffffff",
  opacity,
  blur,
  glow: 0,
  grain: 0,
  thick: 10,
});
const GLASS = glass(RISE.opacity, RISE.blur);

type Props = {
  /** Page height, in design pixels. */
  height: number;
  /** Introduction under the title; line breaks are kept. */
  intro: string;
  /**
   * The hero as a black screen held behind the page, the orb still; on scroll the gradient rises
   * from the bottom, faster than the page, and brings the white. Comes with its settings panel.
   * Otherwise a 732 px hero that scrolls away.
   */
  rise?: boolean;
  children: ReactNode;
};

/** Home page lab: the orb hero, and glass panels over it drawn by GlassCanvas. */
export default function HomeLab({ height, intro, rise = false, children }: Props) {
  const [backdrop, setBackdrop] = useState<Orb | null>(null);
  const [tune, setTune] = useState(RISE);
  const extra = useExtraControls();
  // Scroll, in screen heights, and the screen's width / height (rise mode).
  const [view, setView] = useState({ scroll: 0, aspect: 16 / 10 });
  const orb = useMemo<OrbSettings>(() => {
    if (!rise) return STATIC;
    // From under the screen until the band's arched edges have passed its top.
    const travel = 1 + TAIL * tune.band + Math.max(tune.bend, 0) * (view.aspect / 2) ** 2;
    // Past the rise, the band has left the screen: it stays there.
    const p = Math.min(Math.max(view.scroll / tune.rise, 0), 1);
    const start = 1 - (p + (inOut(p) - p) * tune.ease) * travel;
    return {
      ...ORB,
      ...(view.aspect < 0.8 ? PORTRAIT : { size: tune.size, offsetX: tune.offsetX, offsetY: tune.offsetY }),
      windowPower: tune.windowPower,
      glow: tune.glow,
      tiles: tune.tiles,
      bend: tune.bend,
      ground: band(tune.colors, tune.stops, start, tune.band),
    };
  }, [rise, tune, view]);
  const glassSettings = useMemo(() => (rise ? glass(tune.opacity, tune.blur) : GLASS), [rise, tune.opacity, tune.blur]);

  useEffect(() => {
    if (!rise) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      setView({ scroll: Math.round((scrollY / innerHeight) * 2000) / 2000, aspect: innerWidth / innerHeight });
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
    <GlassCanvas settings={glassSettings} backdrop={backdrop} className={styles.page} style={{ background: "#fff" }}>
      <div className={styles.canvas} style={{ "--h": height, "--intro": rise ? 54 : 82 } as CSSProperties}>
        <header className={rise ? undefined : styles.hero}>
          {/* Rise: the default fixed full-screen layer. */}
          <OrbBackdrop
            settings={orb}
            onOrb={setBackdrop}
            className={rise ? undefined : "absolute inset-0"}
            style={rise ? undefined : {}}
          />
          <div className={styles.intro}>
            <h1>
              I’m Samy a <strong>product engineer.</strong>
            </h1>
            <p>{intro}</p>
          </div>
        </header>
        {children}
      </div>
      {rise && (
        <RiseControls value={tune} onChange={setTune}>
          {extra}
        </RiseControls>
      )}
    </GlassCanvas>
  );
}
