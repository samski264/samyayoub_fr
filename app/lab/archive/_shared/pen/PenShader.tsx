"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { createPenShader, type PenImage, type PenShader as Shader, type Uniforms } from "./shader";

type Props = {
  /** The .glsl file, as pen.dev reads it. */
  source: string;
  /** The uniforms set on the node; the others keep their @default. */
  uniforms?: Uniforms;
  image?: PenImage;
  /** Easing of number uniforms when they change, in ms. */
  transition?: number;
  /** Device pixel ratio cap. */
  dpr?: number;
  /** Horizontal bands drawn one per frame, so a heavy shader never blocks a whole frame. */
  bands?: number;
  className?: string;
  style?: CSSProperties;
};

export default function PenShader({ source, uniforms, image, transition = 0, dpr, bands, className, style }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const shader = useRef<Shader | null>(null);
  const latest = useRef(uniforms);
  const src = image?.src;
  const transform = image?.transform?.join(",");

  useEffect(() => {
    latest.current = uniforms;
    shader.current?.set(uniforms ?? {}, transition);
  }, [uniforms, transition]);

  useEffect(() => {
    // Created here, not by React: a remount (Strict Mode) needs a fresh canvas and context.
    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full";
    canvas.setAttribute("aria-hidden", "true");
    root.current!.append(canvas);
    const s = createPenShader(canvas, source, {
      image: src ? { src, transform: transform?.split(",").map(Number) } : undefined,
      dpr,
      bands,
    });
    s?.set(latest.current ?? {});
    shader.current = s;
    return () => {
      s?.destroy();
      canvas.remove();
      shader.current = null;
    };
  }, [source, src, transform, dpr, bands]);

  return <div ref={root} className={className} style={style} />;
}
