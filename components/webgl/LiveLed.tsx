"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import LedGlyph, { isLit } from "@/components/webgl/LedGlyph";
import { idle, onWake } from "@/components/webgl/context/idle";
import { off } from "@/components/webgl/context/perf";
import { DS } from "@/components/designSystem";

// One loop for every matrix on the page: each is given the time and the time since the last frame,
// in s. It stops while the visitor is away (see idle), all of them still where they are: by then
// what the pointer set moving has settled. It goes on when they come back.
const live = new Set<(t: number, dt: number) => void>();
let raf = 0;
let last = 0;
let clock = 0;
let unwake = () => {};
const tick = (now: number) => {
  raf = live.size && !idle() ? requestAnimationFrame(tick) : 0;
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = raf ? now : 0;
  clock += dt;
  for (const draw of live) draw(clock, dt);
};
const start = () => {
  if (!raf && live.size) raf = requestAnimationFrame(tick);
};
const join = (draw: (t: number, dt: number) => void) => {
  if (!live.size) unwake = onWake(start);
  live.add(draw);
  start();
  return () => {
    live.delete(draw);
    if (!live.size) unwake();
  };
};

// Light levels of an LED, from off to the glyph's colour.
const LEVELS = 8;
const clamp = (v: number) => Math.min(Math.max(v, 0), 1);

/**
 * The LED matrix of a glass card's button, alive while it is on the screen.
 * arrow: runs across the matrix while the pointer is over its link or button, and ends its run
 * when it leaves.
 * Still with reduced motion, and without script: the glyph as LedGlyph draws it.
 */
export default function LiveLed(props: ComponentProps<typeof LedGlyph>) {
  const root = useRef<HTMLSpanElement>(null);
  const { glyph, color, grid, matrix = "round" } = props;

  useEffect(() => {
    if (glyph !== "arrow" || off("led") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const svg = root.current!.querySelector("svg")!;
    const target = svg.closest("a, button") ?? svg;
    const n = Math.max(5, Math.floor(grid));
    const leds = [...svg.querySelectorAll("[data-led]")].map((el) => {
      const i = Number(el.getAttribute("data-led"));
      return {
        el,
        u: (((i % n) + 0.5) / n) * 2 - 1,
        v: ((Math.floor(i / n) + 0.5) / n) * 2 - 1,
        fill: el.getAttribute("fill")!,
        level: -1,
      };
    });
    const fills = Array.from({ length: LEVELS + 1 }, (_, i) =>
      i == 0
        ? DS.ledOff
        : i == LEVELS
          ? color
          : color +
            Math.round((0.12 + (0.88 * i) / LEVELS) * 255)
              .toString(16)
              .padStart(2, "0"),
    );
    let over = false;
    let run = 0;
    const enter = () => (over = true);
    const leave = () => (over = false);
    target.addEventListener("pointerenter", enter);
    target.addEventListener("pointerleave", leave);

    const quit = join((_, dt) => {
      const box = svg.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      // Two units a run, the matrix's width; a run started is finished.
      const next = over || run % 2 > 0 ? run + dt * 2.6 : run;
      run = !over && Math.floor(next / 2) > Math.floor(run / 2) ? 0 : next;
      const shift = (Math.round(((run % 2) * n) / 2) * 2) / n;
      for (const led of leds) {
        const on = isLit("arrow", ((((led.u - shift + 1) % 2) + 2) % 2) - 1, led.v, matrix) ? 1 : 0;
        const l = Math.round(clamp(on) * LEVELS);
        if (l != led.level) led.el.setAttribute("fill", fills[(led.level = l)]);
      }
    });

    return () => {
      quit();
      target.removeEventListener("pointerenter", enter);
      target.removeEventListener("pointerleave", leave);
      for (const led of leds) led.el.setAttribute("fill", led.fill);
    };
  }, [glyph, color, grid, matrix]);

  return (
    <span ref={root} className="contents">
      <LedGlyph {...props} />
    </span>
  );
}
