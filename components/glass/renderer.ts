import { BLUR, DOWN, PANEL, PANEL_VERT, VERT } from "./shaders";
import { orbPainter, type Orb, type OrbPainter } from "../webgl/renderer";
import { guard, watchContext } from "@/components/webgl/tools/contextManager";
import { onWake } from "@/components/webgl/tools/idle";

export type GlassSettings = {
  /** Device pixel ratio cap. */
  dpr: number;
  /** Blur tap spread, in 1/4-resolution texels. */
  blur: number;
  /** Horizontal + vertical blur passes. */
  passes: number;
  tint: string;
  opacity: number;
  rim: number;
  /** Drag of the glass by the pointer's motion; 0 = off. */
  liquid: number;
  /** Response to pointer speed: 1 = linear, above 1 slow moves barely register and fast ones hit harder. */
  curve: number;
  /** Kick from the pointer's acceleration: stopping short lets the glass run on, starting drags it back. */
  inertia: number;
  /** Kick when the pointer enters a panel, scaled by its speed. */
  impact: number;
  /** Soft limit of the drag, in CSS px. */
  limit: number;
  /** Spring frequency, in Hz. */
  spring: number;
  /** Damping ratio: low wobbles, 1 settles without overshoot. */
  damping: number;
  /** How much the glass itself (outline, bevel, surface) follows the drag; 0 = only the scene. */
  matter: number;
  /** Bevel width of the glass edge, in CSS px; 0 = flat. */
  thick: number;
  /**
   * A panel an orb has become one with, as much as its --orb-merge (0 to 1) says: its bevel width
   * (CSS px), an outer halo twice as wide in the orb's colour at `mergedEdge` opacity,
   * an even rim and its tint's opacity.
   */
  mergedThick: number;
  mergedColor: string;
  mergedEdge: number;
  mergedRim: number;
  mergedOpacity: number;
};

export type Renderer = {
  set(s: Partial<GlassSettings>): void;
  /** Frames rendered and total CPU ms since the last call. */
  stats(): [number, number];
  /**
   * The orb under the glass: redrawn here from its state whenever it changes,
   * where its canvas sits on the page, over the root's background colour, and blurred under the panels.
   * A hosted orb (see Orb.hosted) is drawn here whole, sharp on the canvas and blurred under the
   * panels, its frames run in this one's: then the page has a single WebGL context.
   */
  backdrop(orb: Orb | null): void;
  /** A new frame, for the layers (see Layer). */
  request(): void;
  destroy(): void;
};

/**
 * Drawn on the canvas, over the glass, in each of its frames: given its context with the canvas
 * bound, the time (ms, as rAF gives it), the canvas's size in px and its px per client px along x
 * and y, and the context's generation, which changes when it is lost and restored: what was made
 * in it is to be made again. It may leave blending and the scissor test on.
 * Whether it wants another frame: not for its motion of its own while the visitor is away (see
 * idle), drawn still meanwhile; the renderer goes on when they come back. The canvas is over the screen whenever it draws: a client point
 * (x, y) is at (x × kx, (clientHeight − y) × ky) from its bottom left.
 */
export type Layer = (
  gl: WebGL2RenderingContext,
  now: number,
  view: [w: number, h: number, kx: number, ky: number],
  generation: number,
) => boolean;

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Target = [WebGLFramebuffer, WebGLTexture];
/** Transformed bounds, CSS matrix, [size, origin], layout x, layout y, radius, opacity, liquid, orb merge. */
type Quad = [DOMRect, Float32Array, number[], number, number, number, number, number[], number];
/** Per panel: centre x, y, drag x, y, drag velocity x, y, last pointer x, y (panel space). */
type Liquid = number[];

/** Pointer speed (CSS px/s) at which the response curve has a gain of 1. */
const SPEED = 600;

const UNIFORMS =
  "uResolution uDir uM uBox uPos uView uTint uGlass uLiquid uThick uMatter uMerge uMerged uOrb uHalo".split(
    " ",
  );

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export const defaults: GlassSettings = {
  dpr: 1.5,
  blur: 0.5,
  passes: 6,
  tint: "#ffffff",
  opacity: 0.41,
  rim: 0.45,
  liquid: 0.8,
  curve: 1.6,
  inertia: 0.6,
  impact: 0.8,
  limit: 10,
  spring: 2,
  damping: 0.35,
  matter: 1,
  thick: 36,
  mergedThick: 36,
  mergedColor: "#ffffff",
  mergedEdge: 0,
  mergedRim: 0.45,
  mergedOpacity: 0.41,
};

// Of every context, so that a layer drawn in a new renderer's knows to make its things again (see Layer).
let generations = 0;

/**
 * The glass of the panels under `root` (see GlassPanel), drawn in `canvas`, then `layers` over it.
 * The canvas is shown, and the root marked `glass-on`, once it shows the orb: until then, and while
 * its context is lost, the page shows its CSS fallbacks. Stopped while the page is hidden; `dead`
 * when the context is lost for good (see watchContext).
 */
export function createRenderer(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  layers: ReadonlySet<Layer> = new Set(),
  dead?: () => void,
): Renderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const s = { ...defaults };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  // Made in the first frame, and again in the first after the context is restored.
  let down: Program, blur: Program, panel: Program;
  let stale = true;
  // Whether the canvas shows the orb, as drawn last.
  let drawn = false;
  let live: Orb | null = null;
  let unlisten = () => {};
  // The live orb drawn in this context, built on first use.
  let orbCopy: OrbPainter | null = null;
  // A hosted orb: its painter, built on first use, and its image at its own resolution, painted
  // again only when it changes, from which the canvas and the blur are drawn.
  let orbPaint: OrbPainter | null = null;
  let orbT: Target | null = null;
  let orbSize = [0, 0];
  let orbDirty = true;
  // Whether the orb wants frames, as its last step said.
  let orbMore = false;
  // The version of its image the blur under the glass was made from (see OrbFrame.version).
  let blurred = -1;
  // Of the context, for the layers (see Layer).
  let generation = 0;
  let layered = false;
  // The root's background colour, around the live backdrop.
  let pageColor: [number, number, number] = [0, 0, 0];
  // Two 1/4-resolution targets for the blur ping-pong.
  let targets: Target[] = [];
  let tw = 0;
  let th = 0;
  let panels: [HTMLElement, number][] = [];
  let raf = 0;
  let last = 0;
  let lost = false;
  let onScreen = true;
  let frames = 0;
  let cpu = 0;
  let changed = false;
  let lastSig = "";
  // Device-pixel size of the canvas box and its real DPR, from the ResizeObserver.
  let box = [0, 0, 1];
  const liquids = new Map<Element, Liquid>();
  let hovered: Element | null = null;
  // Pointer: last x, y, time (ms), smoothed velocity x, y (CSS px/s).
  const ptr = [0, 0, 0, 0, 0];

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

  const fbo = (w: number, h: number): Target => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return [f, t];
  };

  const init = () => {
    down = program(DOWN);
    blur = program(BLUR);
    panel = program(PANEL, PANEL_VERT);
    orbCopy = orbPaint = orbT = null;
    orbDirty = true;
    blurred = -1;
    generation = ++generations;
    targets = [];
    tw = th = 0;
  };

  // Hidden while it shows nothing: the page's fallbacks show instead (see glass.css).
  const mark = () => {
    const on = drawn && !lost;
    root.classList.toggle("glass-on", on);
    canvas.style.visibility = on ? "" : "hidden";
  };

  const scan = () => {
    const [r = 0, g = 0, b = 0] = getComputedStyle(root).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
    pageColor = [r / 255, g / 255, b / 255];
    panels = [...root.querySelectorAll<HTMLElement>("[data-glass]")].map((el) => [
      el,
      parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
    ]);
    po.disconnect();
    for (const [el] of panels) po.observe(el);
    request();
  };

  const reduced = () => motion.matches;
  // The context may be lost before its event comes.
  const active = () => !lost && !gl.isContextLost() && onScreen && !document.hidden;
  // A hosted orb drawn here: it fills the canvas, as its layer fills the screen.
  const hosting = () => !!live?.hosted;
  // Keeps the canvas over the viewport, wherever the root is (scrolled, or held by position: sticky).
  // It scrolls with the page between two frames, so that the glass stays on its panels until it is
  // drawn again for where they are. Drawing a hosted orb, which is held on the screen, the canvas
  // is fixed there instead, while no glass is to be seen.
  const follow = (fixed = false) => {
    canvas.style.position = fixed ? "fixed" : "";
    canvas.style.transform = fixed ? "" : `translateY(${-root.getBoundingClientRect().top}px)`;
  };

  // A frame to draw. A hosted orb only schedules one, to move on: it is drawn if its image changed.
  let wanted = false;
  const schedule = () => {
    if (!raf && active()) raf = requestAnimationFrame(frame);
  };
  const request = () => {
    wanted = true;
    schedule();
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

  /** Computed style, CSS matrix, layout x, y (viewport, before transforms), transform origin. */
  const place = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    // From the root's box rather than the document's, so a sticky root is followed.
    const rb = root.getBoundingClientRect();
    let x = rb.left + root.clientLeft;
    let y = rb.top + root.clientTop;
    for (let e: HTMLElement | null = el; e && e != root; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    const [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat);
    return [cs, new DOMMatrix(cs.transform == "none" ? undefined : cs.transform), x, y, ox, oy] as const;
  };

  const draw = (now = performance.now()) => guard(gl, () => render(now));

  const render = (now: number) => {
    const t0 = performance.now();
    if (stale) {
      init();
      stale = false;
    }
    const hosted = hosting();
    const w = canvas.width;
    const h = canvas.height;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const kx = w / cw;
    const ky = h / ch;

    const quads: Quad[] = [];
    let sig = "";
    for (const [el, r] of panels) {
      const b = el.getBoundingClientRect();
      if (b.bottom < 0 || b.top > ch || b.right < 0 || b.left > cw) continue;
      const [cs, m, x, y, ox, oy] = place(el);
      const merge = parseFloat(cs.getPropertyValue("--orb-merge")) || 0;
      sig += cs.transform + cs.opacity + merge;
      const l = liquids.get(el) ?? [0, 0, 0, 0];
      // Soft limit: tanh keeps small drags linear and eases big ones towards the limit.
      const d = Math.hypot(l[2], l[3]);
      const k = d > 1e-3 ? (s.limit * Math.tanh(d / s.limit)) / d : 1;
      quads.push([
        b,
        m.toFloat32Array(),
        [el.offsetWidth, el.offsetHeight, ox, oy],
        x,
        y,
        r,
        +cs.opacity,
        [l[0], l[1], l[2] * k, l[3] * k],
        merge,
      ]);
    }
    // A transform still changing (transition, animation) needs another frame.
    changed = sig != lastSig;
    lastSig = sig;
    // The orb's canvas is a fixed layer under this one, moved by the compositor so it never lags
    // the scroll; this one only draws the glass, blurred from its own copy of the orb. Hosted, the
    // orb is drawn here too. No glass until there is an orb.
    if (!live) quads.length = 0;
    follow(hosted && !quads.length);

    const qw = Math.ceil(w / 4);
    const qh = Math.ceil(h / 4);
    if (quads.length && (tw != w || th != h)) {
      for (const t of targets) {
        gl.deleteFramebuffer(t[0]);
        gl.deleteTexture(t[1]);
      }
      targets = [fbo(qw, qh), fbo(qw, qh)];
      tw = w;
      th = h;
      blurred = -1;
    }
    const [a, b] = targets;

    // Clear, so that the orb's own canvas shows where there is no glass.
    if (!hosted) {
      bind(null, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    // Blurred again for a hosted orb only when its image changed other than by its grain, which
    // the blur would smooth away: its grain is new every frame.
    let blurAgain = true;
    if (hosted) {
      // Painted again only when it has changed, at its own resolution; sharp over the whole
      // canvas, and the source of the blur under the glass.
      const f = live!.frame();
      if (!orbT || orbSize[0] != f.w || orbSize[1] != f.h) {
        if (orbT) {
          gl.deleteFramebuffer(orbT[0]);
          gl.deleteTexture(orbT[1]);
        }
        orbT = fbo(f.w, f.h);
        orbSize = [f.w, f.h];
        orbDirty = true;
        blurred = -1;
      }
      if (orbDirty) {
        orbPaint ??= orbPainter(gl);
        orbPaint.paint(f, orbT[0], f.w, f.h);
        orbDirty = false;
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, orbT[0]);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, f.w, f.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, f.w == w && f.h == h ? gl.NEAREST : gl.LINEAR);
      blurAgain = quads.length > 0 && f.version != blurred;
      if (blurAgain) {
        pass(down, orbT, a, qw, qh);
        blurred = f.version;
      }
    } else if (live && quads.length) {
      // Straight at the blur's resolution, from the orb's state: reading its canvas from this
      // context would go through the CPU on WebKit, every frame.
      const r = live.canvas.getBoundingClientRect();
      const qx = qw / cw;
      const qy = qh / ch;
      orbCopy ??= orbPainter(gl, true);
      orbCopy.paint(live.frame(), a[0], qw, qh, [r.left * qx, (ch - r.bottom) * qy, r.width * qx, r.height * qy], pageColor);
    }

    if (quads.length) {
      for (let i = 0; blurAgain && i < s.passes; i++) {
        pass(blur, a, b, qw, qh, s.blur, 0);
        pass(blur, b, a, qw, qh, 0, s.blur);
      }

      // Each panel over the canvas.
      bind(null, w, h);
      gl.useProgram(panel.p);
      gl.bindTexture(gl.TEXTURE_2D, a[1]);
      gl.uniform2f(panel.u.uResolution, w, h);
      gl.uniform2f(panel.u.uView, cw, ch);
      gl.uniform1f(panel.u.uThick, s.thick);
      gl.uniform1f(panel.u.uMatter, s.matter);
      gl.uniform4f(panel.u.uTint, ...rgb(s.tint), s.opacity);
      gl.uniform4f(panel.u.uMerged, s.mergedThick, s.mergedRim, s.mergedOpacity, s.mergedEdge);
      gl.uniform3f(panel.u.uOrb, ...rgb(s.mergedColor));
      gl.enable(gl.BLEND);
      // Premultiplied output, so antialiased edges composite cleanly over the orb.
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const [bb, m, size, x, y, r, a, l, merge] of quads) {
        // The expanded quad bounds the halo; the DOM box would clip it after projection.
        const halo = merge && s.mergedEdge ? 2 * s.mergedThick : 0;
        if (halo) gl.disable(gl.SCISSOR_TEST);
        else {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(
            Math.floor(bb.left * kx) - 1,
            Math.floor((ch - bb.bottom) * ky) - 1,
            Math.ceil(bb.width * kx) + 2,
            Math.ceil(bb.height * ky) + 2,
          );
        }
        gl.uniform1f(panel.u.uHalo, halo);
        gl.uniformMatrix4fv(panel.u.uM, false, m);
        gl.uniform4fv(panel.u.uBox, size);
        gl.uniform2f(panel.u.uPos, x, y);
        gl.uniform3f(panel.u.uGlass, r, s.rim, a);
        gl.uniform4fv(panel.u.uLiquid, l);
        gl.uniform1f(panel.u.uMerge, merge);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
    }

    // Over the hosted orb, opaque: a layer may screen itself over it.
    layered = false;
    if (hosted && layers.size) {
      const view: [number, number, number, number] = [w, h, kx, ky];
      for (const l of layers) {
        bind(null, w, h);
        if (l(gl, now, view, generation)) layered = true;
        gl.disable(gl.BLEND);
        gl.disable(gl.SCISSOR_TEST);
      }
    }

    if (drawn != !!live) {
      drawn = !!live;
      mark();
    }
    frames++;
    cpu += performance.now() - t0;
  };

  function frame(now: number) {
    raf = 0;
    if (!active()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    // Drag: damped spring; the centre trails the pointer.
    let liquid = false;
    const h = Math.min(dt, 1 / 30);
    const w = 2 * Math.PI * s.spring;
    const c = 1 - Math.exp(-h * 12);
    for (const [el, l] of liquids) {
      for (const i of [0, 1]) {
        l[i] += (l[i + 6] - l[i]) * c;
        l[i + 4] -= (w * w * l[i + 2] + 2 * s.damping * w * l[i + 4]) * h;
        l[i + 2] += l[i + 4] * h;
      }
      if (Math.hypot(l[2], l[3], l[4] / 10, l[5] / 10, l[6] - l[0], l[7] - l[1]) > 0.02) liquid = true;
      else if (el != hovered) liquids.delete(el);
      else l[2] = l[3] = l[4] = l[5] = 0;
    }
    orbMore = false;
    if (hosting()) {
      const [fresh, more] = live!.step(now);
      if (fresh) orbDirty = wanted = true;
      orbMore = more;
    }
    // Not drawn, the canvas keeps the last frame.
    if (wanted || liquid) {
      wanted = false;
      draw(now);
    }
    if (changed || liquid || layered) request();
    else if (orbMore) schedule();
    else last = 0;
  }

  // The canvas only moves in draw(), with the content drawn for that scroll position: moved
  // here, it would show the previous frame's glass shifted off its panels until the redraw.
  // Until then it scrolls with the page, so the glass stays on its panels.
  const onScroll = request;
  // Each pointer move over a panel kicks the drag: by the distance moved, shaped by the
  // pointer's speed (curve), plus its change of velocity (inertia) and, on entry, its speed (impact).
  const onMove = (e: PointerEvent) => {
    const dt = Math.min(Math.max((e.timeStamp - ptr[2]) / 1000, 1 / 240), 0.1);
    const vx = ptr[3];
    const vy = ptr[4];
    ptr[3] += ((e.clientX - ptr[0]) / dt - vx) * 0.5;
    ptr[4] += ((e.clientY - ptr[1]) / dt - vy) * 0.5;
    ptr[0] = e.clientX;
    ptr[1] = e.clientY;
    ptr[2] = e.timeStamp;

    const p = (e.target as Element).closest<HTMLElement>("[data-glass]");
    const entered = p != hovered;
    hovered = p;
    if (!p || !s.liquid || reduced()) return;
    // Pointer in the panel's own space: invert the CSS transform on the z = 0 plane.
    const [, m, px, py, ox, oy] = place(p);
    m.m13 = m.m23 = m.m43 = m.m31 = m.m32 = m.m34 = 0;
    m.m33 = 1;
    const q = m.inverse().transformPoint(new DOMPoint(e.clientX - px - ox, e.clientY - py - oy));
    const x = q.x / q.w + ox;
    const y = q.y / q.w + oy;
    const g = s.liquid * (Math.max(Math.hypot(ptr[3], ptr[4]), 1) / SPEED) ** (s.curve - 1);
    let l = liquids.get(p);
    if (!l) liquids.set(p, (l = [x, y, 0, 0, 0, 0, x, y]));
    if (entered) {
      l[0] = x;
      l[1] = y;
      l[4] += ptr[3] * g * s.impact * 0.02;
      l[5] += ptr[4] * g * s.impact * 0.02;
    } else {
      l[4] += (x - l[6]) * g - (ptr[3] - vx) * s.liquid * s.inertia * 0.01;
      l[5] += (y - l[7]) * g - (ptr[4] - vy) * s.liquid * s.inertia * 0.01;
    }
    l[6] = x;
    l[7] = y;
    request();
  };
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) hovered = null;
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
  // Tuning variables or mode classes changed on the root: the panels' transforms may have too.
  const ao = new MutationObserver(request);
  ao.observe(root, { attributeFilter: ["style", "class"] });

  addEventListener("scroll", onScroll, { passive: true });
  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerout", onOut);
  // A CSS transition or animation starting on a panel: render until its transform settles.
  root.addEventListener("transitionrun", request);
  root.addEventListener("animationstart", request);
  motion.addEventListener("change", request);
  const unwatch = watchContext(gl, {
    lost() {
      lost = true;
      drawn = false;
      stop();
      mark();
    },
    restored() {
      lost = false;
      stale = true;
      request();
    },
    hidden: stop,
    shown: request,
    dead,
  });
  // The layers' motion of their own stops while the visitor is away (see idle): back, they want frames.
  const unwake = onWake(request);

  scan();
  follow();
  mark();

  return {
    set(next) {
      Object.assign(s, next);
      blurred = -1;
      resize();
      request();
    },
    backdrop(orb) {
      unlisten();
      live = orb;
      orbDirty = true;
      if (orb?.hosted) {
        orb.host(schedule);
        unlisten = () => orb.host(null);
      } else unlisten = orb ? orb.listen(request) : () => {};
      request();
    },
    request,
    stats() {
      const r: [number, number] = [frames, cpu];
      frames = cpu = 0;
      return r;
    },
    destroy() {
      stop();
      unlisten();
      ro.disconnect();
      io.disconnect();
      po.disconnect();
      mo.disconnect();
      ao.disconnect();
      removeEventListener("scroll", onScroll);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerout", onOut);
      root.removeEventListener("transitionrun", request);
      root.removeEventListener("animationstart", request);
      motion.removeEventListener("change", request);
      unwatch();
      unwake();
      root.classList.remove("glass-on");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
