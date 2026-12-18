"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { address } from "@/app/lab/archive/_shared/ledger/renderer";
import { createPivot, DATASETS, type Grid, type Pivot, type PivotSettings, type Reading } from "./renderer";

const number = (v: number) => Math.round(v).toLocaleString("fr-FR");

/** The selection as a spreadsheet's status bar reads it, then the dataset showing most. */
export function status(w: number[], reading: Reading | null) {
  const name = DATASETS[w.indexOf(Math.max(...w))];
  if (!reading) return name;
  const cells = address(reading.range);
  return reading.count == 1
    ? `${cells} = ${number(reading.sum)} · ${name}`
    : `${cells} · somme ${number(reading.sum)} · moy. ${number(reading.mean)} · nb ${reading.count} · ${name}`;
}

type Props = {
  settings: PivotSettings;
  /** Called after each frame with the datasets' weights and the selection. */
  onFrame?: (w: number[], reading: Reading | null) => void;
  /** Called if the browser has no WebGL2. */
  onFail?: () => void;
  /** The grid a flat sheet takes, asked at each frame (see Pivot.follow). */
  follow?: (() => Grid | null) | null;
  /** Called with the chart once it is drawn, and with null once it is gone. */
  onPivot?: (pivot: Pivot | null) => void;
  /** Placement of the box, which must be positioned: the chart and the children are laid over it. */
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/** The pivot chart filling its box, with the figure of the bar under the pointer boxed above it as on a printed chart. */
export default function PivotCanvas({ settings, onFrame, onFail, onPivot, follow, className, style, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const tagText = useRef<HTMLSpanElement>(null);
  const pivot = useRef<Pivot | null>(null);
  const calls = useRef({ onFrame, onFail, onPivot });

  useEffect(() => {
    calls.current = { onFrame, onFail, onPivot };
  });

  useEffect(() => {
    // Created here rather than rendered by React: a remount must get a fresh canvas.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full cursor-cell touch-none";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.prepend(canvas);
    const r = createPivot(canvas, (w, reading) => {
      calls.current.onFrame?.(w, reading);
      if (!tag.current || !tagText.current) return;
      tag.current.style.display = reading ? "flex" : "none";
      if (!reading) return;
      const { left, top } = root.current!.getBoundingClientRect();
      tag.current.style.transform = `translate(${reading.x - left}px,${reading.y - top}px) translate(-50%,-100%)`;
      tagText.current.textContent = reading.count == 1 ? number(reading.sum) : `somme ${number(reading.sum)}`;
    });
    if (!r) {
      canvas.remove();
      queueMicrotask(() => calls.current.onFail?.());
    }
    pivot.current = r;
    calls.current.onPivot?.(r);
    return () => {
      calls.current.onPivot?.(null);
      r?.destroy();
      canvas.remove();
      pivot.current = null;
    };
  }, []);

  useEffect(() => {
    pivot.current?.set(settings);
  }, [settings]);

  useEffect(() => {
    pivot.current?.follow(follow ?? null);
  }, [follow]);

  return (
    <div ref={root} className={className} style={style}>
      <div
        ref={tag}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 hidden flex-col items-center font-mono text-[11px]"
        style={{ color: settings.ink }}
      >
        <span ref={tagText} className="border px-1.5 py-px" style={{ borderColor: settings.ink, background: settings.paper }} />
        <span className="h-5 border-l border-dotted" style={{ borderColor: settings.ink }} />
      </div>
      {children}
    </div>
  );
}
