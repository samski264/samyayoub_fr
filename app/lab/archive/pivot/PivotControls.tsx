"use client";

import type { ReactNode } from "react";
import { THEMES, type PivotSettings } from "@/app/lab/archive/_shared/pivot/renderer";
import { Color, Range, Section } from "@/components/webgl/tools/controls/fields";

const AA = [1, 2, 4];

type Props = {
  value: PivotSettings;
  onChange: (v: PivotSettings) => void;
  /** What « Réinitialiser » goes back to. */
  initial: PivotSettings;
  /** The colour sets, which replace the page's colours. */
  themes?: boolean;
  /** More controls, beside the reset button. */
  children?: ReactNode;
  /** More settings, after these. */
  more?: ReactNode;
};

/** The settings panel of a pivot chart. */
export default function PivotControls({ value, onChange, initial, themes = true, children, more }: Props) {
  const update = <K extends keyof PivotSettings>(key: K, v: PivotSettings[K]) => onChange({ ...value, [key]: v });
  const range = (key: keyof PivotSettings, label: string, min: number, max: number, step: number) => (
    <Range label={label} min={min} max={max} step={step} value={value[key] as number} onChange={(v) => update(key, v)} />
  );
  const color = (key: keyof PivotSettings, label: string) => (
    <Color label={label} value={value[key] as string} onChange={(v) => update(key, v)} />
  );

  return (
    <aside
      aria-label="Réglages"
      className="fixed right-4 bottom-4 z-10 max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs text-black shadow-lg"
    >
      <div className="flex gap-3">
        <button type="button" className="underline" onClick={() => onChange(initial)}>
          Réinitialiser
        </button>
        {children}
      </div>
      {themes && (
        <div className="mt-2 flex gap-3">
          {THEMES.map(([name, theme]) => (
            <button key={name} type="button" className="underline" onClick={() => onChange({ ...value, ...theme })}>
              {name}
            </button>
          ))}
        </div>
      )}

      <Section title="Vue">
        <label className="mb-2 flex items-center gap-1">
          <input type="checkbox" checked={!!value.flat} onChange={(e) => update("flat", +e.target.checked)} />
          À plat : cases carrées, barres tirées hors de l’écran
        </label>
        {range("size", "Taille", 0.3, 2.5, 0.01)}
        {range("yaw", "Rotation (°)", 5, 85, 1)}
        {range("pitch", "Plongée (°)", 15, 80, 1)}
        {range("follow", "Tourne vers la souris (rad)", -0.6, 0.6, 0.01)}
        {range("tilt", "Bascule vers la souris (rad)", -0.4, 0.4, 0.01)}
      </Section>

      <Section title="Tableau">
        {range("cols", "Colonnes", 2, 40, 1)}
        {range("rows", "Lignes", 1, 30, 1)}
        {range("height", "Hauteur à pleine valeur (cellules)", 0.5, 10, 0.1)}
        {range("bar", "Largeur des barres", 0.2, 1, 0.01)}
        {range("sheet", "Feuille autour (cellules, 0 = sans fin)", 0, 30, 0.5)}
        <label className="mt-2 flex items-center gap-1">
          <input type="checkbox" checked={!!value.headers} onChange={(e) => update("headers", +e.target.checked)} />
          En-têtes A B C / 1 2 3
        </label>
      </Section>

      <Section title="Données">
        {range("morph", "Fondu entre zones", 0.04, 0.4, 0.01)}
        {range("snap", "Bascule nette", 0, 1, 0.05)}
        {range("ease", "Temps de réponse (s)", 0, 1.5, 0.01)}
        {range("speed", "Vitesse des données", 0, 4, 0.05)}
        {range("rate", "Mises à jour par barre (/s, 0 = en continu)", 0, 3, 0.05)}
        {range("flash", "Flash hausse / baisse", 0, 2, 0.05)}
        {range("tone", "Hachures en couleurs hausse / baisse", 0, 1, 0.05)}
      </Section>

      <Section title="Souris">
        {range("spot", "Portée (cellules)", 0.5, 8, 0.1)}
        {range("lift", "Soulève les barres (cellules, < 0 = enfonce)", -3, 3, 0.05)}
        {range("trail", "Traînée (s, 0 = aucune)", 0, 4, 0.05)}
        {range("glow", "Teinte d’accent", 0, 2, 0.05)}
        {range("edge", "Arêtes et quadrillage allumés", 0, 2, 0.05)}
        {range("swell", "Gonfle les barres (part de l’écart)", 0, 1, 0.05)}
        {range("shift", "Le bloc suit la souris (< 0 = la fuit)", -0.1, 0.1, 0.005)}
        {range("split", "Éclate les barres (1 = en 4, 2 = en 16)", 0, 2, 0.05)}
        {range("spread", "Écart de hauteur des morceaux", 0, 1, 0.01)}
      </Section>

      <Section title="Ressort">
        {range("spring", "Temps de réponse (s)", 0.05, 2, 0.05)}
        {range("bounce", "Rebond", 0, 1, 0.05)}
      </Section>

      <Section title="Tracé">
        {range("hatch", "Hachures par cellule", 1, 24, 0.5)}
        {range("shade", "Côté sombre (× hachures)", 0.5, 4, 0.25)}
        {range("weight", "Trait des hachures (px, 0 = aucune)", 0, 6, 0.1)}
        {range("wash", "Aplat des faces (0 = papier nu)", 0, 1, 0.01)}
        {range("fill", "Aplat selon la valeur", 0, 1, 0.01)}
        {range("outline", "Arêtes (px)", 0, 4, 0.05)}
        {range("label", "Taille des chiffres (cellules)", 0.1, 0.6, 0.01)}
        {range("figures", "Encre des chiffres", 0, 1, 0.01)}
        {range("lines", "Encre du quadrillage", 0, 0.6, 0.01)}
      </Section>

      <Section title="Rendu">
        {color("paper", "Papier")}
        {color("ink", "Encre")}
        {color("accent", "Sélection")}
        {color("up", "Hausse")}
        {color("down", "Baisse")}
        {range("grain", "Grain", 0, 0.3, 0.005)}
        <div className="mt-2 flex gap-3">
          Rayons par pixel
          {AA.map((n) => (
            <button
              key={n}
              type="button"
              className={value.aa == n ? "font-semibold" : "underline"}
              onClick={() => update("aa", n)}
            >
              {n}
            </button>
          ))}
        </div>
        {range("dpr", "DPR max", 0.5, 3, 0.25)}
      </Section>
      {more}
    </aside>
  );
}
