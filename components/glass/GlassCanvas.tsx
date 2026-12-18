"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
  type CSSProperties,
} from "react";
import type { Orb } from "../orb/renderer";
import { createRenderer, type GlassSettings, type Layer, type Renderer } from "./renderer";
import "./glass.css";

type Props = ComponentPropsWithoutRef<"div"> & {
  settings?: Partial<GlassSettings>;
  /** Called every second with frames rendered per second and mean CPU ms per frame. */
  onStats?: (fps: number, ms: number) => void;
  /** Live orb under the glass, for source "orb". */
  backdrop?: Orb | null;
  /**
   * The page's single WebGL context: with a hosted orb as backdrop (see OrbBackdrop), the WebGL
   * drawn below is drawn in this canvas, as layers over the orb (see useGlassLayers).
   */
  host?: boolean;
};

/** Adds a layer over the glass (see Layer); returns its removal. */
export type GlassLayers = { add(layer: Layer): () => void };

const Layers = createContext<GlassLayers | null>(null);

/** The layers of the GlassCanvas above, if it hosts the page's WebGL (see its `host`); otherwise null. */
export const useGlassLayers = () => useContext(Layers);

export default function GlassCanvas({ settings, onStats, backdrop, host = false, className, style, ...rest }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const stats = useRef(onStats);
  // Kept here: those added before the renderer starts (children's effects run first) are drawn too.
  const layers = useRef(new Set<Layer>());
  const added = useMemo<GlassLayers>(
    () => ({
      add(layer) {
        layers.current.add(layer);
        renderer.current?.request();
        return () => {
          layers.current.delete(layer);
          renderer.current?.request();
        };
      },
    }),
    [],
  );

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
    const r = createRenderer(el, canvas, layers.current);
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

  useEffect(() => {
    renderer.current?.backdrop(backdrop ?? null);
  }, [backdrop]);

  // The sharp image is CSS, so it also shows without WebGL2 or before the renderer starts.
  const bg = settings?.source == "image" && settings.image ? `url("${settings.image}")` : undefined;

  return (
    <Layers value={host ? added : null}>
      <div
        ref={root}
        className={className ? `glass-root ${className}` : "glass-root"}
        style={{ ...style, "--glass-bg": bg } as CSSProperties}
        {...rest}
      />
    </Layers>
  );
}
