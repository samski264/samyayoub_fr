"use client";

import { useEffect, useRef, useState } from "react";
import { createLens, lensDefaults, type Lens, type LensSettings } from "@/app/lab/archive/lens/lens";
import { GLYPHS } from "@/app/lab/archive/_shared/signal/renderer";
import { Color, Range, Section } from "@/components/webgl/tools/controls/fields";

const LAYOUTS = ["Grille", "Quinconce", "Anneaux"];

export default function LensLab() {
  const [settings, setSettings] = useState(lensDefaults);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLSpanElement>(null);
  const lens = useRef<Lens | null>(null);

  useEffect(() => {
    // Created here rather than rendered by React: a remount must get a fresh canvas.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full touch-none";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.prepend(canvas);
    const r = createLens(canvas, (w) => {
      if (current.current) current.current.textContent = GLYPHS[w.indexOf(Math.max(...w))][0];
    });
    if (!r) {
      canvas.remove();
      queueMicrotask(() => setFailed(true));
    }
    lens.current = r;
    return () => {
      r?.destroy();
      canvas.remove();
      lens.current = null;
    };
  }, []);

  useEffect(() => {
    lens.current?.set(settings);
  }, [settings]);

  const update = <K extends keyof LensSettings>(key: K, value: LensSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const range = (key: keyof LensSettings, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={settings[key] as number}
      onChange={(v) => update(key, v)}
    />
  );
  const color = (key: keyof LensSettings, label: string) => (
    <Color label={label} value={settings[key] as string} onChange={(v) => update(key, v)} />
  );

  return (
    <div ref={root} className="relative h-dvh w-full flex-1 overflow-hidden bg-black">
      <header className="pointer-events-none absolute top-6 left-6 z-10 flex flex-col gap-1 text-white">
        <h1 className="font-light text-[33px] leading-[normal] tracking-[-2.64px]">Lentille</h1>
        <p className="max-w-80 font-normal text-[14px] leading-[1.3] tracking-[-0.28px] text-white/50">
          {failed
            ? "WebGL2 indisponible sur ce navigateur."
            : "Promenez la boule sur le panneau : elle réveille les feux autour d’elle."}
        </p>
        <p className="font-mono text-[12px] text-white/80" aria-live="polite">
          <span ref={current}>{GLYPHS[4][0]}</span>
        </p>
      </header>

      <aside
        aria-label="Réglages"
        className="fixed right-4 bottom-4 z-10 max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs shadow-lg"
      >
        <div className="flex gap-3">
          <button type="button" className="underline" onClick={() => setOpen((o) => !o)}>
            {open ? "Replier" : "Réglages"}
          </button>
          {open && (
            <button type="button" className="underline" onClick={() => setSettings(lensDefaults)}>
              Réinitialiser
            </button>
          )}
        </div>

        {open && (
          <>
            <Section title="Panneau">
              <div className="mt-2 flex gap-3">
                {LAYOUTS.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    className={settings.layout == i ? "font-semibold" : "underline"}
                    onClick={() => update("layout", i)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {range("module", "Écart entre les feux", 0.15, 1.2, 0.01)}
              {range("cells", "LED par feu", 8, 48, 1)}
              {range("dot", "Diamètre des LED", 0.2, 1, 0.01)}
              {range("stroke", "Épaisseur du trait", 0.03, 0.2, 0.005)}
              {range("gain", "Luminosité", 0.5, 4, 0.05)}
              {range("glow", "Halo des LED", 0, 2, 0.05)}
              {range("idle", "Feux en veille", 0, 1, 0.01)}
              {range("off", "LED éteintes", 0, 0.3, 0.005)}
              {range("auto", "Changements par seconde", 0, 1, 0.01)}
            </Section>

            <Section title="Signal">
              {range("wake", "Portée de la boule", 0.05, 2, 0.01)}
              {range("morph", "Fondu entre zones", 0.04, 0.4, 0.01)}
              {range("snap", "Bascule nette", 0, 1, 0.05)}
            </Section>

            <Section title="Boule">
              {range("radius", "Rayon", 0.1, 1, 0.01)}
              {range("wall", "Distance au mur (rayons)", 1.05, 6, 0.05)}
              {range("ior", "Indice de réfraction", 1, 2.4, 0.01)}
              {range("dispersion", "Dispersion", 0, 0.4, 0.005)}
              {range("samples", "Échantillons du spectre", 1, 16, 1)}
              {range("absorb", "Absorption", 0, 2, 0.05)}
              {color("tint", "Teinte")}
              {range("reflect", "Reflet", 0, 3, 0.05)}
              {range("specular", "Spéculaire", 0, 4, 0.05)}
              {range("halo", "Halo", 0, 2, 0.05)}
              {range("rim", "Liseré coloré", 0, 2, 0.05)}
            </Section>

            <Section title="Studio">
              {range("light", "Fenêtre (deg)", -180, 180, 1)}
              {range("mullions", "Carreaux", 1, 14, 1)}
              {range("soft", "Douceur", 0, 1, 0.05)}
              {color("window", "Fenêtre")}
              {range("windowPower", "Intensité fenêtre", 0, 6, 0.1)}
              {color("warm", "Bande chaude")}
              {range("warmPower", "Intensité bande", 0, 8, 0.1)}
              {color("ambient", "Ambiance")}
            </Section>

            <Section title="Mouvement">
              {range("follow", "Temps de suivi (s)", 0, 2, 0.01)}
              {range("bounce", "Rebond", 0, 1, 0.05)}
            </Section>

            <Section title="Rendu">
              {range("exposure", "Exposition", 0.2, 4, 0.05)}
              {color("bg", "Fond")}
              {color("housing", "Boîtiers")}
              {range("grain", "Grain", 0, 0.3, 0.005)}
              {range("dpr", "DPR max", 0.5, 3, 0.25)}
            </Section>
          </>
        )}
      </aside>
    </div>
  );
}
