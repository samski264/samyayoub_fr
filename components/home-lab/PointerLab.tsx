"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { allSettings } from "@/components/home-lab/allSettings";
import { ExtraControls } from "@/components/home-lab/ExtraControls";
import { POINTER } from "@/components/home-lab/pointer";
import { OrbPointerProvider } from "@/components/webgl/OrbPointer";
import { noPointer, type OrbPointer } from "@/components/webgl/renderer";
import { Color, Range, Section } from "./controls";

const KEY = "home-pointer-10";

type Numeric = { [K in keyof OrbPointer]: OrbPointer[K] extends number ? K : never }[keyof OrbPointer];

const PRESETS: [string, OrbPointer][] = [
  ["Accueil", POINTER],
  ["Aucun", noPointer],
  ["Regard", { ...noPointer, follow: 0.6, ease: 0.8, bounce: 0.3 }],
  ["Parallaxe", { ...noPointer, parallax: 0.06, ease: 1 }],
  ["Lumière", { ...noPointer, lightFollow: 1, ease: 0.7 }],
  ["Survol", { ...noPointer, swell: 0.06, shine: 0.6, reach: 0.4, ease: 0.4, bounce: 0.5 }],
  ["Caresse", { ...noPointer, brush: 1 }],
  ["Cupules", { ...noPointer, hoverDimpleSize: 0.5, dimpleMove: 1.2, reach: 0.5, ease: 0.7 }],
];

const GRID_OFF: Partial<OrbPointer> = {
  gridSpot: noPointer.gridSpot,
  gridTrail: noPointer.gridTrail,
  gridFloor: 0,
  gridLines: 0,
  gridGlow: 0,
  gridReveal: 0,
  gridRelief: 0,
  gridSize: 0,
  gridSpeed: noPointer.gridSpeed,
};

// Mosaic presets: replace only the grid settings, the orb's effects stay as they are.
const GRID_PRESETS: [string, Partial<OrbPointer>][] = [
  ["Sans", {}],
  ["Lampe", { gridLines: 1.2, gridGlow: 0.8, gridSpot: 0.15, gridTrail: 0 }],
  ["Traînée", { gridLines: 1, gridGlow: 0.6, gridSpot: 0.08, gridTrail: 1.5 }],
  ["Quadrillage", { gridFloor: 0.35, gridLines: 1, gridGlow: 0.4, gridSpot: 0.12, gridTrail: 0.8 }],
  ["Loupe", { gridReveal: 1, gridLines: -0.3, gridSpot: 0.1, gridTrail: 0.3 }],
  ["Relief", { gridRelief: 3, gridLines: 0.5, gridSpot: 0.14, gridTrail: 0.6 }],
  ["Vitesse", { gridSize: 1.5, gridSpeed: 2, gridLines: 0.8, gridGlow: 0.4, gridSpot: 0.15, gridTrail: 0.6 }],
  ["Finesse", { gridSize: -2, gridSpeed: 1.5, gridLines: 1, gridGlow: 0.5, gridSpot: 0.12, gridTrail: 0.8 }],
];

const load = (): Partial<OrbPointer> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
};

/** Keeps only the keys POINTER still has, so removed settings don't linger in storage. */
const pick = (saved: Partial<OrbPointer>): OrbPointer => ({
  ...POINTER,
  ...Object.fromEntries(Object.entries(saved).filter(([k]) => k in POINTER)),
});

/** The settings as the body of components/home-lab/pointer.ts. */
const source = (p: OrbPointer) =>
  `export const POINTER: OrbPointer = {\n${Object.entries(p)
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`)
    .join("\n")}\n};\n`;

const noop = () => () => {};

/** The page given as children, with a panel tuning the pointer effects of its orb. */
export default function PointerLab({ children }: { children: ReactNode }) {
  // The server renders POINTER; once hydrated, remount once with the saved settings.
  const client = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return (
    <Lab key={client ? "client" : "server"} saved={client ? load() : null}>
      {children}
    </Lab>
  );
}

function Lab({ saved, children }: { saved: Partial<OrbPointer> | null; children: ReactNode }) {
  const [pointer, setPointer] = useState(() => pick(saved ?? {}));
  // As loaded: kept in the browser only once edited, so new defaults are not masked by old ones.
  const [loaded] = useState(pointer);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (saved && pointer != loaded)
      localStorage.setItem(KEY, JSON.stringify(pointer));
    // For the panel's copy button.
    allSettings.set("pointer", pointer);
  }, [saved, pointer, loaded]);

  const range = (key: Numeric, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={pointer[key]}
      onChange={(v) => setPointer((p) => ({ ...p, [key]: v }))}
    />
  );

  const copy = async () => {
    await navigator.clipboard.writeText(source(pointer));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // Appended to the page's own settings panel.
  const controls = (
    <div className="mt-4 border-t-2 border-black/25 pt-3">
      <p className="font-semibold">Souris</p>
      <button type="button" className="mt-1 underline" onClick={copy}>
        {copied ? "Copié" : "Copier pour pointer.ts"}
      </button>
      <p className="mt-1 text-black/60">Bougez la souris sur la page ; tout est à 0 = effet coupé.</p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {PRESETS.map(([name, preset]) => (
          <button key={name} type="button" className="underline" onClick={() => setPointer(preset)}>
            {name}
          </button>
        ))}
      </div>

      <Section title="Regard">{range("follow", "Tourne vers la souris (rad)", 0, 1.5, 0.01)}</Section>

      <Section title="Parallaxe">{range("parallax", "Suit la souris (< 0 = la fuit)", -0.15, 0.15, 0.005)}</Section>

      <Section title="Lumière">{range("lightFollow", "Fenêtre côté souris (< 0 = opposé)", -1, 1, 0.05)}</Section>

      <Section title="Survol">
        {range("swell", "Gonfle (< 0 = rétrécit)", -0.3, 0.2, 0.005)}
        {range("shine", "Glow en plus", 0, 1.5, 0.05)}
        {range("reach", "Portée hors de la boule (rayons)", 0, 2, 0.05)}
      </Section>

      <Section title="Caresse">{range("brush", "Adhérence au passage", 0, 1, 0.05)}</Section>

      <Section title="Cupules">
        {range("hoverDimples", "Nombre en plus de celles de l’orbe (32 au total max)", -16, 32, 1)}
        {range("hoverDimpleSize", "Taille (rayons)", 0.05, 1, 0.01)}
        {range("dimpleVary", "Écart de taille entre elles", 0, 0.75, 0.005)}
        {range("dimpleBack", "Derrière la boule, verrouillées (aqua)", 0, 1, 0.05)}
        {range("dimpleGather", "Regroupées au centre de l’arrière (0 = tout l’arrière)", 0, 3, 0.05)}
        {range("dimpleMove", "Déplacement au mouvement", 0, 3, 0.05)}
        {range("dimpleInertia", "Inertie à l’arrêt de la souris (s)", 0, 3, 0.05)}
        {range("dimpleDrift", "Dérive toute seule (rad/s, 0 = non)", 0, 1.5, 0.01)}
        {range("dimpleFree", "Partout sur l’écran (0 = près de la boule)", 0, 1, 0.05)}
      </Section>

      <Section title="Sortie de la souris">
        {range("hold", "Garde tout en place (1) ou revient au repos (0)", 0, 1, 1)}
      </Section>

      <Section title="Ressort">
        {range("ease", "Temps de réponse (s)", 0.05, 2, 0.05)}
        {range("bounce", "Rebond", 0, 1, 0.05)}
      </Section>

      <Section title="Mosaïque sous la souris">
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {GRID_PRESETS.map(([name, preset]) => (
            <button
              key={name}
              type="button"
              className="underline"
              onClick={() => setPointer((p) => ({ ...p, ...GRID_OFF, ...preset }))}
            >
              {name}
            </button>
          ))}
        </div>
        {range("gridSpot", "Rayon du spot (part de la hauteur)", 0.02, 0.5, 0.01)}
        {range("gridTrail", "Traînée (s, 0 = aucune)", 0, 4, 0.05)}
        {range("gridFloor", "Partout, même sans souris", 0, 1, 0.05)}
        {range("gridLines", "Liseré en plus (< 0 = joints sombres)", -1, 3, 0.05)}
        {range("gridGlow", "Lumière sur les joints", 0, 2, 0.05)}
        <Color
          label="Couleur des joints"
          value={pointer.gridColor}
          onChange={(v) => setPointer((p) => ({ ...p, gridColor: v }))}
        />
        {range("gridReveal", "Dé-pixellise (image nette)", 0, 1, 0.05)}
        {range("gridRelief", "Relief des carreaux", 0, 4, 0.1)}
        {range(
          "gridSize",
          "Taille des carreaux (octaves ; > 0 = plus gros et poussés, < 0 = subdivisés)",
          -3,
          1.6,
          0.1,
        )}
        {range("gridSpeed", "Vitesse pour l’effet entier (hauteurs/s, 0 = toujours)", 0, 6, 0.1)}
      </Section>
    </div>
  );

  return (
    <OrbPointerProvider pointer={pointer}>
      <ExtraControls controls={controls}>{children}</ExtraControls>
    </OrbPointerProvider>
  );
}
