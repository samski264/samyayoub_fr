"use client";

import { useCallback, useRef, useState } from "react";
import PivotCanvas, { status } from "@/app/lab/archive/_shared/pivot/PivotCanvas";
import { anchor, DATASETS, defaults, type Reading } from "@/app/lab/archive/_shared/pivot/renderer";
import PivotControls from "./PivotControls";

export default function PivotLab() {
  const [settings, setSettings] = useState(defaults);
  const [guides, setGuides] = useState(true);
  const [failed, setFailed] = useState(false);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const current = useRef<HTMLSpanElement>(null);

  const onFrame = useCallback((w: number[], reading: Reading | null) => {
    w.forEach((v, i) => {
      const el = labels.current[i];
      if (el) el.style.opacity = String(0.25 + 0.75 * v);
    });
    if (current.current) current.current.textContent = status(w, reading);
  }, []);
  const onFail = useCallback(() => setFailed(true), []);

  return (
    <PivotCanvas
      settings={settings}
      onFrame={onFrame}
      onFail={onFail}
      className="relative h-dvh w-full flex-1 overflow-hidden"
      style={{ background: settings.paper }}
    >
      <header
        className="pointer-events-none absolute bottom-6 left-16 z-10 flex flex-col gap-1 px-3 py-2"
        style={{ color: settings.ink, background: settings.paper }}
      >
        <h1 className="font-light text-[33px] leading-[normal] tracking-[-2.64px]">Pivot</h1>
        <p className="font-normal text-[14px] leading-[1.3] tracking-[-0.28px] opacity-60">
          {failed
            ? "WebGL2 indisponible sur ce navigateur."
            : "Déplacez la souris : chaque zone de l’écran charge un autre jeu de données, les barres se soulèvent et se fendent au passage. Glissez pour sélectionner."}
        </p>
        <p className="font-mono text-[12px] opacity-80" aria-live="polite">
          <span ref={current}>{DATASETS[1]}</span>
        </p>
      </header>

      {guides && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {DATASETS.map((name, i) => {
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

      <PivotControls value={settings} onChange={setSettings} initial={defaults}>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
          Repères
        </label>
      </PivotControls>
    </PivotCanvas>
  );
}
