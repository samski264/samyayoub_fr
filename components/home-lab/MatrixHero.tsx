"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { address } from "@/components/ledger/renderer";
import type { Orb } from "@/components/orb/renderer";
import PivotCanvas from "@/components/pivot/PivotCanvas";
import {
  sober,
  type Grid,
  type PivotSettings,
  type Reading,
} from "@/components/pivot/renderer";

/** Mosaic tiles along the side of a cell. */
const PER = 2;
/** Time the bars take to come out of the screen once the page is there, in s. */
const PULL = 1.6;

/**
 * The sober chart laid flat in the screen: 40 × 30 cells of 2 × 2 mosaic tiles each, pulled out
 * of the orb's mosaic into bars; too small for figures and headers.
 */
const PULLED: PivotSettings = {
  ...sober,
  flat: 1,
  yaw: 32,
  pitch: 52,
  cols: 40,
  rows: 30,
  height: 5,
  outline: 0.5,
  bar: 0.86,
  fill: 0.35,
  figures: 0,
  headers: 0,
  sheet: 0.01,
  lines: 0,
};

// What each dataset of the chart says of a business, in its order (see DATASETS).
const LINES = [
  "GROWTH / revenue compounding, month over month",
  "SEASONS / demand moving through the year",
  "PARETO / a few accounts carry most of the revenue",
  "DISTRIBUTION / where the users actually are",
  "MARKET / one price per segment, live",
  "QUARTERS / the plan, one step at a time",
];
const KICKER = "Behind every pixel, a product and its numbers.";
const NOISE = "01<>/\\[]{}#%&=+*";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const number = (v: number) => Math.round(v).toLocaleString("en-US");

/** `text` written into the element letter by letter, the rest of it still noise, each time it changes. */
function Decoded({
  text,
  ms,
  className,
}: {
  text: string;
  ms: number;
  className?: string;
}) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const span = el.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      span.textContent = text;
      return;
    }
    let raf = 0;
    const from = performance.now();
    const tick = (now: number) => {
      const done = Math.min((now - from) / ms, 1) * text.length;
      let out = text.slice(0, done);
      for (let i = out.length; i < text.length; i++)
        out +=
          text[i] == " "
            ? " "
            : NOISE[Math.floor(Math.random() * NOISE.length)];
      span.textContent = out;
      if (done < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms]);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span ref={el} aria-hidden="true">
        {text}
      </span>
    </span>
  );
}

type Props = {
  /** The orb whose mosaic the chart is pulled from. */
  orb: Orb | null;
  /** Scroll, in screen heights. */
  scroll: number;
};

/**
 * The lower left of the home hero: a block of the orb's mosaic pulled out of the screen into the
 * bars of a business chart, with what it shows in words. The chart follows the pointer over the
 * whole screen, which picks its dataset; on scroll the bars sink back into the mosaic and the
 * block fades, before the gradient reaches it. Held behind the page like the orb, and screened over it.
 */
export default function MatrixHero({ orb, scroll }: Props) {
  const [dataset, setDataset] = useState(1);
  const [pulled, setPulled] = useState(0);
  const shown = useRef(1);
  const readout = useRef<HTMLSpanElement>(null);

  // The bars come out of the screen once, when the page opens.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setPulled(1));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    let from = 0;
    const tick = (now: number) => {
      from ||= now;
      const t = Math.min((now - from) / 1000 / PULL, 1);
      setPulled(1 - (1 - t) ** 3);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const here = 1 - smooth(0.03, 0.3, scroll);
  const settings = useMemo(
    () => ({ ...PULLED, level: pulled * here }),
    [pulled, here],
  );

  // The mosaic's grid: its tiles start from the bottom of the orb's canvas, on the side its image is flipped to.
  const follow = useCallback((): Grid | null => {
    const f = orb?.frame();
    if (!orb || !f?.tile) return null;
    const r = orb.canvas.getBoundingClientRect();
    return {
      x: f.s.mirror ? r.right : r.left,
      y: r.bottom,
      cell: (f.tile / f.k) * PER,
    };
  }, [orb]);

  const onFrame = useCallback((w: number[], reading: Reading | null) => {
    const top = w.indexOf(Math.max(...w));
    if (top != shown.current) {
      shown.current = top;
      setDataset(top);
    }
    if (!readout.current) return;
    readout.current.textContent = !reading
      ? "40 × 30 cells"
      : reading.count == 1
        ? `${address(reading.range)} = ${number(reading.sum)}`
        : `${address(reading.range)} · sum ${number(reading.sum)} · avg ${number(reading.mean)}`;
  }, []);

  return (
    <div
      className="pointer-events-none fixed bottom-[3lvh] left-[3.9vw] hidden h-[64lvh] flex-col mix-blend-screen md:flex"
      style={{
        zIndex: -2,
        width: "max(44vw, 74lvh)",
        opacity: here,
        visibility: here ? "visible" : "hidden",
      }}
    >
      <p className="font-mono text-[12px] leading-[1.6] tracking-[0.02em] text-white/55">
        <Decoded
          text={KICKER}
          ms={900}
          className="block text-[13px] text-white/90"
        />
        <Decoded text={LINES[dataset]} ms={450} className="block" />
        <span ref={readout} className="block text-[#598eff]" />
      </p>
      <PivotCanvas
        settings={settings}
        follow={follow}
        onFrame={onFrame}
        className="relative min-h-0 flex-1"
      />
    </div>
  );
}
