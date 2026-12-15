import type { Metadata } from "next";
import LedgerLab from "./LedgerLab";

export const metadata: Metadata = {
  title: "Lab — Ledger",
  robots: { index: false, follow: false },
};

export default function LedgerLabPage() {
  return <LedgerLab />;
}
