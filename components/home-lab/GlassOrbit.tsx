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

// Keep the return to a sphere quicker than the rest of the orbit.
const RETURN_EASE = 0.55;

const pointerSide = (r: DOMRect, [x, y]: [number, number]) => {
  const dx = (x - r.left) / r.width - 0.5;
  const dy = (y - r.top) / r.height - 0.5;
  // Near the centre there is no clear side; don't flip on tiny pointer movements.
  return Math.hypot(dx, dy) < 0.08 ? null : Math.atan2(dy, dx);
};

const corner = (el: HTMLElement) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;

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
 * it rounds up on the pointer's exit side before turning again. With `wrap` at 0 the pointer draws
 * the ball to its side instead. Without a card on the screen, or back in the hero, it returns home.
 */
export default function GlassOrbit({
  orb,
  settings,
}: {
  orb: Orb | null;
  settings: OrbitSettings;
}) {
  const conf = useRef(settings);
  const configureAim = useRef<(() => void) | null>(null);
  // Each card's --orb-merge, as last set.
  const cards = useRef(new Map<HTMLElement, number>());
  useEffect(() => {
    conf.current = settings;
    configureAim.current?.();
  }, [settings]);

  useEffect(() => {
    if (!orb) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let pointer: [number, number] | null = null;
    let held: HTMLElement | null = null;
    let active: HTMLElement | null = null;
    let wrapped = false;
    let releaseUntil = 0;
    let angle = -Math.PI / 4;
    let last = 0;
    const merged = cards.current;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch") pointer = [e.clientX, e.clientY];
    };
    const leave = () => (pointer = null);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("blur", leave);
    document.addEventListener("pointerleave", leave);

    const target = () => {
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
      const visible = scrollY / innerHeight >= s.from
        ? glass.filter(([, r]) =>
            r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight &&
            r.right > 0 && r.left < innerWidth)
        : [];
      if (visible.length) {
        const hit = pointer && document.elementFromPoint(...pointer)?.closest("[data-glass]");
        const pointed = visible.find(([el]) => el === hit);
        const previous = visible.find(([el]) => el === held);
        held = (pointed ?? previous)?.[0] ?? null;
        const centre = ([, r]: (typeof visible)[number]) =>
          Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
        const [el, r] = pointed ?? previous ?? visible.reduce((a, b) => (centre(a) <= centre(b) ? a : b));
        if (el !== active) {
          active = el;
          wrapped = false;
          releaseUntil = 0;
        }
        const wrapping = !!pointed && s.wrap > 0;
        const leaving = wrapped && !wrapping;
        wrapped = wrapping;
        if (wrapping) releaseUntil = 0;
        if (leaving) releaseUntil = now + s.ease * RETURN_EASE * 1000;
        const side = pointer ? pointerSide(r, pointer) : null;
        if (still.matches) angle = -Math.PI / 4;
        else if (wrapping || leaving) angle = side ?? angle;
        else if (pointed && s.pull > 0) {
          // To the pointer's side, by the shorter way: the ball stays on the card's edge, in sight.
          if (side !== null) {
            const turn = side - angle - 2 * Math.PI * Math.round((side - angle) / (2 * Math.PI));
            angle += turn * (1 - Math.exp(-dt * 8 * s.pull));
          }
        } else if (now >= releaseUntil && s.period > 0) angle += (dt * 2 * Math.PI) / s.period;

        if (wrapping) {
          // The card's shape, its outline on the card's: the ball as wide as its corners.
          const k = corner(el);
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
          const far = ([, c]: (typeof visible)[number]) =>
            Math.hypot(
              Math.max(c.left - ball.x, 0, ball.x - c.right),
              Math.max(c.top - ball.y, 0, ball.y - c.bottom),
            );
          const [near, c] = visible.reduce((a, b) => (far(a) <= far(b) ? a : b));
          to.push(c.left, c.top, c.width, c.height, corner(near));
        }
        to.push(merge);
      } else {
        held = active = null;
        wrapped = false;
        releaseUntil = 0;
      }
      ball.away += ((to ? 1 : 0) - ball.away) * (1 - Math.exp(-dt / 0.4));
      return to;
    };
    const ease = () => conf.current.ease * (last < releaseUntil ? RETURN_EASE : 1);
    const configure = () => {
      if (conf.current.on) orb.aim(target, ease);
      else {
        orb.aim(null, conf.current.ease);
        held = active = null;
        wrapped = false;
        releaseUntil = last = ball.away = 0;
        unmerge(merged);
      }
    };
    configureAim.current = configure;
    configure();

    return () => {
      orb.aim(null);
      configureAim.current = null;
      ball.away = 0;
      unmerge(merged);
      removeEventListener("pointermove", move);
      removeEventListener("blur", leave);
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
        Passé le hero, l’orbe rejoint la carte survolée et reprend sa forme du côté où la souris sort.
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
