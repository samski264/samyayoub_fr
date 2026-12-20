import LedGlyph from "@/components/webgl/LedGlyph";
import { DS } from "@/components/webgl/designSystem";
import styles from "./labels.module.css";

const KINDS = {
  Startup: { glyph: "startup", color: DS.signalOrange },
  "Side project": { glyph: "side", color: DS.signalBlue },
  Work: { glyph: "work", color: DS.signalOrange },
  Lab: { glyph: "lab", color: DS.signalBlue },
} as const;

export type ProjectKind = keyof typeof KINDS;

/** Kind label: Startup, Side project, Work, Lab. */
export function KindLabel({ kind }: { kind: ProjectKind }) {
  return (
    <span className={`${styles.pill} ${styles.kind}`}>
      <LedGlyph {...KINDS[kind]} grid={8} matrix="pencil" />
      {kind}
    </span>
  );
}
