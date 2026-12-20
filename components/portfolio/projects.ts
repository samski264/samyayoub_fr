import { animatedPreviews } from "@/components/projectPreviews";
import type { ProjectKind } from "@/components/label/KindLabel";

export type ProjectLink = { label: string; href: string };

export type PortfolioProject = {
  title: string;
  summary: string;
  story?: string;
  role?: string;
  stack?: readonly string[];
  year?: string;
  kind: ProjectKind;
  href: string;
  image: string;
  preview?: string;
  /** Shared with the project page's header: the card changes into it (ProjectTransition). */
  transitionId?: string;
  /** The project page's header buttons: the first as its action, the others as links. */
  links?: readonly ProjectLink[];
};

/*
 * The projects whose /lab card opens their page's copy under /lab, headed by the mini glass. Both
 * read their texts from here, so the two always show the same ones.
 * Without transitionId, the card does not change into the header: that transition is paused.
 */

export const STANDARD_PLUS: PortfolioProject = {
  title: "standard +",
  summary: "An on-demand manufacturing platform that lets independent designers sell physical objects without managing production.",
  story: "I took standard+ from product definition to production, designing the experience, building the full-stack application and leading the development of its automated manufacturing and NFC certification systems.",
  role: "Founder & Product Engineer",
  stack: ["TypeScript", "Next.js", "Node.js", "3D printing", "NFC"],
  year: "2023–2026",
  kind: "Startup",
  href: "/lab/standard-plus",
  image: "/images/lab/std-cover.webp",
  links: [
    { label: "See in production", href: "https://standardplus.app" },
    { label: "Github", href: "https://github.com/samski264" },
  ],
};

export const IMMATIS: PortfolioProject = {
  title: "Immatis",
  summary: "Reads a foreign car’s registration and gives the French administration’s verdict before you buy.",
  story: "I turned the official import rules into a TypeScript rules engine. It shows which fields it read and which rule led to its decision.",
  stack: ["TypeScript", "Zod", "Hono", "Gemini", "Next.js", "WebGL2"],
  year: "2026",
  kind: "Side project",
  href: "/lab/immatis",
  image: "/images/lab/immatis-moulins.png",
  preview: animatedPreviews.immatis,
  links: [
    { label: "See in production", href: "https://immatis.com" },
    { label: "Github", href: "https://github.com/samski264/immatis" },
  ],
};
