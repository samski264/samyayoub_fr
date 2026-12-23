"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
} from "react";
import {
  createRenderer,
  type GlassSettings,
  type Layer,
  type Orb,
  type Renderer,
} from "./renderer";
import { RESTORE_WAIT, useRetries } from "./contextManager";
import "./glass.css";

type Props = ComponentPropsWithoutRef<"div"> & {
  settings?: Partial<GlassSettings>;
  /** Called every second with frames rendered per second and mean CPU ms per frame. */
  onStats?: (fps: number, ms: number) => void;
  /** Live orb under the glass. */
  backdrop?: Orb | null;
  /**
   * The page's single WebGL context: the WebGL drawn below is drawn in this canvas, as layers (see
   * useContextLayers), over the orb when a hosted one is the backdrop (see OrbBackdrop), else over the
   * page.
   */
  host?: boolean;
};

/** Adds a layer over the glass (see Layer); returns its removal. */
export type ContextLayers = { add(layer: Layer): () => void };

const Layers = createContext<ContextLayers | null>(null);

/** The layers of the Context above, if it hosts the page's WebGL (see its `host`); otherwise null. */
export const useContextLayers = () => useContext(Layers);

/** A glass panel: the renderer draws its glass at this section's box (see `[data-glass]`). */
export function ContextPanel({ className, ...rest }: ComponentPropsWithoutRef<"section">) {
  return <section data-glass="" className={className ? `glass-panel ${className}` : "glass-panel"} {...rest} />;
}

export default function Context({ settings, onStats, backdrop, host = false, className, style, ...rest }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const stats = useRef(onStats);
  // Kept here: those added before the renderer starts (children's effects run first) are drawn too.
  const layers = useRef(new Set<Layer>());
  const added = useMemo<ContextLayers>(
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

  // A new canvas, with its renderer, each time the context is lost for good.
  const [life, retry] = useRetries();

  useEffect(() => {
    stats.current = onStats;
  });

  useEffect(() => {
    // The canvas is created here, not rendered by React: a remount (Strict Mode), or a context
    // lost for good, must get a fresh canvas, since the previous one's context is released.
    const el = root.current!;
    const canvas = document.createElement("canvas");
    canvas.className = "glass-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.prepend(canvas);
    const r = createRenderer(el, canvas, layers.current, retry);
    let wait = 0;
    if (!r) {
      canvas.remove();
      // Just after a loss, the GPU may not give a context yet.
      if (life) wait = window.setTimeout(retry, RESTORE_WAIT);
    }
    renderer.current = r;
    let t = performance.now();
    const id = setInterval(() => {
      const [frames, cpu] = r ? r.stats() : [0, 0];
      const now = performance.now();
      stats.current?.((frames * 1000) / (now - t), frames ? cpu / frames : 0);
      t = now;
    }, 1000);
    return () => {
      clearTimeout(wait);
      clearInterval(id);
      r?.destroy();
      canvas.remove();
      renderer.current = null;
    };
  }, [life, retry]);

  // Given again to a new renderer.
  useEffect(() => {
    if (settings) renderer.current?.set(settings);
  }, [settings, life]);

  useEffect(() => {
    renderer.current?.backdrop(backdrop ?? null);
  }, [backdrop, life]);

  return (
    <Layers value={host ? added : null}>
      <div
        ref={root}
        className={className ? `glass-root ${className}` : "glass-root"}
        style={style}
        {...rest}
      />
    </Layers>
  );
}
