import styles from "./labels.module.css";

/** Year label on a /lab card and on a project page header. */
export function YearLabel({ year }: { year: string }) {
  return <span className={`${styles.pill} ${styles.year}`}>{year}</span>;
}
