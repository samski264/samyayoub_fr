"use client";

import "@fontsource/ibm-plex-sans/latin-600.css";
import { useRef, useState } from "react";
import Footer from "@/components/Footer";
import Card from "@/components/card/Card";
import { IMMATIS, STANDARD_PLUS, type CardProject } from "@/components/card/cards";
import { animatedPreviews } from "@/components/projectPreviews";
import { PageTransition } from "@/components/transition/ProjectTransition";
import GlassOrbit from "@/components/webgl/GlassOrbit";
import RisingScene from "@/components/webgl/RisingScene";
import SignalHero from "@/components/webgl/SignalHero";
import ControlPanel from "@/components/webgl/controls/ControlPanel";
import Controls, { useSettings } from "@/components/webgl/controls/Controls";
import home from "./home.module.css";
import styles from "./projects.module.css";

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

const PROJECTS: CardProject[] = [
  {
    title: "DDB",
    summary: "Multi-brand social creative production.",
    year: "2020",
    kind: "Work",
    href: "/ddb",
    image: "/images/home/ddb.webp",
  },
  {
    title: "NFC physical certification",
    summary: "standard + core certification system.",
    year: "2024",
    kind: "Lab",
    href: "/nfc",
    image: "/images/home/nfc_tag_exemple.png",
    preview: animatedPreviews.nfc,
  },
  {
    title: "Fondation Louis Vuitton",
    summary: "Real-time installation, student exhibition.",
    year: "2020",
    kind: "Lab",
    href: "/flv",
    image: "/images/home/flv.png",
    preview: animatedPreviews.flv,
  },
  {
    title: "Vision +",
    summary: "VR concept exploring attention as currency.",
    year: "2021",
    kind: "Lab",
    href: "/vision",
    image: "/images/home/com.Samy_3.png",
    preview: animatedPreviews.vision,
  },
];

/**
 * The / page of samy.pen: the rising hero, its introduction articulated line by line over schemas
 * drawn in the orb's mosaic (the line whose data they show is lit, its key words in the scene's
 * colour and bold, the others dimmed), then the projects, whose glass cards the orb turns around
 * once past the hero.
 */
function LabHome() {
  const { schemas, orbit } = useSettings();
  const [active, setActive] = useState(-1);
  const lines = useRef<(HTMLElement | null)[]>([]);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);

  const intro = (
    <div className={home.intro}>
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
      <div ref={setSlot} className={home.schemas} aria-hidden="true" />
    </div>
  );

  return (
    <RisingScene>
      {({ background, orb, scroll }) => (
        <div className={home.canvas}>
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
          <div className={styles.content}>
            <div className={styles.entries}>
              <div className={styles.heroRow}>
                <Card project={STANDARD_PLUS} variant="hero" />
              </div>
              <div className={styles.fullRow}>
                <Card project={IMMATIS} variant="full" />
              </div>
              <div className={styles.grid}>
                {PROJECTS.map((project) => (
                  <Card key={project.href} project={project} variant="medium" />
                ))}
              </div>
            </div>
            <Footer width={1280} />
          </div>
        </div>
      )}
    </RisingScene>
  );
}

export default function LabHomePage() {
  return (
    <PageTransition>
      <Controls>
        <LabHome />
        <ControlPanel />
      </Controls>
    </PageTransition>
  );
}
