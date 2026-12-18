import type { Metadata } from "next";
import GlassLab from "./GlassLab";

export const metadata: Metadata = {
  title: "Lab — Glass",
  robots: { index: false, follow: false },
};

export default function GlassLabPage() {
  return <GlassLab />;
}
