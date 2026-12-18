import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import GlassPanel from "@/components/glass/GlassPanel";
import LiveLed from "@/components/home-lab/LiveLed";
import PointerLab from "@/components/home-lab/PointerLab";
import { PROJECT_TRANSITION, ProjectCard, ProjectPage, ProjectTitle } from "@/components/ProjectTransition";
import { DS } from "@/components/home-lab/palette";
import Home from "./Home";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Lab — Accueil",
  robots: { index: false, follow: false },
};

type Project = {
  title: string;
  /** One or two lines under the title. */
  description: string;
  /** Only on the large cards. */
  year?: string;
  kind: "Startup" | "Side project" | "Work" | "Lab";
  href: string;
  image: string;
  /** Size in the 1872 px column of the design. */
  width: number;
  height: number;
  /** Id shared with the project page: on "Open" the card changes into its header card (ProjectTransition). */
  transitionId?: string;
};

// The projects' rows as in samy.pen, the first spaced wider than the others.
const ROWS: Project[][] = [
  [
    {
      title: "standard +",
      description: "Founder of a design + additive manufacturing startup. End to end shipped product.",
      year: "2023 – 2026",
      kind: "Startup",
      href: "/standard-plus",
      image: "/images/lab/std-cover.webp",
      width: 1164,
      height: 1110,
      transitionId: "standard-plus",
    },
    {
      title: "Immatis",
      description: "Reads a foreign car’s registration and gives the French administration’s verdict before you buy.",
      year: "2026",
      kind: "Side project",
      href: "/immatis",
      image: "/images/lab/immatis-moulins.png",
      width: 608,
      height: 1110,
      transitionId: "immatis",
    },
  ],
  [
    {
      title: "DDB",
      description: "Multi-brand social creative production. 2020",
      kind: "Work",
      href: "/ddb",
      image: "/images/home/ddb.webp",
      width: 924,
      height: 420,
    },
    {
      title: "NFC physical certification",
      description: "standard + core certification system. 2024",
      kind: "Lab",
      href: "/nfc",
      image: "/images/home/nfc_tag_exemple.png",
      width: 924,
      height: 620,
    },
  ],
  [
    {
      title: "Fondation Louis Vuitton",
      description: "Real-time installation, student exhibition. 2020",
      kind: "Lab",
      href: "/flv",
      image: "/images/home/flv.png",
      width: 608,
      height: 620,
    },
    {
      title: "Vision +",
      description: "VR concept exploring attention as currency. 2021",
      kind: "Lab",
      href: "/vision",
      image: "/images/home/com.Samy_3.png",
      width: 608,
      height: 620,
    },
  ],
];

const COLUMN = 1872;
const share = (n: number) => `${(n / COLUMN) * 100}%`;

/** Glass project card: the picture, then the title and its description, the year, the kind and the way in. */
function Card({ title, description, year, kind, href, image, width, height, transitionId }: Project) {
  return (
    <ProjectCard id={transitionId}>
      <GlassPanel
        className={styles.card}
        style={{ width: share(width), aspectRatio: `${width} / ${height}` }}
      >
        <div className={styles.picture}>
          <Image src={image} alt="" fill sizes={`${Math.round((width / 2376) * 100)}vw`} />
        </div>
        <div className={styles.footer}>
          <div className={styles.text}>
            <h2 className={styles.title}>
              <ProjectTitle id={transitionId}>{title}</ProjectTitle>
            </h2>
            <p className={styles.description}>{description}</p>
          </div>
          {/* Under the title when the card is too narrow for both. */}
          <div className={styles.actions}>
            {year && <p className={styles.year}>{year}</p>}
            <span className={styles.button}>
              <LiveLed glyph="disc" color={DS.signalRed} grid={11} />
              {kind}
            </span>
            <Link
              href={href}
              transitionTypes={transitionId ? [PROJECT_TRANSITION] : undefined}
              className={`${styles.button} ${styles.open}`}
            >
              <LiveLed glyph="arrow" color={DS.signalMint} grid={11} />
              Open
            </Link>
          </div>
        </div>
      </GlassPanel>
    </ProjectCard>
  );
}

/** The / page of samy.pen, with the pointer and schema settings of its hero in the lab's panel. */
export default function LabHomePage() {
  return (
    <ProjectPage>
      <PointerLab>
        <Home>
          <div className={styles.content}>
            <div className={styles.entries}>
              {ROWS.map((row, i) => (
                <div
                  key={i}
                  className={i == 0 ? `${styles.row} ${styles.first}` : styles.row}
                  style={{ columnGap: share(i == 0 ? 100 : 24) }}
                >
                  {row.map((project) => (
                    <Card key={project.title} {...project} />
                  ))}
                </div>
              ))}
            </div>
            <footer className={styles.siteFooter}>
              <p className={styles.callout}>Let’s do something new !</p>
              <div className={styles.meta}>
                <span>Samy Ayoub Fawaz</span>
                <div className={styles.links}>
                  <a href="https://www.linkedin.com/in/ayoubsamy/" target="_blank" rel="noopener noreferrer">
                    Linkedin
                  </a>
                  <a href="https://github.com/samski264" target="_blank" rel="noopener noreferrer">
                    Github
                  </a>
                  <a href="mailto:ayoubsamy26@gmail.com">ayoubsamy26@gmail.com</a>
                </div>
              </div>
            </footer>
          </div>
        </Home>
      </PointerLab>
    </ProjectPage>
  );
}
