import { ProjectPart, ProjectTitle } from "@/components/transition/ProjectTransition";
import type { PortfolioProject } from "./projects";
import { KindLabel } from "@/components/label/KindLabel";
import { YearLabel } from "@/components/label/YearLabel";
import styles from "./portfolio.module.css";

/*
 * What the /lab card (ProjectEntryCard) and the project page's mini glass (ProjectGlassHeader) both
 * show, in the same markup: each text and tag is named after the project, so it rides from one to
 * the other (ProjectTransition).
 */

/** Title, summary, story, role and stack. */
export function CardBody({ project, heading: Heading = "h2" }: { project: PortfolioProject; heading?: "h1" | "h2" }) {
  const { title, summary, story, role, stack, transitionId: id } = project;
  return (
    <div className={styles.body}>
      <Heading className={styles.title}>
        <ProjectTitle id={id}>{title}</ProjectTitle>
      </Heading>
      <ProjectPart id={id} part="summary">
        <p className={styles.summary}>{summary}</p>
      </ProjectPart>
      {story && (
        <ProjectPart id={id} part="story">
          <p className={styles.story}>{story}</p>
        </ProjectPart>
      )}
      {role && (
        <ProjectPart id={id} part="role">
          <p className={styles.role}>{role}</p>
        </ProjectPart>
      )}
      {!!stack?.length && (
        <ProjectPart id={id} part="stack">
          <p className={styles.stack}>{stack.join(" · ")}</p>
        </ProjectPart>
      )}
    </div>
  );
}

/** Kind and year labels. */
export function CardTags({ project }: { project: PortfolioProject }) {
  const { kind, year, transitionId: id } = project;
  return (
    <div className={styles.tags}>
      <ProjectPart id={id} part="kind">
        <KindLabel kind={kind} />
      </ProjectPart>
      {year && (
        <ProjectPart id={id} part="year">
          <YearLabel year={year} />
        </ProjectPart>
      )}
    </div>
  );
}
