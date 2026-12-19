import type { Metadata } from "next";
import GlassPanel from "@/components/webgl/glass/GlassPanel";
import HomeLab from "@/components/home-lab/HomeLab";
import styles from "@/components/home-lab/home.module.css";
import { place, u } from "@/app/lab/archive/_shared/units";

export const metadata: Metadata = {
  title: "Lab — Accueil, papier calque",
  robots: { index: false, follow: false },
};

export default function HomeGlassPage() {
  return (
    <HomeLab
      height={3318}
      rise
      intro={
        "I build software for the physical world: machines, chips and sensors.\nI work from product definition to production, with engineering rigor,\nin small teams and with AI agents."
      }
    >
      <GlassPanel className={styles.panel} style={{ ...place(1134, 899, 527, 779), padding: `${u(26)} ${u(30)}` }}>
        <h2 className={styles.title} style={{ color: "#ff8c00" }}>
          Immatis
        </h2>
        {/* Runs out to the panel's right edge, past its padding, as in the design. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- cropped by the panel */}
        <img
          src="/images/lab/immatis-moulins.png"
          alt=""
          className={styles.panelImage}
          style={{ width: `calc(100% + ${u(30)})`, aspectRatio: "497 / 640" }}
        />
      </GlassPanel>
      <GlassPanel className={styles.panel} style={{ ...place(42, 945, 768, 956), padding: `${u(24)} ${u(40)}` }}>
        <h2 className={styles.title} style={{ color: "#424fff" }}>
          standard +
        </h2>
      </GlassPanel>
    </HomeLab>
  );
}
