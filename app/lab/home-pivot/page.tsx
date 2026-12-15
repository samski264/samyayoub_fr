import type { Metadata } from "next";
import PointerLab from "../home-pointer/PointerLab";
import HomePivot from "./HomePivot";

export const metadata: Metadata = {
  title: "Lab — Accueil, pivot et orbe",
  robots: { index: false, follow: false },
};

/** The sober pivot chart beside the orb of /lab/home-pointer, with the pointer effects tuned there. */
export default function HomePivotPage() {
  return (
    <PointerLab>
      <HomePivot />
    </PointerLab>
  );
}
