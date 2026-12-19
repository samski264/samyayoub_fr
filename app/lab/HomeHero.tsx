"use client";

import "@fontsource/ibm-plex-sans/latin-600.css";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ExtraControls, useExtraControls } from "@/components/webgl/tools/controls/ExtraControls";
import OrbitControls from "@/components/webgl/tools/controls/OrbitControls";
import { RISE, type Rise } from "@/components/webgl/tools/controls/settings";
import SchemaControls from "@/components/webgl/tools/controls/SchemaControls";
import GlassOrbit, { ORBIT, type OrbitSettings } from "@/components/webgl/GlassOrbit";
import RisingScene from "@/components/webgl/RisingScene";
import SignalHero, { SCHEMAS, type SchemaSettings } from "@/components/webgl/SignalHero";
import styles from "./home.module.css";

// The introduction line by line, each with the words its scene of the panel stands for.
const LINES: [string, string[]][] = [
  [
    "I build software for the physical world: machines, chips and sensors.",
    ["machines", "chips", "sensors"],
  ],
  [
    "I work from product definition to production, with engineering rigor,",
    ["product definition", "production"],
  ],
  ["in small teams and with AI agents.", ["small teams", "AI agents"]],
];

// Renewed with the design system's colours, so those kept from before do not mask them.
const KEY = "home-schemas-2";
const ORBIT_KEY = "home-orbit-5";
const RISE_DEFAULTS: Rise = {
  ...RISE,
  rise: 0.55,
  ease: 0,
  band: 0.4,
  bendShape: 1,
  scatter: 0.02,
  column: 1,
  colors: ["#000000", "#04276c", "#1920f5", "#ffffff", "#ffffff"],
  stops: [0, 0.18, 0.35, 1, 1],
  tail: 1.16,
  orbEnd: 0.45,
  orbLens: 0.65,
  orbPull: 0,
  orbGlow: 1.05,
  orbMerge: 0.9,
  reflect: 0,
  specular: 0,
};

/** Settings kept in the browser under `key`, over the defaults; only the keys those still have. */
const load = <T extends object>(key: string, defaults: T): T => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    return {
      ...defaults,
      ...Object.fromEntries(
        Object.entries(saved).filter(([k]) => k in defaults),
      ),
    };
  } catch {
    return defaults;
  }
};

const noop = () => () => {};

/**
 * The / page of samy.pen: the rising hero, its introduction articulated line by line over schemas
 * drawn in the orb's mosaic (the line whose data they show is lit, its key words in the scene's
 * colour and bold, the others dimmed), then the projects given as children, whose glass cards the
 * orb turns around once past the hero.
 * Comes with the schemas' and the orbit's settings, in the page's panel, kept in the browser.
 */
export default function HomeHero({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(-1);
  // The server renders the defaults; once hydrated, the settings kept in the browser, then the edits.
  const client = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const saved = useMemo(() => (client ? load(KEY, SCHEMAS) : SCHEMAS), [client]);
  const savedOrbit = useMemo(
    () => (client ? load(ORBIT_KEY, ORBIT) : ORBIT),
    [client],
  );
  const [editedOrbit, setEditedOrbit] = useState<OrbitSettings | null>(null);
  const orbit = editedOrbit ?? savedOrbit;
  const setOrbit = (next: OrbitSettings) => {
    setEditedOrbit(next);
    localStorage.setItem(ORBIT_KEY, JSON.stringify(next));
  };
  const [edited, setEdited] = useState<SchemaSettings | null>(null);
  const schemas = edited ?? saved;
  const setSchemas = (next: SchemaSettings) => {
    setEdited(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const lines = useRef<(HTMLElement | null)[]>([]);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const more = useExtraControls();

  const intro = (
    <div className={styles.intro}>
      <h1>Product engineer for the physical world.</h1>
      <p>
        {LINES.map(([text, words], i) => {
          const on = active == i;
          return (
            <span
              key={i}
              ref={(el) => {
                lines.current[i] = el;
              }}
              className="relative block transition-colors duration-500"
              style={{
                color: active < 0 || on ? undefined : "rgb(255 255 255 / 0.4)",
              }}
            >
              {active >= 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-[1.35em] left-[calc(-32*var(--u))] hidden font-mono text-[11px] font-light leading-none tracking-normal whitespace-nowrap transition-colors duration-500 md:block"
                  style={{ color: on ? schemas.colors[i] : undefined }}
                >
                  {on ? "[●]" : "[ ]"}
                </span>
              )}
              {text.split(new RegExp(`(${words.join("|")})`)).map((part, k) =>
                words.includes(part) ? (
                  <span
                    key={k}
                    className="transition-colors duration-500"
                    style={
                      on
                        ? { color: schemas.colors[i], fontWeight: 600 }
                        : undefined
                    }
                  >
                    {part}
                  </span>
                ) : (
                  part
                ),
              )}
            </span>
          );
        })}
      </p>
      <div ref={setSlot} className={styles.schemas} aria-hidden="true" />
    </div>
  );

  return (
    <ExtraControls
      controls={
        <>
          <SchemaControls value={schemas} onChange={setSchemas} />
          <OrbitControls value={orbit} onChange={setOrbit} />
          {more}
        </>
      }
    >
      <RisingScene defaults={RISE_DEFAULTS}>
        {({ background, orb, scroll }) => (
          <div className={styles.canvas}>
            <header>
              {background}
              <SignalHero
                orb={orb}
                settings={schemas}
                onActive={setActive}
                lines={lines}
                scroll={scroll}
                slot={slot}
              />
              <GlassOrbit orb={orb} settings={orbit} />
              {intro}
            </header>
            {children}
          </div>
        )}
      </RisingScene>
    </ExtraControls>
  );
}
