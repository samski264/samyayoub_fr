"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import OrbBackdrop from "@/app/lab/glass/OrbBackdrop";
import { useExtraControls } from "@/components/home-lab/ExtraControls";
import { ORB } from "@/components/home-lab/HomeLab";
import { RISE } from "@/components/home-lab/RiseControls";
import type { OrbSettings } from "@/components/orb/renderer";
import PivotCanvas, { status } from "@/components/pivot/PivotCanvas";
import { DATASETS, sober, type Pivot, type Reading } from "@/components/pivot/renderer";
import PivotControls from "../pivot/PivotControls";

const noop = () => {};
const onResize = (cb: () => void) => {
  addEventListener("resize", cb);
  return () => removeEventListener("resize", cb);
};

/**
 * One black screen shared by the pivot chart, on the left, and the home orb, on the right; on a
 * portrait screen the orb goes above the chart. The orb is drawn over the whole screen, so its
 * glow and its mosaic run on behind the chart, which is screened over it. The mosaic continues the
 * grid of the chart's sheet over the whole screen, each cell cut into tiles. Both follow the pointer
 * wherever it is: over the orb it still picks the chart's dataset and turns its view.
 */
export default function HomePivot() {
  const [settings, setSettings] = useState(sober);
  const [open, setOpen] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = useRef<HTMLParagraphElement>(null);
  const pivot = useRef<Pivot | null>(null);
  // The orb's pointer settings, from the PointerLab above.
  const extra = useExtraControls();
  // The screen's width / height.
  const aspect = useSyncExternalStore(
    onResize,
    () => innerWidth / innerHeight,
    () => 16 / 10,
  );
  const wide = aspect >= 1;

  const orb = useMemo<OrbSettings>(
    () => ({
      ...ORB,
      windowPower: RISE.windowPower,
      glow: RISE.glow,
      tiles: RISE.tiles,
      lattice: (t) => pivot.current?.lattice(t) ?? null,
      // The ball in the middle of its half, its diameter (`size` short sides) at most 0.8 of the half's short side.
      size: Math.min(0.72, 0.4 * (wide ? aspect : 1 / aspect)),
      // Mirrored, as on the home page: a negative offset is to the right.
      offsetX: wide ? -0.25 : 0,
      offsetY: wide ? 0 : 0.25,
    }),
    [aspect, wide],
  );

  const onFrame = useCallback((w: number[], reading: Reading | null) => {
    if (current.current) current.current.textContent = status(w, reading);
  }, []);
  const onFail = useCallback(() => setFailed(true), []);
  const onPivot = useCallback((p: Pivot | null) => {
    pivot.current = p;
  }, []);

  return (
    <div className="relative h-dvh w-full flex-1 overflow-hidden bg-black">
      <OrbBackdrop settings={orb} onOrb={noop} className="absolute inset-0" style={{}} />
      <PivotCanvas
        settings={settings}
        onFrame={onFrame}
        onFail={onFail}
        onPivot={onPivot}
        className={`absolute mix-blend-screen ${wide ? "inset-y-0 left-0 w-1/2" : "inset-x-0 bottom-0 h-1/2"}`}
      />
      <p
        ref={current}
        className="pointer-events-none absolute bottom-6 left-16 font-mono text-[12px] text-white/50"
        aria-live="polite"
      >
        {failed ? "WebGL2 indisponible sur ce navigateur." : DATASETS[1]}
      </p>
      {open ? (
        <PivotControls value={settings} onChange={setSettings} initial={sober} themes={false} more={extra}>
          <button type="button" className="underline" onClick={() => setOpen(false)}>
            Fermer
          </button>
        </PivotControls>
      ) : (
        <button
          type="button"
          className="absolute right-6 bottom-6 font-mono text-[12px] text-white/50 underline hover:text-white"
          onClick={() => setOpen(true)}
        >
          Réglages
        </button>
      )}
    </div>
  );
}
