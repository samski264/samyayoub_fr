import type { Metadata } from "next";
import PortfolioFooter from "@/components/home-lab/PortfolioFooter";
import PointerLab from "@/components/home-lab/PointerLab";
import ProjectEntryCard from "@/components/home-lab/ProjectEntryCard";
import { IMMATIS, STANDARD_PLUS, type PortfolioProject } from "@/components/home-lab/projects";
import { animatedPreviews } from "@/components/projectPreviews";
import { ProjectPage } from "@/components/ProjectTransition";
import Home from "./Home";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Lab — Accueil",
  robots: { index: false, follow: false },
};

const PROJECTS: PortfolioProject[] = [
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

/** The / page of samy.pen, with the pointer and schema settings of its hero in the lab's panel. */
export default function LabHomePage() {
  return (
    <ProjectPage>
      <PointerLab>
        <Home>
          <div className={styles.content}>
            <div className={styles.entries}>
              <div className={styles.heroRow}>
                <ProjectEntryCard project={STANDARD_PLUS} variant="hero" />
              </div>
              <div className={styles.fullRow}>
                <ProjectEntryCard project={IMMATIS} variant="full" />
              </div>
              <div className={styles.grid}>
                {PROJECTS.map((project) => (
                  <ProjectEntryCard key={project.href} project={project} variant="medium" />
                ))}
              </div>
            </div>
            <PortfolioFooter />
          </div>
        </Home>
      </PointerLab>
    </ProjectPage>
  );
}
