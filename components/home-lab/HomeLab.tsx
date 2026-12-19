"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import GlassCanvas from "@/components/webgl/glass/GlassCanvas";
import OrbBackdrop from "@/components/webgl/OrbBackdrop";
import { ORB, RISE, band, glass } from "@/components/webgl/tools/controls/settings";
import RisingScene from "@/components/webgl/RisingScene";
import type { Orb, OrbSettings } from "@/components/webgl/renderer";
import styles from "./home.module.css";

// Static mode: the 903 px orb frame over the 732 px hero, black down to the middle.
const STATIC: OrbSettings = {
  ...ORB,
  size: 1.082,
  offsetX: -0.27,
  offsetY: -0.18,
  ground: band(RISE.colors, RISE.stops, (0.5 * 732) / 903, (0.5 * 732) / 903),
};

const GLASS = glass(RISE);

type Props = {
  height: number;
  intro: ReactNode;
  rise?: boolean;
  hero?: (orb: Orb | null, scroll: number) => ReactNode;
  children: ReactNode;
};

/** The fixed-height mockups used by the archived home experiments. */
export default function HomeLab({ height, intro, rise, hero, children }: Props) {
  const [backdrop, setBackdrop] = useState<Orb | null>(null);
  const layout = (background: ReactNode, overlay?: ReactNode) => (
    <div
      className={styles.canvas}
      style={{ "--h": height, "--intro": rise ? 54 : 82 } as CSSProperties}
    >
      <header className={rise ? undefined : styles.hero}>
        {background}
        {overlay}
        <div className={styles.intro}>
          <h1>I’m Samy a <strong>product engineer.</strong></h1>
          <p>{intro}</p>
        </div>
      </header>
      {children}
    </div>
  );

  if (rise) {
    return (
      <RisingScene>
        {({ background, orb, scroll }) => layout(background, hero?.(orb, scroll))}
      </RisingScene>
    );
  }

  return (
    <GlassCanvas settings={GLASS} backdrop={backdrop} className={styles.page} style={{ background: RISE.page }}>
      {layout(
        <OrbBackdrop settings={STATIC} onOrb={setBackdrop} className="absolute inset-0" style={{}} />,
      )}
    </GlassCanvas>
  );
}
