"use client";

import { useEffect } from "react";
import type { OrbitSettings } from "./settings";
import { allSettings } from "./ExtraControls";
import { Range, Section } from "./fields";

type Props = { value: OrbitSettings; onChange: (next: OrbitSettings) => void };

/** The orbit's settings, for the page's settings panel. */
export default function OrbitControls({ value, onChange }: Props) {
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
