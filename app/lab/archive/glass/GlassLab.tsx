"use client";

import { StrictMode, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Button from "@/components/Button";
import SecondaryButton from "@/components/SecondaryButton";
import GlassCanvas from "@/components/glass/GlassCanvas";
import GlassPanel from "@/components/glass/GlassPanel";
import { defaults, type GlassSettings } from "@/components/glass/renderer";
import { crystal, ice, type Orb, type OrbSettings } from "@/components/orb/renderer";
import OrbBackdrop from "@/components/orb/OrbBackdrop";

const IMAGES = [
  ["Champ de colza", "/landscapes/champ-colza.png"],
  ["Lac de montagne", "/landscapes/lac-montagne.png"],
  ["Moulins", "/landscapes/moulins.png"],
  ["Säntis", "/landscapes/saentis.png"],
  ["Fond du site", "/background.png"],
] as const;

// CSS custom properties on the root, as --glass-<key> (see glass.css).
const FX = {
  "rotate-x": 0,
  "rotate-y": 0,
  "rotate-z": 0,
  skew: 0,
  scale: 1,
  perspective: 300,
  "enter-y": 0,
  "enter-rotate": 0,
  "enter-scale": 0.2,
  "enter-fade": 1,
  "enter-end": 20,
};

const SETTINGS: GlassSettings = { ...defaults, source: "orb", image: IMAGES[2][1], speed: 1 };

const ORB_PRESETS = [
  ["Cristal", crystal],
  ["Glace", ice],
] as const;

// Shared with the orb lab (app/lab/archive/orb): tuning the ball on either page tunes it on both.
const ORB_KEY = "orb-lab-3";

const loadOrb = (): Partial<OrbSettings> => {
  try {
    return JSON.parse(localStorage.getItem(ORB_KEY) ?? "{}");
  } catch {
    return {};
  }
};

const KEY = "glass-lab";
const VERSION = 10;

type OrbKey<T> = { [K in keyof OrbSettings]: OrbSettings[K] extends T ? K : never }[keyof OrbSettings];
type NumKey = { [K in keyof GlassSettings]: GlassSettings[K] extends number ? K : never }[keyof GlassSettings];

type Saved = { v: number; settings: GlassSettings; fx: typeof FX; scrollAnim: boolean; scrollOut: boolean };

/** Keeps only the keys `base` still has, so removed settings don't linger in storage. */
const pick = <T extends object>(base: T, saved?: Partial<T>): T => ({
  ...base,
  ...Object.fromEntries(Object.entries(saved ?? {}).filter(([k]) => k in base)),
});

const load = (): Partial<Saved> => {
  try {
    const saved: Partial<Saved> = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const s: Partial<Record<string, unknown>> = saved.settings ?? {};
    // Before v2 the tint and its opacity were the pre-design-system defaults.
    if ((saved.v ?? 0) < 2) {
      delete s.tint;
      delete s.opacity;
    }
    // Before v5 the clouds were a day sky, tuned for another shader.
    if ((saved.v ?? 0) < 5) for (const k in s) if (/^(cloud|sky|star)/.test(k)) delete s[k];
    // Before v9 the clouds were 2D, then a first volumetric tuning: these changed meaning or default.
    if ((saved.v ?? 0) < 9) for (const k in s) if (/^cloud(?!Color|Shadow|Opacity|Wind|Parallax)/.test(k)) delete s[k];
    // Before v10 the background defaulted to the clouds; it is now the orb lab's ball.
    if ((saved.v ?? 0) < 10) delete s.source;
    return { ...saved, v: VERSION };
  } catch {
    return {};
  }
};

const noop = () => () => {};

// Design system type (ProjectHeader, home page).
const title = "font-light text-[33px] leading-[normal] tracking-[-2.64px]";
const heading = "font-light text-[39px] leading-[normal] tracking-[-0.78px] text-black";
const muted = "font-normal text-[16px] leading-[1.3] tracking-[-0.32px] text-justify text-[#afafaf]";
const body = "font-normal text-[16px] leading-[1.3] tracking-[-0.32px] text-justify text-black";
const card = "flex flex-col items-start gap-[23px] px-[40px] py-[24px]";

export default function GlassLab() {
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

function Lab({ saved }: { saved: Partial<Saved> | null }) {
  const [settings, setSettings] = useState(() => pick(SETTINGS, saved?.settings));
  const [orb, setOrb] = useState(() => pick(crystal, saved ? loadOrb() : undefined));
  const [stats, setStats] = useState<[number, number]>([0, 0]);
  const [scrollAnim, setScrollAnim] = useState(saved?.scrollAnim ?? true);
  const [scrollOut, setScrollOut] = useState(saved?.scrollOut ?? false);
  const [fx, setFx] = useState(() => pick(FX, saved?.fx));
  const [backdrop, setBackdrop] = useState<Orb | null>(null);
  // The version the state was migrated to, not VERSION: a page kept open across a hot reload
  // that bumps VERSION still holds unmigrated settings, so the next load must migrate them.
  const [version] = useState(() => saved?.v ?? 0);

  useEffect(() => {
    if (saved)
      localStorage.setItem(KEY, JSON.stringify({ v: version, settings, fx, scrollAnim, scrollOut } satisfies Saved));
  }, [saved, version, settings, fx, scrollAnim, scrollOut]);

  useEffect(() => {
    if (saved) localStorage.setItem(ORB_KEY, JSON.stringify(orb));
  }, [saved, orb]);

  const reset = () => {
    setSettings(SETTINGS);
    setFx(FX);
    setScrollAnim(true);
    setScrollOut(false);
  };

  const update = <K extends keyof GlassSettings>(key: K, value: GlassSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));
  const orbRange = (key: OrbKey<number>, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={orb[key]}
      onChange={(v) => setOrb((o) => ({ ...o, [key]: v }))}
    />
  );
  const orbColor = (key: OrbKey<string>, label: string) => (
    <Color label={label} value={orb[key]} onChange={(v) => setOrb((o) => ({ ...o, [key]: v }))} />
  );
  const num = (key: NumKey, label: string, min: number, max: number, step: number) => (
    <Range label={label} min={min} max={max} step={step} value={settings[key]} onChange={(v) => update(key, v)} />
  );
  const fxRange = (key: keyof typeof FX, label: string, min: number, max: number, step: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      step={step}
      value={fx[key]}
      onChange={(v) => setFx((f) => ({ ...f, [key]: v }))}
    />
  );

  // CSS mode mirrors the GLSL settings: the 9-tap kernel is ~2 texels of sigma at 1/4 resolution.
  const n = parseInt(settings.tint.slice(1), 16);
  const cssGlass = {
    "--glass-css-blur": `${(8 * settings.blur * Math.sqrt(settings.passes)) / settings.dpr}px`,
    "--glass-css-bg": `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${settings.opacity})`,
    ...Object.fromEntries(Object.entries(fx).map(([k, v]) => [`--glass-${k}`, v])),
  } as CSSProperties;

  return (
    <GlassCanvas
      lang="fr"
      settings={settings}
      backdrop={backdrop}
      onStats={(fps, ms) => setStats([fps, ms])}
      className={`w-full flex-1 ${settings.glass == "css" ? "glass-css" : ""} ${scrollAnim ? "glass-scroll" : ""} ${scrollOut ? "glass-scroll-out" : ""}`}
      style={cssGlass}
    >
      {settings.source == "orb" && <OrbBackdrop settings={orb} onOrb={setBackdrop} />}
      <main className="mx-auto flex min-h-[300lvh] w-full max-w-[1110px] flex-col gap-[40lvh] px-[15px] py-[12lvh]">
        <GlassPanel id="intro" className={`${card} w-full lg:w-[434px]`}>
          <div className="flex w-full items-center gap-[15px]">
            <h1 className={`${title} min-w-0 flex-1 break-words text-[#2da4ff]`}>Papier calque</h1>
            <span className="inline-flex h-[26px] w-[87px] shrink-0 items-center justify-center rounded-[43px] border border-[#e0e0e0] font-normal text-[8px] leading-none tracking-[-0.48px] text-black">
              Lab 2026
            </span>
          </div>
          <p className={`${muted} w-full`}>
            Un seul canvas WebGL2 dessine le fond et le verre. Le contenu reste du HTML : le texte se sélectionne et
            tout se parcourt au clavier.
          </p>
          <div className="flex w-full items-center gap-[23px]">
            <Button href="#notes">Aller aux notes</Button>
            <SecondaryButton href="/">Accueil</SecondaryButton>
          </div>
        </GlassPanel>

        <GlassPanel id="notes" className={`${card} w-full self-end lg:w-[320px]`}>
          <h2 className={heading}>Notes</h2>
          <p className={muted}>
            Passez la souris sur le verre : il suit le geste comme une matière épaisse, puis se calme.
          </p>
          <SecondaryButton href="#bandeau">Suite</SecondaryButton>
        </GlassPanel>

        <GlassPanel
          id="bandeau"
          className="flex w-full flex-col gap-[45px] self-center px-[40px] py-[40px] lg:w-[892px] lg:flex-row lg:gap-[118px]"
        >
          <p className="font-semibold text-[16px] leading-[1.3] tracking-[-0.32px] text-black lg:w-[187px] lg:shrink-0">
            Bandeau large
          </p>
          <div className="flex flex-col items-start gap-[23px]">
            <p className={body}>
              Toute la largeur du contenu, pour juger le flou sur une grande surface et la tenue au défilement rapide :
              le verre ne doit jamais se décaler par rapport à ce texte, même quand une frame arrive en retard.
            </p>
            <Button href="#fin">Dernier panneau</Button>
          </div>
        </GlassPanel>

        <GlassPanel id="fin" className={`${card} w-full self-center lg:w-[590px]`}>
          <h2 className={heading}>Fin de page</h2>
          <p className={muted}>
            Changez l’image du fond dans les réglages pour juger le verre sur une zone claire puis sur une zone sombre.
          </p>
          <div className="flex w-full items-center gap-[23px]">
            <Button href="#intro">Remonter</Button>
            <SecondaryButton href="/">Accueil</SecondaryButton>
          </div>
        </GlassPanel>
      </main>

      <aside
        aria-label="Réglages"
        className="fixed right-4 bottom-4 z-10 max-h-[calc(100dvh-2rem)] w-64 overflow-y-auto rounded-xl border border-black/15 bg-white p-4 font-mono text-xs shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <p aria-live="off">
            {stats[0].toFixed(0)} frames/s · {stats[1].toFixed(2)} ms/frame
          </p>
          <button type="button" className="underline" onClick={reset}>
            Réinitialiser
          </button>
        </div>

        <Section title="Orbe : forme">
          <div className="mt-2 flex gap-3">
            {ORB_PRESETS.map(([name, preset]) => (
              <button key={name} type="button" className="underline" onClick={() => setOrb(preset)}>
                {name}
              </button>
            ))}
          </div>
          {orbRange("size", "Taille", 0.2, 1.2, 0.01)}
          {orbRange("relief", "Relief (0 = sphère)", 0, 0.3, 0.005)}
          {orbRange("scale", "Fréquence du relief", 0.3, 4, 0.05)}
          {orbRange("creases", "Plis", 0, 1, 0.05)}
          {orbRange("octaves", "Détail (octaves)", 1, 6, 1)}
          {orbRange("dimples", "Cupules", 0, 16, 1)}
          {orbRange("dimpleSize", "Taille des cupules", 0.05, 1, 0.01)}
          {orbRange("flow", "Fonte (0 = figé)", 0, 0.5, 0.01)}
          {orbRange("spin", "Rotation (rad/s)", -1, 1, 0.01)}
        </Section>

        <Section title="Orbe : verre">
          {orbRange("ior", "Indice de réfraction", 1, 2.4, 0.01)}
          {orbRange("dispersion", "Dispersion", 0, 0.4, 0.005)}
          {orbRange("samples", "Échantillons du spectre", 3, 16, 1)}
          {orbRange("absorb", "Absorption", 0, 2, 0.05)}
          {orbColor("tint", "Teinte")}
          {orbRange("reflect", "Reflet", 0, 3, 0.05)}
          {orbRange("specular", "Spéculaire", 0, 4, 0.05)}
          {orbRange("halo", "Halo", 0, 2, 0.05)}
        </Section>

        <Section title="Orbe : studio">
          {orbRange("light", "Fenêtre (deg)", -180, 180, 1)}
          {orbRange("mullions", "Carreaux", 1, 14, 1)}
          {orbRange("soft", "Douceur", 0, 1, 0.05)}
          {orbColor("window", "Fenêtre")}
          {orbRange("windowPower", "Intensité fenêtre", 0, 6, 0.1)}
          {orbColor("warm", "Bande chaude")}
          {orbRange("warmPower", "Intensité bande", 0, 8, 0.1)}
          {orbColor("ambient", "Ambiance")}
          {orbColor("bg", "Fond")}
        </Section>

        <Section title="Orbe : flou et grain">
          {orbRange("blur", "Flou (% de l’écran)", 0, 6, 0.1)}
          {orbRange("passes", "Itérations du flou", 0, 4, 1)}
          {orbRange("blurMix", "Part floue", 0, 1, 0.05)}
          {orbRange("glow", "Glow", 0, 1.5, 0.05)}
          {orbRange("aberration", "Aberration", 0, 4, 0.1)}
          {orbRange("grain", "Grain", 0, 0.5, 0.01)}
          {orbRange("grainSize", "Taille du grain (px)", 1, 4, 0.25)}
        </Section>

        <Section title="Orbe : mosaïque">
          {orbRange("tiles", "Carreaux sur la hauteur (0 = off)", 0, 300, 1)}
          {orbRange("pixel", "Pixellisation", 0, 1, 0.05)}
          {orbRange("lines", "Liseré (< 0 = joints sombres)", -0.5, 1, 0.05)}
          {orbRange("tileRelief", "Relief des carreaux", 0, 3, 0.05)}
        </Section>

        <Section title="Orbe : rendu">
          {orbRange("exposure", "Exposition", 0.2, 4, 0.05)}
          {orbRange("res", "Résolution de la boule", 0.1, 1, 0.05)}
          {orbRange("dpr", "DPR max", 0.5, 3, 0.25)}
        </Section>

        <Section title="Liquide">
          <Range
            label="Intensité (0 = off)"
            min={0}
            max={5}
            step={0.1}
            value={settings.liquid}
            onChange={(v) => update("liquid", v)}
          />
          <Range
            label="Courbe vitesse (1 = linéaire)"
            min={0.5}
            max={3}
            step={0.1}
            value={settings.curve}
            onChange={(v) => update("curve", v)}
          />
          <Range
            label="Inertie (accélération)"
            min={0}
            max={3}
            step={0.1}
            value={settings.inertia}
            onChange={(v) => update("inertia", v)}
          />
          <Range
            label="Impact à l’entrée"
            min={0}
            max={3}
            step={0.1}
            value={settings.impact}
            onChange={(v) => update("impact", v)}
          />
          <Range
            label="Limite (px)"
            min={1}
            max={40}
            step={1}
            value={settings.limit}
            onChange={(v) => update("limit", v)}
          />
          <Range
            label="Ressort (Hz)"
            min={0.5}
            max={6}
            step={0.1}
            value={settings.spring}
            onChange={(v) => update("spring", v)}
          />
          <Range
            label="Amortissement"
            min={0.05}
            max={1}
            step={0.05}
            value={settings.damping}
            onChange={(v) => update("damping", v)}
          />
          <Range
            label="Matière"
            min={0}
            max={5}
            step={0.1}
            value={settings.matter}
            onChange={(v) => update("matter", v)}
          />
          <Range
            label="Épaisseur (px)"
            min={0}
            max={80}
            step={1}
            value={settings.thick}
            onChange={(v) => update("thick", v)}
          />
        </Section>

        <Section title="Transform">
          {fxRange("rotate-x", "Rotation X (deg)", -60, 60, 1)}
          {fxRange("rotate-y", "Rotation Y (deg)", -60, 60, 1)}
          {fxRange("rotate-z", "Rotation Z (deg)", -45, 45, 1)}
          {fxRange("skew", "Inclinaison (deg)", -30, 30, 1)}
          {fxRange("scale", "Échelle", 0.5, 1.5, 0.01)}
          {fxRange("perspective", "Perspective (px)", 300, 3000, 50)}
        </Section>

        <Section title="Apparition au scroll">
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" checked={scrollAnim} onChange={(e) => setScrollAnim(e.target.checked)} />
            Activée
          </label>
          <label className="mt-1 flex items-center gap-2">
            <input type="checkbox" checked={scrollOut} onChange={(e) => setScrollOut(e.target.checked)} />
            Animer aussi la sortie
          </label>
          {fxRange("enter-end", "Durée (% de la traversée)", 5, 60, 1)}
          {fxRange("enter-y", "Décalage (vh)", 0, 80, 1)}
          {fxRange("enter-rotate", "Rotation (deg)", -90, 90, 1)}
          {fxRange("enter-scale", "Réduction", 0, 0.9, 0.05)}
          {fxRange("enter-fade", "Fondu", 0, 1, 0.05)}
        </Section>

        <Section title="Verre">
          <div className="mt-2">
            {(
              [
                ["gl", "GLSL"],
                ["css", "CSS"],
                ["flat", "aplat"],
              ] as const
            ).map(([v, name]) => (
              <label key={v} className="mr-3">
                <input type="radio" name="glass" checked={settings.glass == v} onChange={() => update("glass", v)} />{" "}
                {name}
              </label>
            ))}
          </div>
          <Range label="Flou" min={0} max={4} step={0.25} value={settings.blur} onChange={(v) => update("blur", v)} />
          <Range
            label="Itérations"
            min={1}
            max={6}
            step={1}
            value={settings.passes}
            onChange={(v) => update("passes", v)}
          />
          <Range
            label="Opacité teinte"
            min={0}
            max={1}
            step={0.01}
            value={settings.opacity}
            onChange={(v) => update("opacity", v)}
          />
          <Color label="Teinte" value={settings.tint} onChange={(v) => update("tint", v)} />
          <Range label="Glow" min={0} max={2} step={0.05} value={settings.glow} onChange={(v) => update("glow", v)} />
          <Range
            label="Rayon du glow (px)"
            min={10}
            max={200}
            step={5}
            value={settings.glowSize}
            onChange={(v) => update("glowSize", v)}
          />
          <Range label="Grain" min={0} max={0.2} step={0.01} value={settings.grain} onChange={(v) => update("grain", v)} />
          <Range label="Liseré" min={0} max={1} step={0.05} value={settings.rim} onChange={(v) => update("rim", v)} />
        </Section>

        <Section title="Fond">
          <div className="mt-2">
            {(
              [
                ["shader", "bruit"],
                ["clouds", "nuages"],
                ["mesh", "mosaïque"],
                ["image", "image"],
                ["orb", "orbe"],
              ] as const
            ).map(([v, name]) => (
              <label key={v} className="mr-3">
                <input
                  type="radio"
                  name="source"
                  checked={settings.source == v}
                  onChange={() => update("source", v)}
                />{" "}
                {name}
              </label>
            ))}
          </div>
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
          <Range
            label="Vitesse (0 = fixe)"
            min={0}
            max={3}
            step={0.1}
            value={settings.speed}
            onChange={(v) => update("speed", v)}
          />
          <Range label="DPR max" min={0.5} max={3} step={0.25} value={settings.dpr} onChange={(v) => update("dpr", v)} />
        </Section>

        <Section title="Nuages">
          {num("cloudSize", "Taille des volutes", 0.5, 12, 0.1)}
          {num("cloudHeight", "Horizon (écran)", 0, 1, 0.01)}
          {num("cloudCover", "Couverture", 0, 1, 0.01)}
          {num("cloudDensity", "Densité", 2, 80, 1)}
          {num("cloudErosion", "Érosion des bords", 0, 1, 0.01)}
          {num("cloudThick", "Épaisseur de la couche", 0.2, 3, 0.05)}
          {num("cloudCam", "Altitude caméra (< 0 = dans la couche)", -0.5, 1.5, 0.01)}
          {num("cloudHaze", "Brume au loin", 0, 1, 0.01)}
          {num("cloudSteps", "Pas de marche (qualité)", 8, 64, 1)}
          {num("cloudRes", "Résolution des nuages", 0.25, 1, 0.05)}
          <Range
            label="Opacité"
            min={0}
            max={1}
            step={0.01}
            value={settings.cloudOpacity}
            onChange={(v) => update("cloudOpacity", v)}
          />
          <Range
            label="Fondu vers le bas"
            min={0}
            max={1}
            step={0.01}
            value={settings.cloudFade}
            onChange={(v) => update("cloudFade", v)}
          />
          <Range
            label="Direction du vent (deg)"
            min={-180}
            max={180}
            step={5}
            value={settings.cloudWind}
            onChange={(v) => update("cloudWind", v)}
          />
          {num("cloudVolume", "Absorption de la lumière (0 = plat)", 0, 4, 0.1)}
          {num("cloudSun", "Soleil (deg, < 90 = contre-jour)", 10, 170, 5)}
          <Range
            label="Parallaxe au scroll"
            min={0}
            max={1}
            step={0.05}
            value={settings.cloudParallax}
            onChange={(v) => update("cloudParallax", v)}
          />
          <Range label="Étoiles" min={0} max={1} step={0.01} value={settings.stars} onChange={(v) => update("stars", v)} />
          <Range
            label="Éclat des étoiles"
            min={0}
            max={2}
            step={0.05}
            value={settings.starBright}
            onChange={(v) => update("starBright", v)}
          />
          <Color label="Ciel en haut" value={settings.skyTop} onChange={(v) => update("skyTop", v)} />
          <Color label="Ciel au-dessus des nuages" value={settings.skyMid} onChange={(v) => update("skyMid", v)} />
          <Color label="Ciel sous les nuages" value={settings.skyBottom} onChange={(v) => update("skyBottom", v)} />
          <Color label="Nuages" value={settings.cloudColor} onChange={(v) => update("cloudColor", v)} />
          <Color label="Ombre des nuages" value={settings.cloudShadow} onChange={(v) => update("cloudShadow", v)} />
        </Section>

        <Section title="Mosaïque">
          <Range
            label="Carreaux sur la hauteur"
            min={4}
            max={400}
            step={1}
            value={settings.meshTiles}
            onChange={(v) => update("meshTiles", v)}
          />
          <Range
            label="Pixellisation"
            min={0}
            max={1}
            step={0.05}
            value={settings.meshPixel}
            onChange={(v) => update("meshPixel", v)}
          />
          <Range
            label="Liseré de la grille"
            min={0}
            max={0.5}
            step={0.01}
            value={settings.meshLines}
            onChange={(v) => update("meshLines", v)}
          />
          <Range
            label="Relief des carreaux"
            min={0}
            max={2}
            step={0.05}
            value={settings.meshRelief}
            onChange={(v) => update("meshRelief", v)}
          />
          <Range
            label="Taille du dégradé (hauteurs d’écran)"
            min={0.2}
            max={4}
            step={0.05}
            value={settings.meshScale}
            onChange={(v) => update("meshScale", v)}
          />
          <Range
            label="Contraste"
            min={0}
            max={1}
            step={0.01}
            value={settings.meshContrast}
            onChange={(v) => update("meshContrast", v)}
          />
          <Range
            label="Parallaxe au scroll"
            min={0}
            max={1}
            step={0.05}
            value={settings.meshParallax}
            onChange={(v) => update("meshParallax", v)}
          />
          <Range
            label="Vignette"
            min={0}
            max={1}
            step={0.05}
            value={settings.meshVignette}
            onChange={(v) => update("meshVignette", v)}
          />
          <Color label="Couleur A (fond)" value={settings.meshA} onChange={(v) => update("meshA", v)} />
          <Color label="Couleur B (lumière)" value={settings.meshB} onChange={(v) => update("meshB", v)} />
          <Color label="Couleur C (vague)" value={settings.meshC} onChange={(v) => update("meshC", v)} />
          <Color label="Couleur D (côté)" value={settings.meshD} onChange={(v) => update("meshD", v)} />
        </Section>
      </aside>
    </GlassCanvas>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="mt-3 border-t border-black/10 pt-2">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      {children}
    </details>
  );
}

function Color(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-2 flex items-center justify-between">
      {props.label}
      <input type="color" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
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
