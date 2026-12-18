"use client";

import { useEffect } from "react";
import { Color, Range, Section } from "./controls";
import { allSettings } from "./allSettings";
import { SCHEMAS, type SchemaSettings } from "./SignalHero";

type Numeric = {
  [K in keyof SchemaSettings]: SchemaSettings[K] extends number ? K : never;
}[keyof SchemaSettings];

const SCENES = ["Signaux", "Étapes", "Commits"];
const DISSOLVES = ["Balayage", "Semis", "Pluie"];

// Looks to start from: each replaces only what it names.
const PRESETS: [string, Partial<SchemaSettings>][] = [
  ["Accueil", SCHEMAS],
  [
    "Fantôme",
    { per: 2, gain: 0.32, glow: 0.1, line: 0.8, off: 0.004, fill: 1, round: 0 },
  ],
  [
    "LED",
    { per: 2, gain: 1, glow: 1.1, line: 0, off: 0.035, fill: 0.72, round: 1 },
  ],
  [
    "Gros pixels",
    { per: 4, width: 96, height: 32, gain: 0.7, glow: 0.3, fill: 1, round: 0 },
  ],
  [
    "Fin",
    { per: 1, width: 72, height: 22, gain: 0.8, glow: 0.5, fill: 1, round: 0 },
  ],
  [
    "Pastilles",
    {
      per: 3,
      width: 90,
      height: 27,
      gain: 0.7,
      glow: 0.2,
      fill: 0.5,
      round: 1,
    },
  ],
  ["Néon", { gain: 1.3, glow: 1.8, line: 0, fill: 0.55, round: 0.4 }],
];

type Props = {
  value: SchemaSettings;
  onChange: (next: SchemaSettings) => void;
};

/** The settings of the hero's schemas, for the page's settings panel. */
export default function SchemaControls({ value, onChange }: Props) {
  // For the panel's copy button.
  useEffect(() => {
    allSettings.set("schemas", value);
    return () => void allSettings.delete("schemas");
  }, [value]);
  const range = (
    key: Numeric,
    label: string,
    min: number,
    max: number,
    step: number,
  ) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={value[key]}
      onChange={(v) => onChange({ ...value, [key]: v })}
    />
  );
  const choice = (key: Numeric, names: string[], first = 0) => (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {names.map((name, i) => (
        <button
          key={name}
          type="button"
          className={value[key] == i + first ? "font-semibold" : "underline"}
          onClick={() => onChange({ ...value, [key]: i + first })}
        >
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="mt-4 border-t-2 border-black/25 pt-3">
      <p className="font-semibold">Schémas sous le texte</p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {PRESETS.map(([name, preset]) => (
          <button
            key={name}
            type="button"
            className="underline"
            onClick={() => onChange({ ...value, ...preset })}
          >
            {name}
          </button>
        ))}
      </div>

      <Section title="Grille">
        {range("per", "Définition : carreaux par case", 1, 6, 1)}
        {range("width", "Largeur (carreaux)", 16, 200, 1)}
        {range("height", "Hauteur (carreaux)", 8, 80, 1)}
        {range("gap", "Écart sous le texte (px)", 0, 400, 1)}
      </Section>

      <Section title="Cases">
        {range("fill", "Taille dans la case", 0.2, 1, 0.01)}
        {range("round", "Arrondi (0 = carré, 1 = pastille)", 0, 1, 0.01)}
        {range("gain", "Luminosité", 0.1, 1.6, 0.01)}
        {range("glow", "Halo", 0, 2.5, 0.05)}
        {range("line", "Liseré des carreaux", 0, 1.5, 0.05)}
        {range("off", "Cases éteintes", 0, 0.15, 0.002)}
        {range("grain", "Grain", 0, 0.3, 0.005)}
      </Section>

      <Section title="Scènes">
        {choice("pin", ["Tour à tour", ...SCENES], -1)}
        {value.colors.map((c, i) => (
          <Color
            key={i}
            label={`${SCENES[i]} ${c}`}
            value={c}
            onChange={(v) =>
              onChange({
                ...value,
                colors: value.colors.map((old, k) => (k == i ? v : old)),
              })
            }
          />
        ))}
      </Section>

      <Section title="Mouvement">
        {range("speed", "Vitesse (0 = figé)", 0, 4, 0.05)}
        {range("stay", "Durée d’une scène (s)", 1, 20, 0.5)}
        {range("swap", "Durée du passage (s)", 0.05, 4, 0.05)}
        {choice("dissolve", DISSOLVES)}
        {range("track", "Colonne sous la souris", 0, 1, 0.05)}
      </Section>
    </div>
  );
}
