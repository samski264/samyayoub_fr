"use client";

import { useEffect, useRef, useState } from "react";
import {
  address,
  anchor,
  CHARTS,
  createLedger,
  defaults,
  THEMES,
  type Ledger,
  type LedgerSettings,
} from "@/app/lab/archive/_shared/ledger/renderer";
import { Color, Range, Section } from "@/components/webgl/controls/ControlPanel";

export default function LedgerLab() {
  const [settings, setSettings] = useState(defaults);
  const [guides, setGuides] = useState(true);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const current = useRef<HTMLSpanElement>(null);
  const ledger = useRef<Ledger | null>(null);

  useEffect(() => {
    // Created here rather than rendered by React: a remount must get a fresh canvas.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full touch-none";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.prepend(canvas);
    const r = createLedger(canvas, (w, range) => {
      w.forEach((v, i) => {
        const el = labels.current[i];
        if (el) el.style.opacity = String(0.25 + 0.75 * v);
      });
      const chart = CHARTS[w.indexOf(Math.max(...w))];
      if (current.current) current.current.textContent = range ? `${address(range)} · ${chart}` : chart;
    });
    if (!r) {
      canvas.remove();
      queueMicrotask(() => setFailed(true));
    }
    ledger.current = r;
    return () => {
      r?.destroy();
      canvas.remove();
      ledger.current = null;
    };
  }, []);

  useEffect(() => {
    ledger.current?.set(settings);
  }, [settings]);

  const update = <K extends keyof LedgerSettings>(key: K, value: LedgerSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const range = (key: keyof LedgerSettings, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={settings[key] as number}
      onChange={(v) => update(key, v)}
    />
  );
  const color = (key: keyof LedgerSettings, label: string) => (
    <Color label={label} value={settings[key] as string} onChange={(v) => update(key, v)} />
  );

  return (
    <div ref={root} className="relative h-dvh w-full flex-1 overflow-hidden" style={{ background: settings.paper }}>
      <header
        className="pointer-events-none absolute bottom-6 left-16 z-10 flex flex-col gap-1 px-3 py-2"
        style={{ color: settings.ink, background: settings.paper }}
      >
        <h1 className="font-light text-[33px] leading-[normal] tracking-[-2.64px]">Ledger</h1>
        <p className="font-normal text-[14px] leading-[1.3] tracking-[-0.28px] opacity-60">
          {failed
            ? "WebGL2 indisponible sur ce navigateur."
            : "Déplacez la souris : chaque zone de l’écran trace un autre graphique dans la feuille. Glissez pour sélectionner."}
        </p>
        <p className="font-mono text-[12px] opacity-80" aria-live="polite">
          <span ref={current}>{CHARTS[1]}</span>
        </p>
      </header>

      {guides && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {CHARTS.map((name, i) => {
            const [x, y] = anchor(i);
            return (
              <span
                key={name}
                ref={(el) => {
                  labels.current[i] = el;
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 px-1 font-mono text-[11px] tracking-wide uppercase"
                style={{
                  left: `${x * 100}%`,
                  top: `${y * 100}%`,
                  color: settings.paper,
                  background: settings.ink,
                  opacity: 0.25,
                }}
              >
                {name}
              </span>
            );
          })}
        </div>
      )}

      <aside
        aria-label="Réglages"
        className="fixed right-4 bottom-4 z-10 max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs shadow-lg"
      >
        <div className="flex gap-3">
          <button type="button" className="underline" onClick={() => setSettings(defaults)}>
            Réinitialiser
          </button>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
            Repères
          </label>
        </div>
        <div className="mt-2 flex gap-3">
          {THEMES.map(([name, theme]) => (
            <button key={name} type="button" className="underline" onClick={() => setSettings((s) => ({ ...s, ...theme }))}>
              {name}
            </button>
          ))}
        </div>

        <Section title="Feuille">
          {range("row", "Hauteur de ligne (px)", 12, 40, 1)}
          {range("ratio", "Largeur de cellule (lignes)", 1, 5, 0.1)}
          <label className="mt-2 flex items-center gap-1">
            <input type="checkbox" checked={!!settings.headers} onChange={(e) => update("headers", +e.target.checked)} />
            En-têtes A B C / 1 2 3
          </label>
          {range("density", "Cellules remplies", 0, 1, 0.01)}
          {range("digits", "Encre des chiffres hors graphique", 0, 1, 0.01)}
          {range("lines", "Encre du quadrillage", 0, 0.6, 0.01)}
        </Section>

        <Section title="Suivi">
          {range("rate", "Mises à jour par cellule (/s)", 0, 2, 0.01)}
          {range("flash", "Flash hausse / baisse", 0, 2, 0.05)}
          {range("tone", "Graphique en couleurs hausse / baisse", 0, 1, 0.05)}
        </Section>

        <Section title="Graphique">
          {range("size", "Taille", 0.3, 1, 0.01)}
          {range("quantize", "Par cellule (0 = tracé exact)", 0, 1, 0.05)}
          {range("dilate", "Cellules allumées tôt", 0, 2, 0.05)}
          {range("hatch", "Pas des hachures (px)", 2, 16, 0.5)}
          {range("weight", "Trait des hachures (px, ≥ pas × 0.7 = plein)", 0, 12, 0.1)}
          {range("outline", "Contour exact (px, 0 = aucun)", 0, 4, 0.05)}
          {range("morph", "Fondu entre zones", 0.04, 0.4, 0.01)}
          {range("snap", "Bascule nette", 0, 1, 0.05)}
          {range("ease", "Temps de réponse (s)", 0, 1.5, 0.01)}
        </Section>

        <Section title="Souris">
          {range("spot", "Rayon du spot (part de la hauteur)", 0.02, 0.4, 0.01)}
          {range("trail", "Traînée (s, 0 = aucune)", 0, 4, 0.05)}
          {range("reveal", "Subdivision (octaves)", 0, 4, 0.1)}
          {range("glow", "Teinte d’accent", 0, 2, 0.05)}
          {range("lift", "Chiffres révélés", 0, 1, 0.05)}
          {range("liftLines", "Quadrillage révélé", 0, 1, 0.05)}
        </Section>

        <Section title="Rendu">
          {color("paper", "Papier")}
          {color("ink", "Encre")}
          {color("accent", "Sélection")}
          {color("up", "Hausse")}
          {color("down", "Baisse")}
          {range("grain", "Grain", 0, 0.3, 0.005)}
          {range("dpr", "DPR max", 0.5, 3, 0.25)}
        </Section>
      </aside>
    </div>
  );
}
