import type { Metadata } from "next";
import OrbLab from "./OrbLab";

export const metadata: Metadata = {
  title: "Lab — Orbe",
  robots: { index: false, follow: false },
};

export default function OrbLabPage() {
  return <OrbLab />;
}
