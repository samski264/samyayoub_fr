"use client";

import { useEffect, useRef } from "react";
import { outline, type Orb } from "@/components/orb/renderer";
import { allSettings } from "./allSettings";
import { Range, Section } from "./controls";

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

/**
 * Where the ball is on the screen, for what shows it besides the orb (see LiveLed): its centre in
 * client px, and how much it has left the hero for the cards, 0 to 1.
 */
export const ball = { x: 0, y: 0, away: 0 };

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

const unmerge = (cards: Map<HTMLElement, number>) => {
  for (const el of cards.keys()) el.style.removeProperty("--orb-merge");
  cards.clear();
};

const smoothstep = (t: number) => {
  const x = Math.min(Math.max(t, 0), 1);
  return x * x * (3 - 2 * x);
};

/**
 * Past the hero, the orb leaves its place and turns around a glass card, half behind it, blurred
 * by its glass, half out of it: the card last pointed at while it is on the screen, else the one
 * nearest to the screen's centre. While the pointer is over that card the ball comes to its centre
 * and takes its shape, then one with the card: a single outline, the card's, in the orb's glass;
 * with `wrap` at 0 the pointer draws the ball to its side instead. Without a card on the screen,
 * and back up in the hero, the orb returns to its place.
 */
export default function GlassOrbit({
  orb,
  settings,
}: {
  orb: Orb | null;
  settings: OrbitSettings;
}) {
  const conf = useRef(settings);
  const aim = useRef<(() => number[] | null) | null>(null);
  // Each card's --orb-merge, as last set.
  const cards = useRef(new Map<HTMLElement, number>());
  useEffect(() => {
    conf.current = settings;
    orb?.aim(orb && settings.on ? aim.current : null, settings.ease);
    if (!settings.on) unmerge(cards.current);
  }, [orb, settings]);

  useEffect(() => {
    if (!orb) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let pointer: [number, number] | null = null;
    let held: Element | null = null;
    let angle = -Math.PI / 4;
    let last = 0;
    const merged = cards.current;
    const move = (e: PointerEvent) => (pointer = [e.clientX, e.clientY]);
    const leave = () => (pointer = null);
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);

    aim.current = () => {
      const s = conf.current;
      const now = performance.now();
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;

      // Where the ball was drawn last, for the buttons that show it, and its outline then.
      const f = orb.frame();
      const o = orb.canvas.getBoundingClientRect();
      const [ox, oy, or, obx, oby] = outline(f).map((v) => v / f.k);
      ball.x = o.left + ox;
      ball.y = o.bottom - oy;

      // How much that outline lies on each card's: its glass turns to the orb's as much.
      const glass = [...document.querySelectorAll<HTMLElement>("[data-glass]")].map(
        (el) => [el, el.getBoundingClientRect()] as const,
      );
      let merge = 0;
      for (const [el, r] of glass) {
        const off = Math.max(
          Math.abs(ball.x - r.left - r.width / 2),
          Math.abs(ball.y - r.top - r.height / 2),
          Math.abs(or + obx - r.width / 2),
          Math.abs(or + oby - r.height / 2),
        );
        const m = Math.round(1000 * smoothstep(1 - off / Math.max(s.merge * Math.min(r.width, r.height), 1))) / 1000;
        merge = Math.max(merge, m);
        if (m != (merged.get(el) ?? 0)) {
          merged.set(el, m);
          if (m) el.style.setProperty("--orb-merge", `${m}`);
          else el.style.removeProperty("--orb-merge");
        }
      }

      let to: number[] | null = null;
      if (scrollY / innerHeight >= s.from) {
        const cards = glass.filter(([, r]) => r.bottom > 0 && r.top < innerHeight);
        const pointed = pointer && cards.find(([, r]) => inside(r, ...pointer!));
        if (pointed) held = pointed[0];
        const centre = ([, r]: (typeof cards)[number]) =>
          Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
        const card =
          cards.find(([el]) => el == held) ??
          cards.reduce<(typeof cards)[number] | null>((a, b) => (a && centre(a) <= centre(b) ? a : b), null);
        if (card) {
          const r = card[1];
          const round = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
          if (still.matches) angle = -Math.PI / 4;
          else if (pointed == card && s.pull > 0 && !s.wrap) {
            // To the pointer's side, by the shorter way: the ball stays on the card's edge, in sight.
            const side = Math.atan2(
              (pointer![1] - r.top) / r.height - 0.5,
              (pointer![0] - r.left) / r.width - 0.5,
            );
            const turn = side - angle - 2 * Math.PI * Math.round((side - angle) / (2 * Math.PI));
            angle += turn * (1 - Math.exp(-dt * 8 * s.pull));
          } else if (s.period > 0) angle += (dt * 2 * Math.PI) / s.period;
          if (pointed == card && s.wrap > 0) {
            // The card's shape, its outline on the card's: the ball as wide as its corners.
            const k = round(card[0]);
            to = [r.left + r.width / 2, r.top + r.height / 2, Math.max(2 * k, 2), r.width, r.height];
            to.push(r.left, r.top, r.width, r.height, k);
          } else {
            const d = s.size * Math.min(r.width, r.height);
            to = [
              r.left + (r.width / 2) * (1 + s.radius * Math.cos(angle)),
              r.top + (r.height / 2) * (1 + s.radius * Math.sin(angle)),
              d,
              d,
              d,
            ];
            // Still a ball, and the card it melts into: the nearest to where it is now, so that on
            // its way to another card it changes when far from both.
            const far = ([, c]: (typeof cards)[number]) =>
              Math.hypot(
                Math.max(c.left - ball.x, 0, ball.x - c.right),
                Math.max(c.top - ball.y, 0, ball.y - c.bottom),
              );
            const [el, c] = cards.reduce((a, b) => (far(a) <= far(b) ? a : b));
            to.push(c.left, c.top, c.width, c.height, round(el));
          }
          to.push(merge);
        }
      }
      ball.away += ((to ? 1 : 0) - ball.away) * (1 - Math.exp(-dt / 0.4));
      return to;
    };
    orb.aim(conf.current.on ? aim.current : null, conf.current.ease);

    return () => {
      orb.aim(null);
      aim.current = null;
      ball.away = 0;
      unmerge(merged);
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [orb]);

  return null;
}

type Props = { value: OrbitSettings; onChange: (next: OrbitSettings) => void };

/** The orbit's settings, for the page's settings panel. */
export function OrbitControls({ value, onChange }: Props) {
  // For the panel's copy button.
  useEffect(() => {
    allSettings.set("orbit", value);
    return () => void allSettings.delete("orbit");
  }, [value]);
  const range = (key: keyof OrbitSettings, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={value[key]}
      onChange={(v) => onChange({ ...value, [key]: v })}
    />
  );
  return (
    <div className="mt-4 border-t-2 border-black/25 pt-3">
      <p className="font-semibold">Orbite autour du verre</p>
      <p className="mt-1 text-black/60">
        Passé le hero, l’orbe tourne autour de la carte survolée, sinon de la plus proche du centre de l’écran.
      </p>
      <Section title="Orbite">
        {range("on", "Active (0 = l’orbe reste à sa place)", 0, 1, 1)}
        {range("from", "Départ du hero (écrans de défilement)", 0, 1.5, 0.05)}
        {range("size", "Diamètre (part du petit côté de la carte)", 0.2, 1.6, 0.05)}
        {range("radius", "Rayon (1 = sur les bords de la carte)", 0, 1.6, 0.05)}
        {range("period", "Durée d’un tour (s, 0 = immobile)", 0, 60, 1)}
        {range("wrap", "Au survol, prend la forme de la carte (0 = non)", 0, 1, 1)}
        {range("merge", "Ne fait qu’un avec la carte à moins de (part du petit côté)", 0.02, 1, 0.01)}
        {range("pull", "Sans englober : vient du côté de la souris (0 = non)", 0, 1, 0.05)}
        {range("ease", "Temps de trajet (s)", 0.2, 3, 0.05)}
      </Section>
    </div>
  );
}
