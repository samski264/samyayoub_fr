import type { Metadata } from "next";
import LensLab from "./LensLab";

export const metadata: Metadata = {
  title: "Lab — Lentille",
  robots: { index: false, follow: false },
};

export default function LensLabPage() {
  return <LensLab />;
}
