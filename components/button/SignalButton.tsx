import Link from "next/link";
import { PROJECT_TRANSITION } from "@/components/transition/ProjectTransition";
import LiveLed from "@/components/webgl/LiveLed";
import { DS } from "@/components/webgl/designSystem";
import styles from "./SignalButton.module.css";

type Props = { label: string; href: string; title: string; transition?: boolean };

/** A link out of the site opens in a new tab. */
const isExternal = (href: string) => /^https?:\/\//.test(href);

/** Design system v2 → Signal Button, action variant: a link with a live arrow. */
export function SignalButton({ href, label, title, transition }: Props) {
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
