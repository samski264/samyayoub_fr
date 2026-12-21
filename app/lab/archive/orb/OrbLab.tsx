"use client";

import { StrictMode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createOrb, crystal, ice, type Orb, type OrbSettings } from "@/components/webgl/context/renderer";
import { Color, Range, Section } from "@/components/webgl/controls/ControlPanel";

// Bumped when the defaults change enough that old saved settings would hide them.
const KEY = "orb-lab-3";

const PRESETS = [
  ["Cristal", crystal],
  ["Glace", ice],
] as const;

/** Keeps only the keys `base` still has, so removed settings don't linger in storage. */
const pick = <T extends object>(base: T, saved?: Partial<T>): T => ({
  ...base,
  ...Object.fromEntries(Object.entries(saved ?? {}).filter(([k]) => k in base)),
});

const load = (): Partial<OrbSettings> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
};

const noop = () => () => {};

export default function OrbLab() {
  // The server renders the defaults; once hydrated, remount once with the saved settings.
  const client = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return (
    <StrictMode>
      <Lab key={client ? "client" : "server"} saved={client ? load() : null} />
    </StrictMode>
  );
}

function Lab({ saved }: { saved: Partial<OrbSettings> | null }) {
  const [settings, setSettings] = useState(() => pick(crystal, saved ?? undefined));
  const [stats, setStats] = useState<[number, number]>([0, 0]);
  const root = useRef<HTMLDivElement>(null);
  const orb = useRef<Orb | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (saved) localStorage.setItem(KEY, JSON.stringify(settings));
  }, [saved, settings]);

  useEffect(() => {
    // The canvas is created here, not rendered by React: a remount (Strict Mode)
    // must get a fresh canvas, since the previous one's context is released.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.prepend(canvas);
    const r = createOrb(canvas);
    if (!r) {
      canvas.remove();
      queueMicrotask(() => setFailed(true));
    }
    orb.current = r;
    const id = setInterval(() => {
      const [frames, cpu] = r ? r.stats() : [0, 0];
      setStats([frames, frames ? cpu / frames : 0]);
    }, 1000);
    return () => {
      clearInterval(id);
      r?.destroy();
      canvas.remove();
      orb.current = null;
    };
  }, []);

  useEffect(() => {
    orb.current?.set(settings);
  }, [settings]);

  const update = <K extends keyof OrbSettings>(key: K, value: OrbSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const range = (key: keyof OrbSettings, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={settings[key] as number}
      onChange={(v) => update(key, v)}
    />
  );
  const color = (key: keyof OrbSettings, label: string) => (
    <Color label={label} value={settings[key] as string} onChange={(v) => update(key, v)} />
  );

  return (
    <div ref={root} className="relative h-dvh w-full flex-1 overflow-hidden bg-black">
      <header className="pointer-events-none absolute top-6 left-6 z-10 flex flex-col gap-1 text-white">
        <h1 className="font-light text-[33px] leading-[normal] tracking-[-2.64px]">Orbe</h1>
        <p className="font-normal text-[14px] leading-[1.3] tracking-[-0.28px] text-white/50">
          {failed ? "WebGL2 indisponible sur ce navigateur." : "Glissez pour tourner la boule."}
        </p>
      </header>

      <aside
        aria-label="Réglages"
        className="fixed right-4 bottom-4 z-10 max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <p aria-live="off">
            {stats[0].toFixed(0)} frames/s · {stats[1].toFixed(2)} ms/frame
          </p>
        </div>
        <div className="mt-2 flex gap-3">
          {PRESETS.map(([name, preset]) => (
            <button key={name} type="button" className="underline" onClick={() => setSettings(preset)}>
              {name}
            </button>
          ))}
        </div>

        <Section title="Forme">
          {range("size", "Taille", 0.2, 1.2, 0.01)}
          {range("relief", "Relief (0 = sphère)", 0, 0.3, 0.005)}
          {range("scale", "Fréquence du relief", 0.3, 4, 0.05)}
          {range("creases", "Plis", 0, 1, 0.05)}
          {range("octaves", "Détail (octaves)", 1, 6, 1)}
          {range("dimples", "Cupules", 0, 16, 1)}
          {range("dimpleSize", "Taille des cupules", 0.05, 1, 0.01)}
          {range("flow", "Fonte (0 = figé)", 0, 0.5, 0.01)}
          {range("spin", "Rotation (rad/s)", -1, 1, 0.01)}
        </Section>

        <Section title="Verre">
          {range("ior", "Indice de réfraction", 1, 2.4, 0.01)}
          {range("dispersion", "Dispersion", 0, 0.4, 0.005)}
          {range("samples", "Échantillons du spectre", 3, 16, 1)}
          {range("absorb", "Absorption", 0, 2, 0.05)}
          {color("tint", "Teinte")}
          {range("reflect", "Reflet", 0, 3, 0.05)}
          {range("specular", "Spéculaire", 0, 4, 0.05)}
          {range("halo", "Halo", 0, 2, 0.05)}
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
          {color("bg", "Fond")}
        </Section>

        <Section title="Flou et grain">
          {range("blur", "Flou (% de l’écran)", 0, 6, 0.1)}
          {range("passes", "Itérations du flou", 0, 4, 1)}
          {range("blurMix", "Part floue", 0, 1, 0.05)}
          {range("glow", "Glow", 0, 1.5, 0.05)}
          {range("aberration", "Aberration", 0, 4, 0.1)}
          {range("grain", "Grain", 0, 0.5, 0.01)}
          {range("grainSize", "Taille du grain (px)", 1, 4, 0.25)}
        </Section>

        <Section title="Mosaïque">
          {range("tiles", "Carreaux sur la hauteur (0 = off)", 0, 300, 1)}
          {range("pixel", "Pixellisation", 0, 1, 0.05)}
          {range("lines", "Liseré (< 0 = joints sombres)", -0.5, 1, 0.05)}
          {range("tileRelief", "Relief des carreaux", 0, 3, 0.05)}
        </Section>

        <Section title="Rendu">
          {range("exposure", "Exposition", 0.2, 4, 0.05)}
          {range("res", "Résolution de la boule", 0.1, 1, 0.05)}
          {range("dpr", "DPR max", 0.5, 3, 0.25)}
        </Section>
      </aside>
    </div>
  );
}
