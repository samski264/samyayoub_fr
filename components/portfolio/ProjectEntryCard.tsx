"use client";

import Image from "next/image";
import { useState } from "react";
import { ContextPanel } from "@/components/webgl/context/Context";
import { ProjectCard, ProjectPart } from "@/components/transition/ProjectTransition";
import { CardBody, CardTags } from "./ProjectCardParts";
import type { PortfolioProject } from "./projects";
import { SignalButton } from "@/components/button/SignalButton";
import styles from "./portfolio.module.css";

type Variant = "hero" | "full" | "medium";

// Widths of the media at the Pencil reference size, with a responsive source below it.
const imageSizes: Record<Variant, string> = {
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

/** Design system v2 → Project Card. The variant controls the layout, not the project data. */
export default function ProjectEntryCard({ project, variant }: { project: PortfolioProject; variant: Variant }) {
  const { title, href, image, preview, transitionId } = project;
  const [hovered, setHovered] = useState(false);

  return (
    <ProjectCard id={transitionId}>
      <ContextPanel
        className={`${styles.card} ${styles[variant]}`}
        data-project-variant={variant}
        onPointerEnter={(event) => {
          if (!preview || event.pointerType === "touch") return;
          setHovered(window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches);
        }}
        onPointerLeave={() => setHovered(false)}
      >
        <div className={styles.picture}>
          <Image src={image} alt="" fill sizes={imageSizes[variant]} />
          {hovered && preview && <HoverPreview src={preview} />}
        </div>
        <div className={styles.info}>
          <CardBody project={project} />
          <div className={styles.cardFooter}>
            <CardTags project={project} />
            <ProjectPart id={transitionId} part="action">
              <SignalButton label="Open" href={href} title={title} transition={!!transitionId} />
            </ProjectPart>
          </div>
        </div>
      </ContextPanel>
    </ProjectCard>
  );
}
