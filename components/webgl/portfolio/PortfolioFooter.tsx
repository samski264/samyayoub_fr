import styles from "./portfolio.module.css";

/** Design system v2 → Footer, stretched to the page's content column. */
export default function PortfolioFooter() {
  return (
    <footer className={styles.siteFooter}>
      <p className={styles.callout}>Let’s do something new !</p>
      <div className={styles.meta}>
        <span>Samy Ayoub Fawaz</span>
        <div className={styles.links}>
          <a href="https://www.linkedin.com/in/ayoubsamy/" target="_blank" rel="noopener noreferrer">Linkedin</a>
          <a href="https://github.com/samski264" target="_blank" rel="noopener noreferrer">Github</a>
          <a href="mailto:ayoubsamy26@gmail.com">ayoubsamy26@gmail.com</a>
        </div>
      </div>
    </footer>
  );
}
