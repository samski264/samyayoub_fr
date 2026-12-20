import type { ReactNode } from "react";
import styles from "./Tag.module.css";

/** Date badge on the old project headers: DDB, NFC, FLV, Vision, metrics. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className={styles.tag}>{children}</span>;
}
