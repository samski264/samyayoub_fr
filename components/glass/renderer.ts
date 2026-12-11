import { BG_IMAGE, BG_NOISE, BLUR, DOWN, PANEL, PANEL_VERT, VERT } from "./shaders";

export type GlassSettings = {
  /** gl: glass drawn by the renderer; css and flat leave the panels to CSS. */
  glass: "gl" | "css" | "flat";
  source: "shader" | "image";
  image: string;
  /** Background speed, 0 = static. */
  speed: number;
  /** Device pixel ratio cap. */
  dpr: number;
  /** Blur tap spread, in 1/4-resolution texels. */
  blur: number;
  /** Horizontal + vertical blur passes. */
  passes: number;
  tint: string;
  opacity: number;
  grain: number;
  rim: number;
};

export type Renderer = {
  set(s: Partial<GlassSettings>): void;
  /** Frames rendered and total CPU ms since the last call. */
  stats(): [number, number];
  destroy(): void;
};

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Target = [WebGLFramebuffer, WebGLTexture];

const UNIFORMS = "uTime uScroll uResolution uPointer uImageSize uDir uRect uTint uGlass".split(" ");

export const defaults: GlassSettings = {
  glass: "gl",
  source: "shader",
  image: "",
  speed: 1,
  dpr: 1.5,
  blur: 1.5,
  passes: 2,
  tint: "#f6f5f0",
  opacity: 0.65,
  grain: 0.03,
  rim: 0.5,
};

export function createRenderer(root: HTMLElement, canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const s = { ...defaults };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let noise: Program, image: Program, down: Program, blur: Program, panel: Program;
  let tex: WebGLTexture | null = null;
  let img: HTMLImageElement | null = null;
  // Scene at canvas resolution, then two 1/4-resolution targets for the blur ping-pong.
  let targets: Target[] = [];
  let tw = 0;
  let th = 0;
  let panels: [HTMLElement, number][] = [];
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

  const program = (fs: string, vs = VERT): Program => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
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

  const texture = (wrap = true) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, wrap ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  const fbo = (w: number, h: number): Target => {
    const t = texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return [f, t];
  };

  const upload = () => {
    if (!img) return;
    tex = texture(false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const init = () => {
    noise = program(BG_NOISE);
    image = program(BG_IMAGE);
    down = program(DOWN);
    blur = program(BLUR);
    panel = program(PANEL, PANEL_VERT);
    tw = th = 0;
    upload();
  };

  const mark = () => root.classList.toggle("glass-on", s.glass == "gl" && !lost);

  const scan = () => {
    panels = [...root.querySelectorAll<HTMLElement>("[data-glass]")].map((el) => [
      el,
      parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
    ]);
    po.disconnect();
    for (const [el] of panels) po.observe(el);
    request();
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

  const bind = (t: Target | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t && t[0]);
    gl.viewport(0, 0, w, h);
  };

  const pass = (pr: Program, src: Target, dst: Target, w: number, h: number, dx = 0, dy = 0) => {
    bind(dst, w, h);
    gl.useProgram(pr.p);
    gl.bindTexture(gl.TEXTURE_2D, src[1]);
    gl.uniform2f(pr.u.uResolution, w, h);
    gl.uniform2f(pr.u.uDir, dx, dy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const draw = () => {
    const t0 = performance.now();
    follow();
    const w = canvas.width;
    const h = canvas.height;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const kx = w / cw;
    const ky = h / ch;

    const rects: number[][] = [];
    if (s.glass == "gl")
      for (const [el, r] of panels) {
        const b = el.getBoundingClientRect();
        if (b.bottom > 0 && b.top < ch && b.right > 0 && b.left < cw)
          rects.push([b.left * kx, (ch - b.bottom) * ky, b.width * kx, b.height * ky, r * ky]);
      }

    const qw = Math.ceil(w / 4);
    const qh = Math.ceil(h / 4);
    if (rects.length && (tw != w || th != h)) {
      for (const [f, t] of targets) {
        gl.deleteFramebuffer(f);
        gl.deleteTexture(t);
      }
      targets = [fbo(w, h), fbo(qw, qh), fbo(qw, qh)];
      tw = w;
      th = h;
    }
    const [scene, a, b] = targets;

    // Background, straight to the screen when there is no glass to draw.
    const pr = img && s.source == "image" ? image : noise;
    bind(rects.length ? scene : null, w, h);
    gl.useProgram(pr.p);
    gl.uniform1f(pr.u.uTime, time);
    gl.uniform1f(pr.u.uScroll, scrollY * ky);
    gl.uniform2f(pr.u.uResolution, w, h);
    gl.uniform2f(pr.u.uPointer, ptr[0] * kx, h - ptr[1] * ky);
    if (pr == image) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform2f(pr.u.uImageSize, img!.naturalWidth, img!.naturalHeight);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (rects.length) {
      pass(down, scene, a, qw, qh);
      for (let i = 0; i < s.passes; i++) {
        pass(blur, a, b, qw, qh, s.blur, 0);
        pass(blur, b, a, qw, qh, 0, s.blur);
      }

      // Composite: the sharp scene, then each panel over it.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene[0]);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

      bind(null, w, h);
      gl.useProgram(panel.p);
      gl.bindTexture(gl.TEXTURE_2D, a[1]);
      gl.uniform2f(panel.u.uResolution, w, h);
      const n = parseInt(s.tint.slice(1), 16);
      gl.uniform4f(panel.u.uTint, (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, s.opacity);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      for (const [x, y, rw, rh, r] of rects) {
        gl.scissor(Math.floor(x), Math.floor(y), Math.ceil(rw) + 2, Math.ceil(rh) + 2);
        gl.uniform4f(panel.u.uRect, x, y, rw, rh);
        gl.uniform4f(panel.u.uGlass, r, s.grain, s.rim, ky);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
    }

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
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    stop();
    mark();
    canvas.style.visibility = "hidden";
  };
  const onRestored = () => {
    lost = false;
    targets = [];
    tex = null;
    init();
    mark();
    canvas.style.visibility = "";
    request();
  };

  const ro = new ResizeObserver(([e]) => {
    const dp = e.devicePixelContentBoxSize?.[0];
    const css = e.contentBoxSize[0];
    box = dp
      ? [dp.inlineSize, dp.blockSize, dp.inlineSize / css.inlineSize || 1]
      : [css.inlineSize * devicePixelRatio, css.blockSize * devicePixelRatio, devicePixelRatio];
    scan();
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
  // Panels: added or removed under the root, or resized.
  const po = new ResizeObserver(request);
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener("change", request);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  init();
  scan();
  follow();
  mark();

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
      mark();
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
      po.disconnect();
      mo.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", request);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      root.classList.remove("glass-on");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
