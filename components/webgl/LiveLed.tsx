"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import LedGlyph, { isLit } from "@/components/webgl/LedGlyph";
import { idle, onWake } from "@/components/webgl/tools/idle";
import { ball } from "./ball";
import { DS } from "./designSystem";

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
 * disc: while the pointer is over the card, and once the orb has left the hero for the cards, the
 * disc shrinks to a core and an LED turns around it on the side the orb is on, seen from the card,
 * dimmer the farther the orb is; it fades back to the still disc when the pointer leaves.
 * arrow: runs across the matrix while the pointer is over its link or button, and ends its run
 * when it leaves.
 * Still with reduced motion, and without script: the glyph as LedGlyph draws it.
 */
export default function LiveLed(props: ComponentProps<typeof LedGlyph>) {
  const root = useRef<HTMLSpanElement>(null);
  const { glyph, color, grid, matrix = "round" } = props;

  useEffect(() => {
    if ((glyph !== "arrow" && glyph !== "disc") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const svg = root.current!.querySelector("svg")!;
    const card = svg.closest("[data-glass]") ?? svg;
    // What the pointer must be over: the arrow's own link, the card for the others.
    const target = (glyph == "arrow" ? svg.closest("a, button") : null) ?? card;
    const n = Math.max(5, Math.floor(grid));
    // The LEDs, after the disc behind them: where each is, -1..1, and the level it shows.
    const leds = [...svg.querySelectorAll("[data-led]")].map((el) => {
      const i = Number(el.getAttribute("data-led"));
      return {
        el,
        u: (((i % n) + 0.5) / n) * 2 - 1,
        v: ((Math.floor(i / n) + 0.5) / n) * 2 - 1,
        fill: el.getAttribute("fill")!,
        level: -1,
        still: el.getAttribute("fill") == color ? 1 : 0,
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
    // 0 still, 1 alive: eased in and out over a quarter of a second.
    let heat = 0;
    const enter = () => (over = true);
    const leave = () => (over = false);
    target.addEventListener("pointerenter", enter);
    target.addEventListener("pointerleave", leave);

    const quit = join((t, dt) => {
      const box = svg.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      let level: (u: number, v: number) => number;
      if (glyph == "arrow") {
        // Two units a run, the matrix's width; a run started is finished.
        const next = over || run % 2 > 0 ? run + dt * 2.6 : run;
        run = !over && Math.floor(next / 2) > Math.floor(run / 2) ? 0 : next;
        const shift = (Math.round(((run % 2) * n) / 2) * 2) / n;
        level = (u, v) => (isLit("arrow", ((((u - shift + 1) % 2) + 2) % 2) - 1, v, matrix) ? 1 : 0);
      } else {
        heat = clamp(heat + (over ? dt : -dt) * 4);
        const r = card.getBoundingClientRect();
        const dx = ball.x - (r.left + r.width / 2);
        const dy = ball.y - (r.top + r.height / 2);
        const a = Math.atan2(dy, dx);
        const near = 1 - 0.7 * clamp(Math.hypot(dx, dy) / Math.hypot(r.width, r.height) - 0.8);
        const core = 0.8 - ball.away * (0.3 + 0.04 * Math.sin(t * 2.2));
        const [su, sv] = [0.8 * Math.cos(a), 0.8 * Math.sin(a)];
        level = (u, v) =>
          Math.hypot(u, v) < core ? 1 : ball.away * near * clamp(1.3 - Math.hypot(u - su, v - sv) / 0.2);
      }
      for (const led of leds) {
        const on = clamp(level(led.u, led.v));
        const l = Math.round((glyph == "arrow" ? on : led.still + (on - led.still) * heat) * LEVELS);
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
