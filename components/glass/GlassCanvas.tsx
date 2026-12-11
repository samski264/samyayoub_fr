"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";
import { createRenderer, type GlassSettings, type Renderer } from "./renderer";
import "./glass.css";

type Props = ComponentPropsWithoutRef<"div"> & {
  settings?: Partial<GlassSettings>;
  /** Called every second with frames rendered per second and mean CPU ms per frame. */
  onStats?: (fps: number, ms: number) => void;
};

export default function GlassCanvas({ settings, onStats, className, ...rest }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const stats = useRef(onStats);

  useEffect(() => {
    stats.current = onStats;
  });

  useEffect(() => {
    // The canvas is created here, not rendered by React: a remount (Strict Mode)
    // must get a fresh canvas, since the previous one's context is released.
    const el = root.current!;
    const canvas = document.createElement("canvas");
    canvas.className = "glass-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.prepend(canvas);
    const r = createRenderer(el, canvas);
    if (!r) canvas.remove();
    renderer.current = r;
    let t = performance.now();
    const id = setInterval(() => {
      const [frames, cpu] = r ? r.stats() : [0, 0];
      const now = performance.now();
      stats.current?.((frames * 1000) / (now - t), frames ? cpu / frames : 0);
      t = now;
    }, 1000);
    return () => {
      clearInterval(id);
      r?.destroy();
      canvas.remove();
      renderer.current = null;
    };
  }, []);

  useEffect(() => {
    if (settings) renderer.current?.set(settings);
  }, [settings]);

  return <div ref={root} className={className ? `glass-root ${className}` : "glass-root"} {...rest} />;
}
