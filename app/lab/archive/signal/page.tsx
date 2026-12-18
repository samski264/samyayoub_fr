import type { Metadata } from "next";
import SignalLab from "./SignalLab";

export const metadata: Metadata = {
  title: "Lab — Signal",
  robots: { index: false, follow: false },
};

export default function SignalLabPage() {
  return <SignalLab />;
}
