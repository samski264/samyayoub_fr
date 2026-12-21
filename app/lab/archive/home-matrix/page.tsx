import type { Metadata } from "next";
import { ContextPanel as GlassPanel } from "@/components/webgl/context/Context";
import styles from "../home-lab/home.module.css";
import { place, u } from "@/app/lab/archive/_shared/units";
import ControlPanel from "@/components/webgl/controls/ControlPanel";
import Controls from "@/components/webgl/controls/Controls";
import HomeMatrix from "./HomeMatrix";

export const metadata: Metadata = {
  title: "Lab — Accueil, schémas dans la mosaïque",
  robots: { index: false, follow: false },
};

/** /lab/archive/home-pointer with, in its hero, the data behind each line of the introduction drawn in the orb's mosaic. */
export default function HomeMatrixPage() {
  return (
    <Controls>
      <HomeMatrix>
        <GlassPanel
          className={styles.panel}
          style={{
            ...place(1134, 899, 527, 779),
            padding: `${u(26)} ${u(30)}`,
          }}
        >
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
        <GlassPanel
          className={styles.panel}
          style={{ ...place(42, 945, 768, 956), padding: `${u(24)} ${u(40)}` }}
        >
          <h2 className={styles.title} style={{ color: "#424fff" }}>
            standard +
          </h2>
        </GlassPanel>
      </HomeMatrix>
      <ControlPanel />
    </Controls>
  );
}
