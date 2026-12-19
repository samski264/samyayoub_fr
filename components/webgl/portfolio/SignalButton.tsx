import Link from "next/link";
import LedGlyph, { type Glyph } from "@/components/webgl/LedGlyph";
import { PROJECT_TRANSITION } from "@/components/ProjectTransition";
import LiveLed from "../LiveLed";
import { DS } from "../designSystem";
import styles from "./portfolio.module.css";

type Props =
  | { tone: "neutral"; label: string; signal?: { glyph: Glyph; color: string } }
  | { tone: "action"; label: string; href: string; title: string; transition?: boolean };

/** A link out of the site opens in a new tab. */
const isExternal = (href: string) => /^https?:\/\//.test(href);

/** Design system v2 → Signal Button. A label becomes a link only in the action variant. */
export function SignalButton(props: Props) {
  if (props.tone === "action") {
    const { href, label, title, transition } = props;
    const content = (
      <>
        <LiveLed glyph="arrow" color={DS.signalMint} grid={8} matrix="pencil" />
        {label}
      </>
    );
    const className = `${styles.signalButton} ${styles.action}`;
    const ariaLabel = `${label} ${title}`;
    return isExternal(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={ariaLabel} className={className}>
        {content}
      </a>
    ) : (
      <Link
        href={href}
        aria-label={ariaLabel}
        transitionTypes={transition ? [PROJECT_TRANSITION] : undefined}
        className={className}
      >
        {content}
      </Link>
    );
  }
  const { signal, label } = props;
  return (
    <span className={`${styles.signalButton}${signal ? "" : ` ${styles.noSignal}`}`}>
      {signal && <LedGlyph {...signal} grid={8} matrix="pencil" />}
      {label}
    </span>
  );
}

/** Design system v2 → Link Button: the secondary action, beside a Signal Button. */
export function LinkButton({ label, href }: { label: string; href: string }) {
  const external = isExternal(href);
  return (
    <a
      href={href}
      className={styles.linkButton}
      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {label}
      <span aria-hidden="true">→</span>
    </a>
  );
}

const KINDS = {
  Startup: { glyph: "startup", color: DS.signalOrange },
  "Side project": { glyph: "side", color: DS.signalBlue },
  Work: { glyph: "work", color: DS.signalOrange },
  Lab: { glyph: "lab", color: DS.signalBlue },
} as const;

export type ProjectKind = keyof typeof KINDS;

/** Design system v2 → Kind Button, built from the neutral Signal Button. */
export function KindButton({ kind }: { kind: ProjectKind }) {
  return <SignalButton tone="neutral" label={kind} signal={KINDS[kind]} />;
}
