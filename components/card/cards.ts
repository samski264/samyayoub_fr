import { animatedPreviews } from "@/components/projectPreviews";
import type { ProjectKind } from "@/components/label/KindLabel";

export type ProjectLink = { label: string; href: string };

export type CardProject = {
  title: string;
  summary: string;
  story?: string;
  role?: string;
  stack?: readonly string[];
  year?: string;
  kind: ProjectKind;
  href: string;
  image?: string;
  preview?: string;
  /** Shared with the project page's header: the card changes into it (ProjectTransition). */
  transitionId?: string;
  /** The project page's header buttons: the first as its action, the others as links. */
  links?: readonly ProjectLink[];
};

/*
 * The projects of the home: each card opens its project's page, headed by the same card in its
 * header variant. Both read their texts from here, so the two always show the same ones, and share
 * the transitionId, so the card changes into the header (ProjectTransition).
 */

export const STANDARD_PLUS: CardProject = {
  title: "standard +",
  summary: "An on-demand manufacturing platform that lets independent designers sell physical objects without managing production.",
  story: "I took standard+ from product definition to production, designing the experience, building the full-stack application and leading the development of its automated manufacturing and NFC certification systems.",
  role: "Founder & Product Engineer",
  stack: ["TypeScript", "Next.js", "Node.js", "3D printing", "NFC"],
  year: "2023–2026",
  kind: "Startup",
  href: "/standard-plus",
  transitionId: "standard-plus",
  image: "/images/lab/std-cover.webp",
  links: [
    { label: "See in production", href: "https://standardplus.app" },
    { label: "Github", href: "https://github.com/samski264" },
  ],
};

export const IMMATIS: CardProject = {
  title: "Immatis",
  summary: "Reads a foreign car’s registration and gives the French administration’s verdict before you buy.",
  story: "I turned the official import rules into a TypeScript rules engine. It shows which fields it read and which rule led to its decision.",
  stack: ["TypeScript", "Zod", "Hono", "Gemini", "Next.js", "WebGL2"],
  year: "2026",
  kind: "Side project",
  href: "/immatis",
  transitionId: "immatis",
  image: "/images/lab/immatis-moulins.png",
  preview: animatedPreviews.immatis,
  links: [
    { label: "See in production", href: "https://immatis.com" },
    { label: "Github", href: "https://github.com/samski264/immatis" },
  ],
};

export const DDB: CardProject = {
  title: "DDB",
  summary: "Multi-brand social creative production.",
  story: "Art direction internship at DDB Paris. Social creative production for McDonald's, Volkswagen, Arte. Concept work alongside copywriters, producers and strategists.",
  year: "2020",
  kind: "Work",
  href: "/ddb",
  transitionId: "ddb",
  image: "/images/home/ddb.webp",
};

export const NFC: CardProject = {
  title: "NFC physical certification",
  summary: "standard + core certification system.",
  story: "A physical object that proves its own origin. No app, no QR redirect, no central database to query — the chip itself produces a unique cryptographic proof on every tap, readable by any phone.",
  year: "2024",
  kind: "Lab",
  href: "/nfc",
  transitionId: "nfc",
  image: "/images/home/nfc_tag_exemple.png",
  preview: animatedPreviews.nfc,
};

export const FLV: CardProject = {
  title: "Fondation Louis Vuitton",
  summary: "Real-time installation, student exhibition.",
  story: "FLVX is a real-time mediation installation built for the Fondation Louis Vuitton auditorium, developed during FLV LAB#4.",
  year: "2020",
  kind: "Lab",
  href: "/flv",
  transitionId: "flv",
  image: "/images/home/flv.png",
  preview: animatedPreviews.flv,
};

export const VISION: CardProject = {
  title: "Vision +",
  summary: "VR concept exploring attention as currency.",
  story: "Explore how persistent AR overlays could be monetized. I prototyped an attention-to-credits economy where users can trade engagement for benefits (ad filtering / alternative content).",
  year: "2021",
  kind: "Lab",
  href: "/vision",
  transitionId: "vision",
  image: "/images/home/com.Samy_3.png",
  preview: animatedPreviews.vision,
};

export const METRICS: CardProject = {
  title: "Server side tracking and metrics",
  summary: "standard + server side metrics system stack.",
  story: "A first-party, fully server-side analytics stack for standard+, running on Google Cloud.",
  year: "2025",
  kind: "Lab",
  href: "/metrics",
  transitionId: "metrics",
};
