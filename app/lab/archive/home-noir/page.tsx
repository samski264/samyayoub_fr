import type { Metadata } from "next";
import Link from "next/link";
import LedGlyph, { type Glyph } from "@/components/webgl/LedGlyph";
import PenShader from "@/app/lab/archive/_shared/pen/PenShader";
import { readShader } from "@/app/lab/archive/_shared/pen/read-shader";
import styles from "./noir.module.css";

export const metadata: Metadata = {
  title: "Lab — Accueil, signal noir",
  robots: { index: false, follow: false },
};

// Centred, unlike the orb of the other home labs.
const ORB = {
  u_ambient: "#141414",
  u_bg: "#000000",
  u_size: 0.776,
  u_window: "#598eff",
  u_windowPower: 3.55,
  u_glow: 0.46,
  u_creases: 1,
  u_scale: 3.575,
  u_relief: 0,
};

const NAV = [
  ["Work", "#work"],
  ["Lab", "/lab/archive/orb"],
  ["About", "/about"],
] as const;

const WORK: { title: string; description: string; year: string; href: string; glyph: Glyph; color: string }[] = [
  {
    title: "standard +",
    description: "Founder of a design + additive manufacturing startup. End-to-end shipped product.",
    year: "2023 – 2026",
    href: "/standard-plus",
    glyph: "plus",
    color: "#6f7bff",
  },
  {
    title: "Immatis",
    description: "Reads a foreign car’s registration and gives the French administration’s verdict before you buy.",
    year: "2026",
    href: "/immatis",
    glyph: "arrow",
    color: "#46f0cf",
  },
  {
    title: "DDB",
    description: "Multi-brand social creative production.",
    year: "2020",
    href: "/ddb",
    glyph: "disc",
    color: "#ffb020",
  },
];

export default function HomeNoirPage() {
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        {/* Still but heavy: drawn once, spread over 8 frames. */}
        <PenShader source={readShader("orb-mosaic.glsl")} uniforms={ORB} dpr={1} bands={8} className={styles.orb} />
        <nav className={styles.nav}>
          <Link href="/" className={styles.name}>
            Samy
          </Link>
          {NAV.map(([label, href]) => (
            <Link key={label} href={href} className={styles.navLink}>
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <section className={styles.intro}>
        <h1 className={styles.headline}>{"I’m Samy, a\nproduct engineer."}</h1>
        <div className={styles.pitchColumn}>
          <p className={styles.pitch}>
            I build software for the physical world: machines, chips and sensors. From product definition to
            production, with engineering rigor, in small teams and with AI agents.
          </p>
          <div className={styles.actions}>
            <Link href="#work" className={styles.primary}>
              See the work
            </Link>
            <Link href="/about" className={styles.secondary}>
              About me
            </Link>
          </div>
        </div>
      </section>

      <section id="work" className={styles.work} aria-label="Work">
        {WORK.map((p) => (
          <Link key={p.title} href={p.href} className={styles.row}>
            <LedGlyph glyph={p.glyph} color={p.color} grid={13} className={styles.signal} />
            <h2 className={styles.rowTitle}>{p.title}</h2>
            <p className={styles.rowDescription}>{p.description}</p>
            <p className={styles.rowYear}>{p.year}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
