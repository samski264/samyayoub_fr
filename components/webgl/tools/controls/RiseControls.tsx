"use client";

import { memo, useState, type ReactNode } from "react";
import type { MeshLight } from "@/components/webgl/context/renderer";
import { Color, Range, Section } from "./fields";
import { allSettings } from "./ExtraControls";
import { ORB_COLORS, type Rise } from "./settings";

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
