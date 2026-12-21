"use client";

import { useState, type ReactNode } from "react";
import { noPointer, type MeshLight, type OrbPointer } from "@/components/webgl/context/renderer";
import { DEFAULTS, useControls, type Settings } from "./Controls";
import { ORB_COLORS, POINTER, SCHEMAS, type Rise, type SchemaSettings } from "./settings";

type Group = keyof Settings;

type Numeric<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
type Field<G extends Group> = [key: Numeric<Settings[G]>, label: string, min: number, max: number, step: number];

const SCENES = ["Signaux", "Étapes", "Commits"];
const DISSOLVES = ["Balayage", "Semis", "Pluie"];

// Looks to start from: each replaces only what it names.
const SCHEMA_PRESETS: [string, Partial<SchemaSettings>][] = [
  ["Accueil", SCHEMAS],
  ["Fantôme", { per: 2, gain: 0.32, glow: 0.1, line: 0.8, off: 0.004, fill: 1, round: 0 }],
  ["LED", { per: 2, gain: 1, glow: 1.1, line: 0, off: 0.035, fill: 0.72, round: 1 }],
  ["Gros pixels", { per: 4, width: 96, height: 32, gain: 0.7, glow: 0.3, fill: 1, round: 0 }],
  ["Fin", { per: 1, width: 72, height: 22, gain: 0.8, glow: 0.5, fill: 1, round: 0 }],
  ["Pastilles", { per: 3, width: 90, height: 27, gain: 0.7, glow: 0.2, fill: 0.5, round: 1 }],
  ["Néon", { gain: 1.3, glow: 1.8, line: 0, fill: 0.55, round: 0.4 }],
];

const POINTER_PRESETS: [string, OrbPointer][] = [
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

const LIGHT_COLORS = [
  ["tint", "Bleu de l’orbe"],
  ["cold", "Bleu profond"],
  ["shade", "Ombre"],
  ["light", "Clair"],
  ["warm", "Chaud"],
] as const;

/**
 * Optional, inside Controls: edits the settings of settings.ts live, for this visit only.
 * "Copier" gives them as JSON, to write back into settings.ts.
 */
export default function ControlPanel() {
  const { settings, setSettings } = useControls();
  const set = <G extends Group>(group: G, value: Settings[G]) => setSettings({ ...settings, [group]: value });
  const reset = () => setSettings(DEFAULTS);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { rise, schemas, pointer } = settings;

  const range = <G extends Group>(group: G, ...[key, label, min, max, step]: Field<G>) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={settings[group][key] as number}
      onChange={(v) => set(group, { ...settings[group], [key]: v })}
    />
  );
  const r = (...a: Field<"rise">) => range("rise", ...a);
  const s = (...a: Field<"schemas">) => range("schemas", ...a);
  const o = (...a: Field<"orbit">) => range("orbit", ...a);
  const p = (...a: Field<"pointer">) => range("pointer", ...a);

  const setRise = <K extends keyof Rise>(key: K, v: Rise[K]) => set("rise", { ...rise, [key]: v });
  const setLight = <K extends keyof MeshLight>(key: K, v: MeshLight[K]) =>
    setRise("light", { ...rise.light, [key]: v });
  const light = (key: Numeric<MeshLight>, label: string, min: number, max: number, step: number) => (
    <Range label={label} min={min} max={max} step={step} value={rise.light[key]} onChange={(v) => setLight(key, v)} />
  );
  const at = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j == i ? v : x));

  const buttons = (names: string[], onClick: (i: number) => void, current = -1) => (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {names.map((name, i) => (
        <button
          key={name}
          type="button"
          className={i == current ? "font-semibold" : "underline"}
          onClick={() => onClick(i)}
        >
          {name}
        </button>
      ))}
    </div>
  );

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(settings, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // Reduced to its button; the settings stay as they are.
  if (!open)
    return (
      <button
        type="button"
        aria-expanded={false}
        className="fixed right-4 bottom-4 z-10 rounded-xl border border-black/15 bg-white px-3 py-2 font-mono text-xs text-black shadow-lg max-md:hidden"
        onClick={() => setOpen(true)}
      >
        Réglages
      </button>
    );

  return (
    <aside
      aria-label="Réglages"
      className="fixed right-4 bottom-4 z-10 max-md:hidden max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs text-black shadow-lg"
    >
      <div className="flex gap-3">
        <button
          type="button"
          aria-expanded
          aria-label="Réduire les réglages"
          className="order-last ml-auto"
          onClick={() => setOpen(false)}
        >
          —
        </button>
        <button type="button" className="underline" onClick={copy}>
          {copied ? "Copié" : "Copier"}
        </button>
        <button type="button" className="underline" onClick={reset}>
          Réinitialiser
        </button>
      </div>

      <Part title="Montée">
        <Section title="Transition">
          {r("rise", "Défilement jusqu’au blanc (écrans)", 0.2, 2, 0.05)}
          {r("ease", "Ease (0 = linéaire)", 0, 1, 0.05)}
          {r("band", "Épaisseur du dégradé (écran)", 0.1, 1.5, 0.05)}
        </Section>
        <Section title="Courbure">
          {r("bend", "Courbure au départ (crépuscule)", -1, 2, 0.05)}
          {r("bendEnd", "Courbure à la fin du défilement", -1, 2, 0.05)}
          {r("bendShape", "Forme (1 = pointe, 2 = arc, 6 = plateau)", 1, 6, 0.1)}
          {r("bendCenter", "Sommet : décalage horizontal (largeur)", -0.5, 0.5, 0.01)}
        </Section>
        <Section title="Colonnes et grille">
          {r("columns", "Colonnes : écart de hauteur (écran)", 0, 0.8, 0.01)}
          {r("column", "Largeur d’une colonne (carreaux)", 1, 40, 1)}
          {r("scatter", "Dispersion par carreau (écran)", 0, 0.6, 0.01)}
          {r("gridOut", "Grille effacée à (écrans de défilement)", 0.01, 0.5, 0.01)}
        </Section>
        <Section title="Dégradé">
          {rise.colors.map((c, i) => (
            <div key={i}>
              <Color label={`Couleur ${i + 1}`} value={c} onChange={(v) => setRise("colors", at(rise.colors, i, v))} />
              {i > 0 && i < rise.colors.length - 1 && (
                <Range
                  label="Position"
                  min={0}
                  max={1}
                  step={0.01}
                  value={rise.stops[i]}
                  onChange={(v) => setRise("stops", at(rise.stops, i, v))}
                />
              )}
            </div>
          ))}
        </Section>
        <Section title="Fond de page à la fin (mesh-light)">
          <Color label={`Papier ${rise.page}`} value={rise.page} onChange={(v) => setRise("page", v)} />
          {r("tail", "Arrivée du fond (hauteurs de dégradé)", 1, 2.5, 0.01)}
          {r("orbEnd", "Orbe devant le fond (0 = cachée)", 0, 1, 0.05)}
          {r("orbFuse", "Orbe fondue dans la lumière (0 = telle quelle)", 0, 1, 0.05)}
          {r("orbLens", "Bombement de la lumière dans l’orbe", 0, 1.5, 0.05)}
          {r("orbPull", "Lumière déformée autour de l’orbe (rayons)", 0, 1, 0.05)}
          {r("orbGlow", "Halo de l’orbe dans la lumière", 0, 2, 0.05)}
          {r("orbMerge", "Fusion de l’orbe avec la carte en verre (0 = non)", 0, 1.5, 0.05)}
          {r("orbGhost", "Autour d’une carte : orbe effacée (1 = seulement son contour)", 0, 1, 0.05)}
          {r("orbEdge", "Autour d’une carte : lumière du contour", 0, 1, 0.05)}
          {LIGHT_COLORS.map(([key, label]) => (
            <Color
              key={key}
              label={`${label} ${rise.light[key]}`}
              value={rise.light[key]}
              onChange={(v) => setLight(key, v)}
            />
          ))}
          {light("strength", "Intensité", 0, 1, 0.01)}
          {light("warmMix", "Part du chaud", 0, 1, 0.01)}
          {light("sharp", "Netteté du maillage", 0.6, 3, 0.05)}
          {light("reach", "Étendue", 0.1, 1.2, 0.01)}
          {light("scale", "Échelle", 0.3, 3, 0.05)}
          {light("warp", "Plis", 0, 2, 0.05)}
          {light("x", "Centre X (0 = gauche)", 0, 1, 0.01)}
          {light("y", "Centre Y (0 = bas)", 0, 1, 0.01)}
          {light("grain", "Grain", 0, 0.2, 0.005)}
          <p className="mt-3 font-semibold">Avec l’orbe</p>
          {light("follow", "Couleurs étirées vers l’orbe (part du trajet)", 0, 1, 0.01)}
          {light("lean", "Centre attiré par l’orbe (part du trajet)", 0, 1, 0.01)}
          {light("lag", "Retard sur l’orbe (s)", 0.1, 4, 0.05)}
          {light("back", "Au retour de l’orbe : flux inversé (0 = se rétracte)", 0, 1, 0.05)}
          {light("drift", "Dérive (0 = fixe)", 0, 1, 0.01)}
        </Section>
        <Section title="Orbe">
          {r("size", "Taille", 0.2, 1.6, 0.01)}
          {r("offsetX", "Décalage X", -1, 1, 0.01)}
          {r("offsetY", "Décalage Y", -1, 1, 0.01)}
          {r("windowPower", "Intensité fenêtre", 0, 6, 0.05)}
          {r("glow", "Glow", 0, 1.5, 0.01)}
        </Section>
        <Section title="Reflets de l’orbe">
          <p className="mt-3 font-semibold">Au départ</p>
          {r("reflect", "Reflet", 0, 3, 0.01)}
          {r("specular", "Spéculaire", 0, 4, 0.01)}
          <p className="mt-3 font-semibold">Une fois le blanc monté</p>
          {r("reflectEnd", "Reflet après défilement", 0, 3, 0.01)}
          {r("specularEnd", "Spéculaire après défilement", 0, 4, 0.01)}
        </Section>
        <Section title="Couleurs de l’orbe">
          {(["", "End"] as const).map((end) => (
            <div key={end}>
              <p className="mt-3 font-semibold">{end ? "Une fois le blanc monté" : "Au départ"}</p>
              {ORB_COLORS.map(([name, label]) => {
                const key = `${name}${end}` as const;
                return (
                  <Color
                    key={key}
                    label={`${label} ${rise[key]}`}
                    value={rise[key]}
                    onChange={(v) => setRise(key, v)}
                  />
                );
              })}
            </div>
          ))}
          {r("warmPower", "Intensité néon chaud", 0, 6, 0.05)}
        </Section>
        <Section title="Mosaïque">
          {r("tiles", "Densité au départ : carreaux sur la hauteur (0 = off)", 0, 200, 1)}
          {r("tilesEnd", "Densité une fois le blanc monté", 1, 200, 1)}
        </Section>
        <Section title="Verre">
          {r("opacity", "Opacité teinte", 0, 1, 0.01)}
          {r("blur", "Flou", 0, 6, 0.1)}
          {r("mergedThick", "Une avec l’orbe : biseau (px), halo deux fois plus large", 0, 60, 1)}
          {r("mergedEdge", "Une avec l’orbe : intensité du halo extérieur", 0, 1, 0.05)}
          {r("mergedRim", "Une avec l’orbe : liseré", 0, 1, 0.05)}
          {r("mergedOpacity", "Une avec l’orbe : opacité teinte", 0, 1, 0.01)}
        </Section>
      </Part>

      <Part title="Schémas sous le texte">
        {buttons(
          SCHEMA_PRESETS.map(([name]) => name),
          (i) => set("schemas", { ...schemas, ...SCHEMA_PRESETS[i][1] }),
        )}
        <Section title="Grille">
          {s("per", "Définition : carreaux par case", 1, 6, 1)}
          {s("width", "Largeur (carreaux)", 16, 200, 1)}
          {s("height", "Hauteur (carreaux)", 8, 80, 1)}
          {s("gap", "Écart sous le texte (px)", 0, 400, 1)}
        </Section>
        <Section title="Cases">
          {s("fill", "Taille dans la case", 0.2, 1, 0.01)}
          {s("round", "Arrondi (0 = carré, 1 = pastille)", 0, 1, 0.01)}
          {s("gain", "Luminosité", 0.1, 1.6, 0.01)}
          {s("glow", "Halo", 0, 2.5, 0.05)}
          {s("line", "Liseré des carreaux", 0, 1.5, 0.05)}
          {s("off", "Cases éteintes", 0, 0.15, 0.002)}
          {s("grain", "Grain", 0, 0.3, 0.005)}
        </Section>
        <Section title="Scènes">
          {buttons(["Tour à tour", ...SCENES], (i) => set("schemas", { ...schemas, pin: i - 1 }), schemas.pin + 1)}
          {schemas.colors.map((c, i) => (
            <Color
              key={i}
              label={`${SCENES[i]} ${c}`}
              value={c}
              onChange={(v) => set("schemas", { ...schemas, colors: at(schemas.colors, i, v) })}
            />
          ))}
        </Section>
        <Section title="Mouvement">
          {s("speed", "Vitesse (0 = figé)", 0, 4, 0.05)}
          {s("stay", "Durée d’une scène (s)", 1, 20, 0.5)}
          {s("swap", "Durée du passage (s)", 0.05, 4, 0.05)}
          {buttons(DISSOLVES, (i) => set("schemas", { ...schemas, dissolve: i }), schemas.dissolve)}
          {s("track", "Colonne sous la souris", 0, 1, 0.05)}
        </Section>
      </Part>

      <Part title="Orbite autour du verre">
        <p className="mt-1 text-black/60">
          Passé le hero, l’orbe rejoint la carte survolée et reprend sa forme du côté où la souris sort.
        </p>
        <Section title="Orbite">
          {o("on", "Active (0 = l’orbe reste à sa place)", 0, 1, 1)}
          {o("from", "Départ du hero (écrans de défilement)", 0, 1.5, 0.05)}
          {o("size", "Diamètre (part du petit côté de la carte)", 0.2, 1.6, 0.05)}
          {o("radius", "Rayon (1 = sur les bords de la carte)", 0, 1.6, 0.05)}
          {o("period", "Durée d’un tour (s, 0 = immobile)", 0, 60, 1)}
          {o("wrap", "Au survol, prend la forme de la carte (0 = non)", 0, 1, 1)}
          {o("merge", "Ne fait qu’un avec la carte à moins de (part du petit côté)", 0.02, 1, 0.01)}
          {o("pull", "Sans englober : vient du côté de la souris (0 = non)", 0, 1, 0.05)}
          {o("ease", "Temps de trajet (s)", 0.2, 3, 0.05)}
        </Section>
      </Part>

      <Part title="Souris">
        <p className="mt-1 text-black/60">Bougez la souris sur la page ; tout est à 0 = effet coupé.</p>
        {buttons(
          POINTER_PRESETS.map(([name]) => name),
          (i) => set("pointer", POINTER_PRESETS[i][1]),
        )}
        <Section title="Regard">{p("follow", "Tourne vers la souris (rad)", 0, 1.5, 0.01)}</Section>
        <Section title="Parallaxe">{p("parallax", "Suit la souris (< 0 = la fuit)", -0.15, 0.15, 0.005)}</Section>
        <Section title="Lumière">{p("lightFollow", "Fenêtre côté souris (< 0 = opposé)", -1, 1, 0.05)}</Section>
        <Section title="Survol">
          {p("swell", "Gonfle (< 0 = rétrécit)", -0.3, 0.2, 0.005)}
          {p("shine", "Glow en plus", 0, 1.5, 0.05)}
          {p("reach", "Portée hors de la boule (rayons)", 0, 2, 0.05)}
        </Section>
        <Section title="Caresse">{p("brush", "Adhérence au passage", 0, 1, 0.05)}</Section>
        <Section title="Cupules">
          {p("hoverDimples", "Nombre en plus de celles de l’orbe (32 au total max)", -16, 32, 1)}
          {p("hoverDimpleSize", "Taille (rayons)", 0.05, 1, 0.01)}
          {p("dimpleVary", "Écart de taille entre elles", 0, 0.75, 0.005)}
          {p("dimpleBack", "Derrière la boule, verrouillées (aqua)", 0, 1, 0.05)}
          {p("dimpleGather", "Regroupées au centre de l’arrière (0 = tout l’arrière)", 0, 3, 0.05)}
          {p("dimpleMove", "Déplacement au mouvement", 0, 3, 0.05)}
          {p("dimpleInertia", "Inertie à l’arrêt de la souris (s)", 0, 3, 0.05)}
          {p("dimpleDrift", "Dérive toute seule (rad/s, 0 = non)", 0, 1.5, 0.01)}
          {p("dimpleFree", "Partout sur l’écran (0 = près de la boule)", 0, 1, 0.05)}
        </Section>
        <Section title="Sortie de la souris">
          {p("hold", "Garde tout en place (1) ou revient au repos (0)", 0, 1, 1)}
        </Section>
        <Section title="Ressort">
          {p("ease", "Temps de réponse (s)", 0.05, 2, 0.05)}
          {p("bounce", "Rebond", 0, 1, 0.05)}
        </Section>
        <Section title="Mosaïque sous la souris">
          {buttons(
            GRID_PRESETS.map(([name]) => name),
            (i) => set("pointer", { ...pointer, ...GRID_OFF, ...GRID_PRESETS[i][1] }),
          )}
          {p("gridSpot", "Rayon du spot (part de la hauteur)", 0.02, 0.5, 0.01)}
          {p("gridTrail", "Traînée (s, 0 = aucune)", 0, 4, 0.05)}
          {p("gridFloor", "Partout, même sans souris", 0, 1, 0.05)}
          {p("gridLines", "Liseré en plus (< 0 = joints sombres)", -1, 3, 0.05)}
          {p("gridGlow", "Lumière sur les joints", 0, 2, 0.05)}
          <Color
            label="Couleur des joints"
            value={pointer.gridColor}
            onChange={(v) => set("pointer", { ...pointer, gridColor: v })}
          />
          {p("gridReveal", "Dé-pixellise (image nette)", 0, 1, 0.05)}
          {p("gridRelief", "Relief des carreaux", 0, 4, 0.1)}
          {p("gridSize", "Taille des carreaux (octaves ; > 0 = plus gros et poussés, < 0 = subdivisés)", -3, 1.6, 0.1)}
          {p("gridSpeed", "Vitesse pour l’effet entier (hauteurs/s, 0 = toujours)", 0, 6, 0.1)}
        </Section>
      </Part>
    </aside>
  );
}

// Fields

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t-2 border-black/25 pt-3">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="mt-3 border-t border-black/10 pt-2">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      {children}
    </details>
  );
}

export function Color(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-2 flex items-center justify-between">
      {props.label}
      <input type="color" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

export function Range(props: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="mt-2 block">
      {props.label} : {props.value}
      <input
        type="range"
        className="block w-full"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(+e.target.value)}
      />
    </label>
  );
}
