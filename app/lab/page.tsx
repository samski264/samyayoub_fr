import type { Metadata } from "next";
import PortfolioHome from "./PortfolioHome";

export const metadata: Metadata = {
  title: "Lab — Accueil",
  robots: { index: false, follow: false },
};

export default function LabHomePage() {
  return <PortfolioHome />;
}
