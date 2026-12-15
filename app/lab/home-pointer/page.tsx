import type { Metadata } from "next";
import HomeGlassPage from "../home-glass/page";
import PointerLab from "./PointerLab";

export const metadata: Metadata = {
  title: "Lab — Accueil, animations souris",
  robots: { index: false, follow: false },
};

/** /lab/home-glass as it is, with a panel tuning its orb's pointer effects. */
export default function HomePointerPage() {
  return (
    <PointerLab>
      <HomeGlassPage />
    </PointerLab>
  );
}
