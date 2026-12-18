import type { Metadata } from "next";
import HomeGlassPage from "../home-glass/page";
import PointerLab from "@/components/home-lab/PointerLab";

export const metadata: Metadata = {
  title: "Lab — Accueil, animations souris",
  robots: { index: false, follow: false },
};

/** /lab/archive/home-glass as it is, with a panel tuning its orb's pointer effects. */
export default function HomePointerPage() {
  return (
    <PointerLab>
      <HomeGlassPage />
    </PointerLab>
  );
}
