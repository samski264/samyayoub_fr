"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useOrbPointer } from "@/components/orb/OrbPointer";
import { createOrb, type Orb, type OrbSettings } from "@/components/orb/renderer";

type Props = {
  settings: OrbSettings;
  onOrb: (orb: Orb | null) => void;
  /** Placement of the layer; by default fixed over the whole screen. */
  className?: string;
  style?: CSSProperties;
  /**
   * Drawn in the glass's context rather than in a canvas of its own (see Orb.hosted): the layer
   * stays, empty, to give the image its place. Only over the whole screen, as the glass's canvas is.
   */
  hosted?: boolean;
};

/** The orb lab's ball as a layer under the glass, which blurs a copy of it. */
export default function OrbBackdrop({
  settings,
  onOrb,
  className = "pointer-events-none fixed top-0 left-0 h-lvh w-full",
  style = { zIndex: -2 },
  hosted = false,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const orb = useRef<Orb | null>(null);
  const pointer = useOrbPointer();

  useEffect(() => {
    if (hosted) {
      const r = createOrb(root.current!, true);
      orb.current = r;
      onOrb(r);
      return () => {
        onOrb(null);
        r.destroy();
        orb.current = null;
      };
    }
    // Created here, not by React: a remount (Strict Mode) needs a fresh canvas and context.
    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full";
    root.current!.append(canvas);
    const r = createOrb(canvas);
    orb.current = r;
    onOrb(r);
    return () => {
      onOrb(null);
      r?.destroy();
      canvas.remove();
      orb.current = null;
    };
  }, [onOrb, hosted]);

  useEffect(() => {
    orb.current?.set(pointer ? { ...settings, ...pointer } : settings);
  }, [settings, pointer, hosted]);

  return <div ref={root} aria-hidden="true" className={className} style={style} />;
}
