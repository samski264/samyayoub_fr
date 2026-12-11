"use client";

import Link from "next/link";
import { StrictMode, useState } from "react";
import GlassCanvas from "@/components/glass/GlassCanvas";
import GlassPanel from "@/components/glass/GlassPanel";
import { defaults, type GlassSettings } from "@/components/glass/renderer";

const IMAGES = [
  ["Champ de colza", "/landscapes/champ-colza.png"],
  ["Lac de montagne", "/landscapes/lac-montagne.png"],
  ["Moulins", "/landscapes/moulins.png"],
  ["Säntis", "/landscapes/saentis.png"],
  ["Fond du site", "/background.png"],
] as const;

const link = "underline underline-offset-4 decoration-1 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2";
const button =
  "rounded-full border border-current px-4 py-1.5 text-sm hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2";

export default function GlassLab() {
  return (
    <StrictMode>
      <Lab />
    </StrictMode>
  );
}

function Lab() {
  const [settings, setSettings] = useState<GlassSettings>({ ...defaults, image: IMAGES[0][1] });
  const [stats, setStats] = useState<[number, number]>([0, 0]);
  const [read, setRead] = useState(false);

  const update = <K extends keyof GlassSettings>(key: K, value: GlassSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  return (
    <GlassCanvas
      lang="fr"
      settings={settings}
      onStats={(fps, ms) => setStats([fps, ms])}
      className="w-full flex-1"
    >
      <main className="mx-auto flex min-h-[300lvh] max-w-5xl flex-col gap-[40lvh] px-6 py-[12lvh]">
        <GlassPanel id="intro" className="max-w-2xl p-10">
          <h1 className="text-4xl font-medium tracking-tight">Papier calque sur fond GLSL</h1>
          <p className="mt-4 text-lg leading-relaxed">
            Le fond est dessiné dans un seul canvas WebGL2 qui suit le défilement. Les panneaux restent du HTML :
            le texte se sélectionne, les liens se suivent et tout se parcourt au clavier.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a className={link} href="#notes">
              Aller aux notes
            </a>
            <button type="button" className={button} aria-pressed={read} onClick={() => setRead(!read)}>
              {read ? "Lu" : "Marquer comme lu"}
            </button>
          </div>
        </GlassPanel>

        <GlassPanel id="notes" className="max-w-xs self-end p-6">
          <h2 className="text-xl font-medium">Notes</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Petit panneau aligné à droite, pour vérifier les coins et les bords quand il passe sur une zone claire.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a className={link} href="#bandeau">
              Suite
            </a>
            <button type="button" className={button} onClick={() => scrollTo({ top: 0 })}>
              Haut de page
            </button>
          </div>
        </GlassPanel>

        <GlassPanel id="bandeau" className="p-8">
          <h2 className="text-2xl font-medium">Bandeau large</h2>
          <p className="mt-3 max-w-3xl leading-relaxed">
            Toute la largeur du contenu, pour juger le flou sur une grande surface et la tenue au défilement rapide :
            le verre ne doit jamais se décaler par rapport à ce texte, même quand une frame arrive en retard.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <a className={link} href="#fin">
              Dernier panneau
            </a>
            <button type="button" className={button} onClick={() => scrollBy({ top: innerHeight })}>
              Descendre d’un écran
            </button>
          </div>
        </GlassPanel>

        <GlassPanel id="fin" className="max-w-md self-center p-8">
          <h2 className="text-2xl font-medium">Fin de page</h2>
          <p className="mt-3 leading-relaxed">
            Dernier panneau, de taille moyenne. Changez la source du fond dans les réglages pour vérifier le contraste
            sur l’image la plus claire et la plus sombre.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Link className={link} href="/">
              Accueil du site
            </Link>
            <button type="button" className={button} onClick={() => scrollTo({ top: 0 })}>
              Remonter
            </button>
          </div>
        </GlassPanel>
      </main>

      <aside
        aria-label="Réglages"
        className="fixed right-4 bottom-4 z-10 w-64 rounded-xl border border-black/15 bg-white p-4 font-mono text-xs shadow-lg"
      >
        <fieldset>
          <legend className="mb-1 font-semibold">Fond</legend>
          {(["shader", "image"] as const).map((v) => (
            <label key={v} className="mr-3">
              <input
                type="radio"
                name="source"
                checked={settings.source == v}
                onChange={() => update("source", v)}
              />{" "}
              {v}
            </label>
          ))}
        </fieldset>
        <label className="mt-2 block">
          Image
          <select
            className="mt-1 block w-full border border-black/20"
            value={settings.image}
            onChange={(e) => update("image", e.target.value)}
          >
            {IMAGES.map(([name, url]) => (
              <option key={url} value={url}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Range label="Vitesse" min={0} max={3} step={0.1} value={settings.speed} onChange={(v) => update("speed", v)} />
        <Range label="DPR max" min={0.5} max={3} step={0.25} value={settings.dpr} onChange={(v) => update("dpr", v)} />
        <p className="mt-3" aria-live="off">
          {stats[0].toFixed(0)} frames/s · {stats[1].toFixed(2)} ms/frame
        </p>
      </aside>
    </GlassCanvas>
  );
}

function Range(props: {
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
