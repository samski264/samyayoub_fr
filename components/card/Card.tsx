"use client";

import Image from "next/image";
import { useState } from "react";
import { ContextPanel } from "@/components/webgl/context/Context";
import { off } from "@/components/webgl/context/perf";
import { ProjectCard, ProjectPart, ProjectTitle } from "@/components/transition/ProjectTransition";
import type { CardProject } from "./cards";
import { KindLabel } from "@/components/label/KindLabel";
import { YearLabel } from "@/components/label/YearLabel";
import { LinkButton, SignalButton } from "@/components/button/SignalButton";
import styles from "./card.module.css";

/** The home's card layouts, and `header`: the mini glass that heads a project page. */
type Variant = "hero" | "full" | "medium" | "header";

// Widths of the media at the Pencil reference size, with a responsive source below it.
const imageSizes: Record<Exclude<Variant, "header">, string> = {
  hero: "(max-width: 767px) calc(100vw - 88px), (max-width: 1023px) calc(100vw - 144px), (max-width: 1375px) calc(100vw - 564px), 812px",
  full: "(max-width: 767px) calc(100vw - 88px), (max-width: 1375px) calc(100vw - 144px), 1232px",
  medium: "(max-width: 767px) calc(100vw - 88px), (max-width: 1375px) calc((100vw - 216px) / 2), 580px",
};

function HoverPreview({ src }: { src: string }) {
  const [ready, setReady] = useState(false);

  return (
    <div aria-hidden className={styles.preview} style={{ opacity: ready ? 1 : 0 }}>
      {src.endsWith(".gif") ? (
        <Image src={src} alt="" fill unoptimized loading="eager" onLoad={() => setReady(true)} />
      ) : (
        <video src={src} muted autoPlay loop playsInline onPlaying={() => setReady(true)} />
      )}
    </div>
  );
}

/*
 * The body and tags are the same markup on the card and the header: each text and tag is named
 * after the project, so it rides from one to the other (ProjectTransition).
 */

/** Title, summary, story, role and stack. */
function CardBody({ project, heading: Heading }: { project: CardProject; heading: "h1" | "h2" }) {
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
function CardTags({ project }: { project: CardProject }) {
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

/**
 * Design system v2 → Project Card. The variant controls the layout, not the project data.
 * A glass panel in every variant: inside a Context, that canvas draws its glass; outside one, as on
 * the project pages for now, the glass is CSS. The home card changes into the header: the header
 * is the card without its picture, and the page's links for buttons, the first a Signal Button.
 */
export default function Card({ project, variant }: { project: CardProject; variant: Variant }) {
  const { title, href, image, preview, links = [], transitionId } = project;
  const [hovered, setHovered] = useState(false);
  const header = variant === "header";
  const [main, ...more] = links;

  return (
    <ProjectCard id={transitionId}>
      <ContextPanel
        className={`${styles.card} ${styles[variant]}`}
        data-project-variant={variant}
        onPointerEnter={(event) => {
          if (header || !preview || event.pointerType === "touch" || off("preview")) return;
          setHovered(window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches);
        }}
        onPointerLeave={() => setHovered(false)}
      >
        {!header && (
          <div className={styles.picture}>
            {image && <Image src={image} alt="" fill sizes={imageSizes[variant]} />}
            {hovered && preview && <HoverPreview src={preview} />}
          </div>
        )}
        <div className={styles.info}>
          <CardBody project={project} heading={header ? "h1" : "h2"} />
          {header ? (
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
          ) : (
            <div className={styles.cardFooter}>
              <CardTags project={project} />
              <ProjectPart id={transitionId} part="action">
                <SignalButton label="Open" href={href} title={title} transition={!!transitionId} />
              </ProjectPart>
            </div>
          )}
        </div>
      </ContextPanel>
    </ProjectCard>
  );
}
