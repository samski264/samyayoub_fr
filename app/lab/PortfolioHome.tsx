import PortfolioFooter from "@/components/webgl/portfolio/PortfolioFooter";
import PointerControls from "@/components/webgl/tools/controls/PointerControls";
import ProjectEntryCard from "@/components/webgl/portfolio/ProjectEntryCard";
import { IMMATIS, STANDARD_PLUS, type PortfolioProject } from "@/components/webgl/portfolio/projects";
import { animatedPreviews } from "@/components/projectPreviews";
import { ProjectPage } from "@/components/ProjectTransition";
import HomeHero from "./HomeHero";
import styles from "./projects.module.css";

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
export default function PortfolioHome() {
  return (
    <ProjectPage>
      <PointerControls>
        <HomeHero>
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
        </HomeHero>
      </PointerControls>
    </ProjectPage>
  );
}
