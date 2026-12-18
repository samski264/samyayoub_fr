import type { Metadata } from "next";
import PivotLab from "./PivotLab";

export const metadata: Metadata = {
  title: "Lab — Pivot",
  robots: { index: false, follow: false },
};

export default function PivotLabPage() {
  return <PivotLab />;
}
