"use client";

import { useRef, useState, type ReactNode } from "react";
import HomeLab from "../home-lab/HomeLab";
import { useSettings } from "@/components/webgl/controls/Controls";
import SignalHero from "@/components/webgl/SignalHero";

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

/**
 * The home lab's rising hero, its introduction articulated line by line over schemas drawn in the
 * orb's mosaic: the line whose data they show is lit, its key words in the scene's colour, the others dimmed.
 */
export default function HomeMatrix({ children }: { children: ReactNode }) {
  const { schemas } = useSettings();
  const [active, setActive] = useState(-1);
  const lines = useRef<(HTMLElement | null)[]>([]);
  return (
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
  );
}
