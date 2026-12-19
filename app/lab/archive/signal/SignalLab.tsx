"use client";

import { useEffect, useRef, useState } from "react";
import { anchor, createSignal, defaults, GLYPHS, type Signal, type SignalSettings } from "@/app/lab/archive/_shared/signal/renderer";
import { Color, Range, Section } from "@/components/webgl/tools/controls/fields";

const LAYOUTS = ["Grille", "Quinconce", "Anneaux"];

export default function SignalLab() {
  const [settings, setSettings] = useState(defaults);
  const [guides, setGuides] = useState(true);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const current = useRef<HTMLSpanElement>(null);
  const signal = useRef<Signal | null>(null);

  useEffect(() => {
    // Created here rather than rendered by React: a remount must get a fresh canvas.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full touch-none";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.prepend(canvas);
    const r = createSignal(canvas, (w) => {
      w.forEach((v, i) => {
        const el = labels.current[i];
        if (el) el.style.opacity = String(0.18 + 0.82 * v);
      });
      const top = w.indexOf(Math.max(...w));
      if (current.current) current.current.textContent = GLYPHS[top][0];
    });
    if (!r) {
      canvas.remove();
      queueMicrotask(() => setFailed(true));
    }
    signal.current = r;
    return () => {
      r?.destroy();
      canvas.remove();
      signal.current = null;
    };
  }, []);

  useEffect(() => {
    signal.current?.set(settings);
  }, [settings]);

  const update = <K extends keyof SignalSettings>(key: K, value: SignalSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const range = (key: keyof SignalSettings, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={settings[key] as number}
      onChange={(v) => update(key, v)}
    />
  );
  const color = (key: keyof SignalSettings, label: string) => (
    <Color label={label} value={settings[key] as string} onChange={(v) => update(key, v)} />
  );

  return (
    <div ref={root} className="relative h-dvh w-full flex-1 overflow-hidden bg-black">
      <header className="pointer-events-none absolute top-6 left-6 z-10 flex flex-col gap-1 text-white">
        <h1 className="font-light text-[33px] leading-[normal] tracking-[-2.64px]">Signal</h1>
        <p className="font-normal text-[14px] leading-[1.3] tracking-[-0.28px] text-white/50">
          {failed ? "WebGL2 indisponible sur ce navigateur." : "Déplacez la souris : chaque zone de l’écran allume un autre signal."}
        </p>
        <p className="font-mono text-[12px] text-white/80" aria-live="polite">
          <span ref={current}>{GLYPHS[4][0]}</span>
        </p>
      </header>

      {guides && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {GLYPHS.map(([name, hex], i) => {
            const [x, y] = anchor(i);
            return (
              <span
                key={name}
                ref={(el) => {
                  labels.current[i] = el;
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] tracking-wide uppercase"
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, color: hex, opacity: 0.18 }}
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

        <Section title="LED">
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
          {range("cells", "LED sur le diamètre", 12, 90, 1)}
          {range("dot", "Diamètre des LED", 0.2, 1, 0.01)}
          {range("gain", "Luminosité", 0.5, 3, 0.05)}
          {range("glow", "Halo des LED", 0, 2, 0.05)}
          {range("bloom", "Rayonnement", 0, 2, 0.05)}
          {range("off", "LED éteintes", 0, 0.3, 0.005)}
        </Section>

        <Section title="Forme">
          {range("size", "Taille du feu", 0.3, 1, 0.01)}
          {range("stroke", "Épaisseur du trait", 0.03, 0.2, 0.005)}
          {range("morph", "Fondu entre zones", 0.04, 0.4, 0.01)}
          {range("snap", "Bascule nette", 0, 1, 0.05)}
          {range("ease", "Temps de réponse (s)", 0, 1.5, 0.01)}
        </Section>

        <Section title="Rendu">
          {color("bg", "Fond")}
          {color("housing", "Boîtier")}
          {range("grain", "Grain", 0, 0.3, 0.005)}
          {range("dpr", "DPR max", 0.5, 3, 0.25)}
        </Section>
      </aside>
    </div>
  );
}
