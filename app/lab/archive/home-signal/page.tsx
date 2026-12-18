import type { Metadata } from "next";
import HomeLab from "@/components/home-lab/HomeLab";
import SignalCard from "@/app/lab/archive/home-signal/SignalCard";
import { readShader } from "@/app/lab/archive/_shared/pen/read-shader";

export const metadata: Metadata = {
  title: "Lab — Accueil, cartes signal",
  robots: { index: false, follow: false },
};

export default function HomeSignalPage() {
  const led = readShader("led-image.glsl");
  return (
    <HomeLab
      height={1986}
      intro={
        "I build software for the physical world: machines, chips and sensors.\nI work from product definition to production, with engineering rigor, in small teams and with AI agents."
      }
    >
      <SignalCard
        shader={led}
        x={1023}
        y={470}
        width={527}
        title="Immatis"
        year="2026"
        yearColor="#ffffffcc"
        description="Reads a foreign car’s registration and gives the French administration’s verdict before you buy."
        href="/immatis"
        action="Case study"
        glyph="arrow"
        color="#ff8c00"
        image={{ src: "/images/lab/immatis-moulins.png", transform: [1.5552099533437014, 0, 0, 1, -0.3265940902021773, 0] }}
        pictureHeight={560}
        cells={70}
      />
      <SignalCard
        shader={led}
        x={144}
        y={1249}
        width={768}
        title="standard +"
        year="2023 – 2026"
        yearColor="#0a0a0c99"
        description="Founder of a design + additive manufacturing startup. End-to-end shipped product."
        href="/standard-plus"
        action="Open"
        glyph="plus"
        color="#424fff"
        image={{ src: "/images/lab/std-cover.webp" }}
        pictureHeight={405}
        cells={50}
      />
    </HomeLab>
  );
}
