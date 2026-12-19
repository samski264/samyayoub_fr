"use client";

import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import HomeLab from "@/components/home-lab/HomeLab";
import {
  ExtraControls,
  useExtraControls,
} from "@/components/webgl/tools/controls/ExtraControls";
import SchemaControls from "@/components/webgl/tools/controls/SchemaControls";
import SignalHero, {
  SCHEMAS,
  type SchemaSettings,
} from "@/components/webgl/SignalHero";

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

const KEY = "home-schemas-1";

/** The schemas' settings kept in the browser, over the defaults; only the keys those still have. */
const load = (): SchemaSettings => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      ...SCHEMAS,
      ...Object.fromEntries(
        Object.entries(saved).filter(([k]) => k in SCHEMAS),
      ),
    };
  } catch {
    return SCHEMAS;
  }
};

const noop = () => () => {};

/**
 * The home lab's rising hero, its introduction articulated line by line over schemas drawn in the
 * orb's mosaic: the line whose data they show is lit, its key words in the scene's colour, the others dimmed.
 * Comes with the schemas' settings, in the page's panel, kept in the browser.
 */
export default function HomeMatrix({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(-1);
  // The server renders the defaults; once hydrated, the settings kept in the browser, then the edits.
  const client = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const saved = useMemo(() => (client ? load() : SCHEMAS), [client]);
  const [edited, setEdited] = useState<SchemaSettings | null>(null);
  const schemas = edited ?? saved;
  const setSchemas = (next: SchemaSettings) => {
    setEdited(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const lines = useRef<(HTMLElement | null)[]>([]);
  const more = useExtraControls();
  return (
    // The schemas' settings, before the ones the page was given, in the page's panel.
    <ExtraControls
      controls={
        <>
          <SchemaControls value={schemas} onChange={setSchemas} />
          {more}
        </>
      }
    >
      <HomeLab
        height={3318}
        rise
        hero={(orb, scroll) => (
          <SignalHero
            orb={orb}
            settings={schemas}
            onActive={setActive}
            lines={lines}
            scroll={scroll}
          />
        )}
        intro={LINES.map(([text, words], i) => {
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
                  className="absolute top-[1.35em] right-full mr-[10px] hidden font-mono text-[11px] leading-none tracking-normal whitespace-nowrap transition-colors duration-500 md:block"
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
                    style={{ color: on ? schemas.colors[i] : undefined }}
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
      >
        {children}
      </HomeLab>
    </ExtraControls>
  );
}
