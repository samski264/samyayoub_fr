import { ProjectCard, ProjectPart } from "@/components/transition/ProjectTransition";
import { CardBody, CardTags } from "./ProjectCardParts";
import type { PortfolioProject } from "./projects";
import { LinkButton, SignalButton } from "@/components/button/SignalButton";
import styles from "./portfolio.module.css";

/**
 * Design system v2 → Project Card, header variant: the mini glass that heads a project page.
 * The /lab card without its picture, its texts and tags in the same places, and the page's links
 * for buttons: the first a Signal Button, the others Link Buttons. The /lab card changes into it.
 */
export default function ProjectGlassHeader({ project }: { project: PortfolioProject }) {
  const { title, links = [], transitionId } = project;
  const [main, ...more] = links;

  return (
    <ProjectCard id={transitionId}>
      <section className={`${styles.card} ${styles.header}`} data-project-variant="header">
        <div className={styles.info}>
          <CardBody project={project} heading="h1" />
          <div className={styles.headerFooter}>
            <CardTags project={project} />
            {main && (
              <div className={styles.actions}>
                <ProjectPart id={transitionId} part="action">
                  <SignalButton label={main.label} href={main.href} title={title} />
                </ProjectPart>
                {more.map((link) => (
                  <LinkButton key={link.href} {...link} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </ProjectCard>
  );
}
