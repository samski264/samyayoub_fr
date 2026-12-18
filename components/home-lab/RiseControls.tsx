"use client";

import { memo, useState, type ReactNode } from "react";
import type { MeshLight } from "@/components/webgl/renderer";
import { Color, Range, Section } from "./controls";
import { allSettings } from "./allSettings";
import { DS } from "./palette";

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
  /** The arch once the rise is over: it goes from bend to this with the scroll. */
  bendEnd: number;
  /** Shape and top of the arch (see OrbSettings.bendShape, bendCenter). */
  bendShape: number;
  bendCenter: number;
  /**
   * The band comes tile by tile, as columns of a chart rising: how far apart the columns are along
   * it, and each tile from its column, in screen heights; then a column's width, in tiles
   * (see OrbSettings.groundTiles).
   */
  columns: number;
  scatter: number;
  column: number;
  /** Scroll, in screen heights, by which the mosaic's grid lines are gone. */
  gridOut: number;
  /** Band colours from black to the page's white, and their positions in the band (0..1). */
  colors: string[];
  stops: number[];
  /** The page's background, which the band ends in. */
  page: string;
  /** Where the band reaches that background, in band heights: a little after its last colour. */
  tail: number;
  /** The soft light that background gives way to, its paper (see OrbSettings.meshLight). */
  light: MeshLight;
  /** Share of the orb kept in front of that light: 0 = none, as in samy.pen. */
  orbEnd: number;
  /** How much the orb turns into that light once the rise is over (see OrbSettings.meshLightFuse). */
  orbFuse: number;
  /** Refraction of the light through it, stretch of the light around it, its glow in the light. */
  orbLens: number;
  orbPull: number;
  orbGlow: number;
  /** How much the orb melts into the glass card by it, as a share of its radius: 0 = not. */
  orbMerge: number;
  /** Around a card, how much of the orb gives way to its sharp outline, and that outline's light. */
  orbGhost: number;
  orbEdge: number;
  size: number;
  offsetX: number;
  offsetY: number;
  windowPower: number;
  glow: number;
  reflect: number;
  specular: number;
  reflectEnd: number;
  specularEnd: number;
  /**
   * The orb's colours (see OrbSettings): the window and strip lights it refracts, the room, its
   * glass, the screen. Before the scroll, then (…End) once the rise is over.
   */
  window: string;
  warm: string;
  ambient: string;
  tint: string;
  bg: string;
  windowEnd: string;
  warmEnd: string;
  ambientEnd: string;
  tintEnd: string;
  bgEnd: string;
  warmPower: number;
  /** Mosaic tiles per screen height before the scroll, and once the rise is over. */
  tiles: number;
  tilesEnd: number;
  /** Glass tint opacity and blur. */
  opacity: number;
  blur: number;
  /**
   * A card the orb has become one with: its bevel, the orb's outer halo, its rim and tint
   * opacity (see GlassSettings.mergedThick).
   */
  mergedThick: number;
  mergedEdge: number;
  mergedRim: number;
  mergedOpacity: number;
};

export const RISE: Rise = {
  rise: 0.7,
  ease: 1,
  band: 0.5,
  bend: 0.15,
  bendEnd: 0,
  bendShape: 6,
  bendCenter: 0,
  columns: 0,
  scatter: 0.14,
  column: 6,
  gridOut: 0.08,
  colors: ["#000000", "#000000", "#1a1fc4", "#ffffff", "#ffffff"],
  stops: [0, 0.69, 0.47, 1, 1],
  page: DS.bgLight,
  tail: 1.06,
  // mesh-light.glsl on the glass-canvas of "/lab (scrolled, fond blanc)" in samy.pen.
  light: {
    tint: "#6188ff",
    cold: DS.accentBlue,
    shade: "#9697b3",
    light: "#cfd9ff",
    warm: DS.accent,
    strength: 0.8,
    warmMix: 0.15,
    sharp: 1.6,
    reach: 0.27,
    scale: 1,
    warp: 1,
    x: 0.84,
    y: 0.16,
    grain: 0.03,
    // Drawn to the orb rather than still, as in samy.pen: it reaches out to the orb as it turns.
    follow: 0.55,
    lean: 0.2,
    lag: 1.4,
    // And as the orb comes back, the light flows back from it.
    back: 1,
    drift: 0.5,
  },
  orbEnd: 1,
  orbFuse: 1,
  orbLens: 0.4,
  orbPull: 0.25,
  orbGlow: 0.3,
  orbMerge: 0.6,
  orbGhost: 1,
  orbEdge: 0.25,
  size: 0.57,
  offsetX: -0.31,
  offsetY: 0.05,
  windowPower: 3.55,
  glow: 0.46,
  reflect: 0.54,
  specular: 0.5,
  reflectEnd: 0.6,
  specularEnd: 0.4,
  window: DS.orbBlue,
  warm: DS.orbWarm,
  ambient: "#141414",
  tint: "#171717",
  bg: DS.bgDark,
  windowEnd: DS.orbBlue,
  warmEnd: DS.orbWarm,
  // The end as in "/lab (scrolled, fond blanc)" of samy.pen, with ORB_END in HomeLab.
  ambientEnd: "#ffffff",
  tintEnd: "#6188ff",
  bgEnd: "#a6a6a6",
  warmPower: 2.5,
  tiles: 200,
  tilesEnd: 180,
  // The DS glass tint: white at 18 %.
  opacity: 0.18,
  blur: 2.5,
  mergedThick: 22,
  mergedEdge: 0.35,
  mergedRim: 0.7,
  mergedOpacity: 0.1,
};

// The orb's colours, in the panel's order.
export const ORB_COLORS = [
  ["window", "Fenêtre (lumière principale)"],
  ["warm", "Néon chaud (liseré)"],
  ["ambient", "Ambiance et halo"],
  ["tint", "Teinte du verre"],
  ["bg", "Fond"],
] as const;

type Props = {
  value: Rise;
  defaults: Rise;
  onChange: (v: Rise) => void;
  /** More settings, after these. */
  children?: ReactNode;
};

// Memoized: the page around it re-renders on every scroll frame.
export default memo(function RiseControls({
  value,
  defaults,
  onChange,
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedHex, setCopiedHex] = useState(false);
  const set = <K extends keyof Rise>(key: K, v: Rise[K]) =>
    onChange({ ...value, [key]: v });
  const range = (
    key: keyof Rise,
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
      value={value[key] as number}
      onChange={(v) => set(key, v)}
    />
  );
  const at = <T,>(list: T[], i: number, v: T) =>
    list.map((x, j) => (j == i ? v : x));
  const setLight = <K extends keyof MeshLight>(key: K, v: MeshLight[K]) =>
    set("light", { ...value.light, [key]: v });
  const lightRange = (
    key: keyof MeshLight,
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
      value={value.light[key] as number}
      onChange={(v) => setLight(key, v)}
    />
  );

  const copy = async () => {
    // Everything the panel holds: the rise's settings, then each other group under its name.
    await navigator.clipboard.writeText(
      JSON.stringify({ ...value, ...Object.fromEntries(allSettings) }, null, 2),
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const copyHex = async () => {
    const list = (end: "" | "End") =>
      ORB_COLORS.map(
        ([key]) => `${key}${end}: "${value[`${key}${end}`]}",`,
      ).join("\n");
    await navigator.clipboard.writeText(`${list("")}\n\n${list("End")}`);
    setCopiedHex(true);
    setTimeout(() => setCopiedHex(false), 1500);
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
          {copied ? "Copié" : "Copier TOUS les réglages"}
        </button>
        <button
          type="button"
          className="underline"
          onClick={() => onChange(defaults)}
        >
          Réinitialiser
        </button>
      </div>

      <Section title="Transition">
        {range("rise", "Défilement jusqu’au blanc (écrans)", 0.2, 2, 0.05)}
        {range("ease", "Ease (0 = linéaire)", 0, 1, 0.05)}
        {range("band", "Épaisseur du dégradé (écran)", 0.1, 1.5, 0.05)}
      </Section>

      <Section title="Courbure">
        {range("bend", "Courbure au départ (crépuscule)", -1, 2, 0.05)}
        {range("bendEnd", "Courbure à la fin du défilement", -1, 2, 0.05)}
        {range("bendShape", "Forme (1 = pointe, 2 = arc, 6 = plateau)", 1, 6, 0.1)}
        {range("bendCenter", "Sommet : décalage horizontal (largeur)", -0.5, 0.5, 0.01)}
      </Section>

      <Section title="Colonnes et grille">
        {range("columns", "Colonnes : écart de hauteur (écran)", 0, 0.8, 0.01)}
        {range("column", "Largeur d’une colonne (carreaux)", 1, 40, 1)}
        {range("scatter", "Dispersion par carreau (écran)", 0, 0.6, 0.01)}
        {range("gridOut", "Grille effacée à (écrans de défilement)", 0.01, 0.5, 0.01)}
      </Section>

      <Section title="Dégradé">
        {value.colors.map((c, i) => (
          <div key={i}>
            <Color
              label={`Couleur ${i + 1}`}
              value={c}
              onChange={(v) => set("colors", at(value.colors, i, v))}
            />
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

      <Section title="Fond de page à la fin (mesh-light)">
        <Color
          label={`Papier ${value.page}`}
          value={value.page}
          onChange={(v) => set("page", v)}
        />
        {range("tail", "Arrivée du fond (hauteurs de dégradé)", 1, 2.5, 0.01)}
        {range("orbEnd", "Orbe devant le fond (0 = cachée)", 0, 1, 0.05)}
        {range("orbFuse", "Orbe fondue dans la lumière (0 = telle quelle)", 0, 1, 0.05)}
        {range("orbLens", "Bombement de la lumière dans l’orbe", 0, 1.5, 0.05)}
        {range("orbPull", "Lumière déformée autour de l’orbe (rayons)", 0, 1, 0.05)}
        {range("orbGlow", "Halo de l’orbe dans la lumière", 0, 2, 0.05)}
        {range("orbMerge", "Fusion de l’orbe avec la carte en verre (0 = non)", 0, 1.5, 0.05)}
        {range("orbGhost", "Autour d’une carte : orbe effacée (1 = seulement son contour)", 0, 1, 0.05)}
        {range("orbEdge", "Autour d’une carte : lumière du contour", 0, 1, 0.05)}
        {(
          [
            ["tint", "Bleu de l’orbe"],
            ["cold", "Bleu profond"],
            ["shade", "Ombre"],
            ["light", "Clair"],
            ["warm", "Chaud"],
          ] as const
        ).map(([key, label]) => (
          <Color
            key={key}
            label={`${label} ${value.light[key]}`}
            value={value.light[key]}
            onChange={(v) => setLight(key, v)}
          />
        ))}
        {lightRange("strength", "Intensité", 0, 1, 0.01)}
        {lightRange("warmMix", "Part du chaud", 0, 1, 0.01)}
        {lightRange("sharp", "Netteté du maillage", 0.6, 3, 0.05)}
        {lightRange("reach", "Étendue", 0.1, 1.2, 0.01)}
        {lightRange("scale", "Échelle", 0.3, 3, 0.05)}
        {lightRange("warp", "Plis", 0, 2, 0.05)}
        {lightRange("x", "Centre X (0 = gauche)", 0, 1, 0.01)}
        {lightRange("y", "Centre Y (0 = bas)", 0, 1, 0.01)}
        {lightRange("grain", "Grain", 0, 0.2, 0.005)}
        <p className="mt-3 font-semibold">Avec l’orbe</p>
        {lightRange("follow", "Couleurs étirées vers l’orbe (part du trajet)", 0, 1, 0.01)}
        {lightRange("lean", "Centre attiré par l’orbe (part du trajet)", 0, 1, 0.01)}
        {lightRange("lag", "Retard sur l’orbe (s)", 0.1, 4, 0.05)}
        {lightRange("back", "Au retour de l’orbe : flux inversé (0 = se rétracte)", 0, 1, 0.05)}
        {lightRange("drift", "Dérive (0 = fixe)", 0, 1, 0.01)}
      </Section>

      <Section title="Orbe">
        {range("size", "Taille", 0.2, 1.6, 0.01)}
        {range("offsetX", "Décalage X", -1, 1, 0.01)}
        {range("offsetY", "Décalage Y", -1, 1, 0.01)}
        {range("windowPower", "Intensité fenêtre", 0, 6, 0.05)}
        {range("glow", "Glow", 0, 1.5, 0.01)}
      </Section>

      <Section title="Reflets de l’orbe">
        <p className="mt-3 font-semibold">Au départ</p>
        {range("reflect", "Reflet", 0, 3, 0.01)}
        {range("specular", "Spéculaire", 0, 4, 0.01)}
        <p className="mt-3 font-semibold">Une fois le blanc monté</p>
        {range("reflectEnd", "Reflet après défilement", 0, 3, 0.01)}
        {range("specularEnd", "Spéculaire après défilement", 0, 4, 0.01)}
      </Section>

      <Section title="Couleurs de l’orbe">
        <button type="button" className="mt-2 underline" onClick={copyHex}>
          {copiedHex ? "Copié" : "Copier les hex"}
        </button>
        {(["", "End"] as const).map((end) => (
          <div key={end}>
            <p className="mt-3 font-semibold">
              {end ? "Une fois le blanc monté" : "Au départ"}
            </p>
            {ORB_COLORS.map(([name, label]) => {
              const key = `${name}${end}` as const;
              return (
                <Color
                  key={key}
                  label={`${label} ${value[key]}`}
                  value={value[key]}
                  onChange={(v) => set(key, v)}
                />
              );
            })}
          </div>
        ))}
        {range("warmPower", "Intensité néon chaud", 0, 6, 0.05)}
      </Section>

      <Section title="Mosaïque">
        {range(
          "tiles",
          "Densité au départ : carreaux sur la hauteur (0 = off)",
          0,
          200,
          1,
        )}
        {range("tilesEnd", "Densité une fois le blanc monté", 1, 200, 1)}
      </Section>

      <Section title="Verre">
        {range("opacity", "Opacité teinte", 0, 1, 0.01)}
        {range("blur", "Flou", 0, 6, 0.1)}
        {range("mergedThick", "Une avec l’orbe : biseau (px), halo deux fois plus large", 0, 60, 1)}
        {range("mergedEdge", "Une avec l’orbe : intensité du halo extérieur", 0, 1, 0.05)}
        {range("mergedRim", "Une avec l’orbe : liseré", 0, 1, 0.05)}
        {range("mergedOpacity", "Une avec l’orbe : opacité teinte", 0, 1, 0.01)}
      </Section>
      {children}
    </aside>
  );
});
