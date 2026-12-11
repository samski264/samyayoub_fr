import { BG_IMAGE, BG_NOISE, VERT } from "./shaders";

export type GlassSettings = {
  source: "shader" | "image";
  image: string;
  /** Background speed, 0 = static. */
  speed: number;
  /** Device pixel ratio cap. */
  dpr: number;
};

export type Renderer = {
  set(s: Partial<GlassSettings>): void;
  /** Frames rendered and total CPU ms since the last call. */
  stats(): [number, number];
  destroy(): void;
};

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

const UNIFORMS = ["uTime", "uScroll", "uResolution", "uPointer", "uImage", "uImageSize"];

export const defaults: GlassSettings = {
  source: "shader",
  image: "",
  speed: 1,
  dpr: 1.5,
};

export function createRenderer(root: HTMLElement, canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const s = { ...defaults };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let noise: Program, image: Program;
  let tex: WebGLTexture | null = null;
  let img: HTMLImageElement | null = null;
  let raf = 0;
  let last = 0;
  let time = 0;
  let lost = false;
  let onScreen = true;
  let frames = 0;
  let cpu = 0;
  // Device-pixel size of the canvas box and its real DPR, from the ResizeObserver.
  let box = [0, 0, 1];
  const ptr = [0, 0];
  const target = [0, 0];

  const program = (fs: string): Program => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost())
        console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    const u: Program["u"] = {};
    for (const n of UNIFORMS) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  };

  const upload = () => {
    if (!img) return;
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  const init = () => {
    noise = program(BG_NOISE);
    image = program(BG_IMAGE);
    upload();
  };

  const reduced = () => motion.matches;
  const animated = () => s.source == "shader" && s.speed > 0 && !reduced();
  const active = () => !lost && onScreen && !document.hidden;
  const follow = () => {
    canvas.style.transform = `translateY(${scrollY}px)`;
  };

  const request = () => {
    if (!raf && active()) raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const resize = () => {
    const k = Math.min(1, s.dpr / box[2]);
    const w = Math.max(1, Math.round(box[0] * k));
    const h = Math.max(1, Math.round(box[1] * k));
    if (canvas.width != w || canvas.height != h) {
      canvas.width = w;
      canvas.height = h;
      // Resizing clears the canvas: redraw now rather than show a blank frame.
      if (active()) draw();
    }
  };

  const draw = () => {
    const t0 = performance.now();
    follow();
    const w = canvas.width;
    const h = canvas.height;
    const ky = h / canvas.clientHeight;
    const pr = img && s.source == "image" ? image : noise;
    gl.viewport(0, 0, w, h);
    gl.useProgram(pr.p);
    gl.uniform1f(pr.u.uTime, time);
    gl.uniform1f(pr.u.uScroll, scrollY * ky);
    gl.uniform2f(pr.u.uResolution, w, h);
    gl.uniform2f(pr.u.uPointer, ptr[0] * ky, h - ptr[1] * ky);
    if (pr == image) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform2f(pr.u.uImageSize, img!.naturalWidth, img!.naturalHeight);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frames++;
    cpu += performance.now() - t0;
  };

  function frame(now: number) {
    raf = 0;
    if (!active()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    if (!reduced()) time += dt * s.speed;
    let moving = false;
    for (const i of [0, 1]) {
      const d = target[i] - ptr[i];
      ptr[i] = reduced() ? target[i] : ptr[i] + d * 0.15;
      moving ||= Math.abs(d) > 0.5;
    }
    draw();
    if (animated() || (moving && !reduced())) request();
    else last = 0;
  }

  const onScroll = () => {
    follow();
    request();
  };
  const onPointer = (e: PointerEvent) => {
    target[0] = e.clientX;
    target[1] = e.clientY;
    // Only the shader background reacts to the pointer.
    if (!reduced() && s.source == "shader") request();
  };
  const onVisibility = () => (document.hidden ? stop() : request());
  const onMotion = () => request();
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    stop();
    root.classList.remove("glass-on");
    canvas.style.visibility = "hidden";
  };
  const onRestored = () => {
    lost = false;
    tex = null;
    init();
    root.classList.add("glass-on");
    canvas.style.visibility = "";
    request();
  };

  const ro = new ResizeObserver(([e]) => {
    const dp = e.devicePixelContentBoxSize?.[0];
    const css = e.contentBoxSize[0];
    box = dp
      ? [dp.inlineSize, dp.blockSize, dp.inlineSize / css.inlineSize || 1]
      : [css.inlineSize * devicePixelRatio, css.blockSize * devicePixelRatio, devicePixelRatio];
    resize();
  });
  try {
    ro.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    ro.observe(canvas);
  }
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) request();
    else stop();
  });
  io.observe(canvas);

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener("change", onMotion);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  init();
  follow();
  root.classList.add("glass-on");

  return {
    set(next) {
      if (next.image != null && next.image != s.image) {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => {
          if (s.image != next.image || lost) return;
          if (tex) gl.deleteTexture(tex);
          img = el;
          upload();
          request();
        };
        el.src = next.image;
      }
      Object.assign(s, next);
      resize();
      request();
    },
    stats() {
      const r: [number, number] = [frames, cpu];
      frames = cpu = 0;
      return r;
    },
    destroy() {
      stop();
      ro.disconnect();
      io.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      root.classList.remove("glass-on");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
