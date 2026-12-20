"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ContextPanel as GlassPanel } from "@/components/webgl/context/Context";
import LedGlyph, { type Glyph } from "@/components/webgl/LedGlyph";
import PenShader from "@/app/lab/archive/_shared/pen/PenShader";
import type { PenImage } from "@/app/lab/archive/_shared/pen/shader";
import styles from "../home-lab/home.module.css";
import { place } from "@/app/lab/archive/_shared/units";

type Props = {
  /** led-image.glsl */
  shader: string;
  x: number;
  y: number;
  width: number;
  title: string;
  year: string;
  description: string;
  href: string;
  action: string;
  glyph: Glyph;
  color: string;
  /** Over the dark hero the year is light. */
  yearColor: string;
  image: PenImage;
  pictureHeight: number;
  /** LEDs across the picture's height. */
  cells: number;
};

/** Project card: at rest the picture is an LED screen, on hover the photo shows through. */
export default function SignalCard(props: Props) {
  const [on, setOn] = useState(false);
  const uniforms = useMemo(
    () => ({
      u_mix: on ? 0 : 1,
      u_cells: props.cells,
      u_dot: 0.8,
      u_gain: 1,
      u_contrast: 1.9,
      u_bg: "#050507",
      u_color: props.color,
      u_mono: 1,
      u_invert: 1,
      u_threshold: 0.07,
    }),
    [on, props.cells, props.color],
  );

  return (
    <GlassPanel
      className={styles.card}
      style={place(props.x, props.y, props.width)}
      onPointerEnter={() => setOn(true)}
      onPointerLeave={() => setOn(false)}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
    >
      <div className={styles.cardHeader}>
        <LedGlyph glyph={props.glyph} color={props.color} grid={13} className={styles.signal} />
        <h2 className={styles.title} style={{ color: props.color }}>
          {props.title}
        </h2>
        <p className={styles.year} style={{ color: props.yearColor }}>
          {props.year}
        </p>
      </div>
      <PenShader
        source={props.shader}
        uniforms={uniforms}
        image={props.image}
        transition={450}
        className={styles.picture}
        // The design width less the card's 24 px padding on each side.
        style={{ aspectRatio: `${props.width - 48} / ${props.pictureHeight}` }}
      />
      <div className={styles.cardFooter}>
        <p className={styles.description}>{props.description}</p>
        <Link href={props.href} className={styles.button} data-on={on || undefined}>
          <LedGlyph glyph={on ? "arrow" : "disc"} color={on ? "#46f0cf" : "#ff3b30"} grid={11} />
          {props.action}
        </Link>
      </div>
    </GlassPanel>
  );
}
