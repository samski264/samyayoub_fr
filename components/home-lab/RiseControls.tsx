"use client";

import { memo, useState, type ReactNode } from "react";
import { Color, Range, Section } from "@/app/lab/orb/controls";

/** Settings of the rise effect, tunable from the page. */
export type Rise = {
  /** Scroll, in screen heights, over which the gradient crosses the whole screen. */
  rise: number;
  /** Pace of the gradient over that scroll: 0 = with the scroll, 1 = eased in and out (cubic). */
  ease: number;
  /** Gradient band height, as a share of the screen's height. */
  band: number;
  /** Arch of the band, like a horizon at dusk (see OrbSettings.bend). */
  bend: number;
  /** Band colours from black to the page's white, and their positions in the band (0..1). */
  colors: string[];
  stops: number[];
  size: number;
  offsetX: number;
  offsetY: number;
  windowPower: number;
  glow: number;
  tiles: number;
  /** Glass tint opacity and blur. */
  opacity: number;
  blur: number;
};

export const RISE: Rise = {
  rise: 0.7,
  ease: 1,
  band: 0.5,
  bend: 0.25,
  colors: ["#000000", "#000000", "#1a1fc4", "#a8aeff", "#ffffff"],
  stops: [0, 0.32, 0.64, 0.86, 1],
  size: 0.929,
  offsetX: -0.37,
  offsetY: -0.04,
  windowPower: 3.55,
  glow: 0.46,
  tiles: 70,
  opacity: 0.2,
  blur: 2.5,
};

type Props = {
  value: Rise;
  onChange: (v: Rise) => void;
  /** More settings, after these. */
  children?: ReactNode;
};

// Memoized: the page around it re-renders on every scroll frame.
export default memo(function RiseControls({ value, onChange, children }: Props) {
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof Rise>(key: K, v: Rise[K]) => onChange({ ...value, [key]: v });
  const range = (key: keyof Rise, label: string, min: number, max: number, step: number) => (
    <Range label={label} min={min} max={max} step={step} value={value[key] as number} onChange={(v) => set(key, v)} />
  );
  const at = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j == i ? v : x));

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <aside
      aria-label="Réglages"
      className="fixed right-4 bottom-4 z-10 max-md:hidden max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs text-black shadow-lg"
    >
      <div className="flex gap-3">
        <button type="button" className="underline" onClick={copy}>
          {copied ? "Copié" : "Copier les réglages"}
        </button>
        <button type="button" className="underline" onClick={() => onChange(RISE)}>
          Réinitialiser
        </button>
      </div>

      <Section title="Transition">
        {range("rise", "Défilement jusqu’au blanc (écrans)", 0.2, 2, 0.05)}
        {range("ease", "Ease (0 = linéaire)", 0, 1, 0.05)}
        {range("band", "Épaisseur du dégradé (écran)", 0.1, 1.5, 0.05)}
        {range("bend", "Courbure (crépuscule)", -1, 2, 0.05)}
      </Section>

      <Section title="Dégradé">
        {value.colors.map((c, i) => (
          <div key={i}>
            <Color label={`Couleur ${i + 1}`} value={c} onChange={(v) => set("colors", at(value.colors, i, v))} />
            {i > 0 && i < value.colors.length - 1 && (
              <Range
                label="Position"
                min={0}
                max={1}
                step={0.01}
                value={value.stops[i]}
                onChange={(v) => set("stops", at(value.stops, i, v))}
              />
            )}
          </div>
        ))}
      </Section>

      <Section title="Orbe">
        {range("size", "Taille", 0.2, 1.6, 0.01)}
        {range("offsetX", "Décalage X", -1, 1, 0.01)}
        {range("offsetY", "Décalage Y", -1, 1, 0.01)}
        {range("windowPower", "Intensité fenêtre", 0, 6, 0.05)}
        {range("glow", "Glow", 0, 1.5, 0.01)}
      </Section>

      <Section title="Mosaïque">{range("tiles", "Densité : carreaux sur la hauteur (0 = off)", 0, 200, 1)}</Section>

      <Section title="Verre">
        {range("opacity", "Opacité teinte", 0, 1, 0.01)}
        {range("blur", "Flou", 0, 6, 0.1)}
      </Section>
      {children}
    </aside>
  );
});
