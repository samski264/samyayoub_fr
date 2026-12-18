import {
  BG_CLOUDS,
  BG_IMAGE,
  BG_MESH,
  BG_NOISE,
  BLUR,
  CLOUD_MARCH,
  DOWN,
  NOISE3D,
  PANEL,
  PANEL_VERT,
  VERT,
} from "./shaders";
import { orbPainter, type Orb, type OrbPainter } from "../orb/renderer";

export type GlassSettings = {
  /** gl: glass drawn by the renderer; css and flat leave the panels to CSS. */
  glass: "gl" | "css" | "flat";
  source: "shader" | "clouds" | "mesh" | "image" | "orb";
  image: string;
  /** Background speed, 0 = static. */
  speed: number;
  /** Billow scale: world units per noise tile (the cloud layer is `cloudThick` thick). */
  cloudSize: number;
  /** Horizon, in viewport heights from the bottom. */
  cloudHeight: number;
  /** Share of the layer filled, 0 to 1. */
  cloudCover: number;
  /** Extinction: low is wispy and see-through, high is solid. */
  cloudDensity: number;
  /** Detail noise eating the billows' edges, 0 = smooth. */
  cloudErosion: number;
  /** Cloud layer thickness, in world units. */
  cloudThick: number;
  /** Camera height above the layer's top, in thicknesses; below 0 the tallest billows rise over the horizon. */
  cloudCam: number;
  /** Raymarch steps: quality against cost. */
  cloudSteps: number;
  /** Clouds' render scale, upscaled to the canvas; they are soft, so 0.5 loses little. */
  cloudRes: number;
  /** Far clouds fading into the sky. */
  cloudHaze: number;
  cloudOpacity: number;
  /** Fade of the clouds towards the bottom of the screen, 0 = none. */
  cloudFade: number;
  /** Drift direction, in degrees (0 = towards the right, 90 = away from the camera). */
  cloudWind: number;
  /** Light absorbed through the cloud towards the sun; 0 = flat clouds. */
  cloudVolume: number;
  /** Sun elevation, in degrees: 90 = overhead, below in front of the camera (backlight), above behind it. */
  cloudSun: number;
  /** Scroll parallax: 0 = fixed to the screen, 1 = scrolls with the page. */
  cloudParallax: number;
  /** Share of the sky with a star, 0 = none. */
  stars: number;
  starBright: number;
  skyTop: string;
  /** Sky just over the clouds. */
  skyMid: string;
  /** Sky under the clouds. */
  skyBottom: string;
  cloudColor: string;
  /** Clouds away from the sun, where the volume absorbs the light. */
  cloudShadow: string;
  /** Mosaic tiles per viewport height. */
  meshTiles: number;
  /** 0 = smooth gradient, 1 = one flat colour per tile. */
  meshPixel: number;
  /** Light grid line between tiles, 0 = none. */
  meshLines: number;
  /** Diagonal shading inside each tile, lit from the top left. */
  meshRelief: number;
  /** Gradient size, in viewport heights. */
  meshScale: number;
  /** Colour separation: low blends the four colours, high gives distinct bands. */
  meshContrast: number;
  /** Scroll parallax: 0 = fixed to the screen, 1 = scrolls with the page. */
  meshParallax: number;
  meshVignette: number;
  meshA: string;
  meshB: string;
  meshC: string;
  meshD: string;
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
  /** Light of the scene's bright areas spreading through the glass; 0 = off. */
  glow: number;
  /** Glow radius, in CSS px. */
  glowSize: number;
  /**
   * A panel an orb has become one with, as much as its --orb-merge (0 to 1) says: its bevel width
   * (CSS px), lit in the orb's colour, up to `mergedEdge` of it at the edge; its rim, even all
   * around; and its tint's opacity.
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
   * Orb shown under the glass (source "orb"): redrawn here from its state whenever it changes,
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
 * Whether it wants another frame. The canvas is over the screen whenever it draws: a client point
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
  "uTime uScroll uResolution uImageSize uDir uM uBox uPos uView uTint uGlass uLiquid uThick uMatter uGlow uMerge uMerged uOrb uZ uVol uCloud uCloudShape uLight uWind uCloudFade uStars uSkyTop uSkyMid uSkyBottom uCloudColor uCloudShadow uMesh uMeshShape uMeshA uMeshB uMeshC uMeshD".split(
    " ",
  );

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export const defaults: GlassSettings = {
  glass: "gl",
  source: "shader",
  image: "",
  speed: 0,
  cloudSize: 2.5,
  cloudHeight: 0.5,
  cloudCover: 0.55,
  cloudDensity: 30,
  cloudErosion: 0.2,
  cloudThick: 1,
  cloudCam: 0.12,
  cloudSteps: 32,
  cloudRes: 0.5,
  cloudHaze: 0.1,
  cloudOpacity: 1,
  cloudFade: 0.3,
  cloudWind: 0,
  cloudVolume: 1.2,
  cloudSun: 110,
  cloudParallax: 0.1,
  stars: 0.5,
  starBright: 0.9,
  skyTop: "#000000",
  skyMid: "#0b2a9e",
  skyBottom: "#a8cdfa",
  cloudColor: "#ffffff",
  cloudShadow: "#7f9cd3",
  meshTiles: 22,
  meshPixel: 1,
  meshLines: 0.12,
  meshRelief: 0.5,
  meshScale: 1,
  meshContrast: 0.7,
  meshParallax: 0.3,
  meshVignette: 0.4,
  meshA: "#4146d8",
  meshB: "#7fe0c8",
  meshC: "#2633f5",
  meshD: "#d58fe6",
  dpr: 1.5,
  blur: 0.5,
  passes: 6,
  tint: "#ffffff",
  opacity: 0.41,
  grain: 0.04,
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
  glow: 1.3,
  glowSize: 70,
  mergedThick: 36,
  mergedColor: "#ffffff",
  mergedEdge: 0,
  mergedRim: 0.45,
  mergedOpacity: 0.41,
};

/** The glass of the panels under `root` (see GlassPanel), drawn in `canvas`, then `layers` over it. */
export function createRenderer(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  layers: ReadonlySet<Layer> = new Set(),
): Renderer | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;

  const s = { ...defaults };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let noise: Program, clouds: Program, mesh: Program, image: Program, down: Program, blur: Program, panel: Program;
  let gen: Program, march: Program;
  let tex: WebGLTexture | null = null;
  // Clouds: 3D noise built on first use, then the marched clouds at reduced resolution,
  // re-marched only when what they depend on changes (key).
  let noise3: WebGLTexture | null = null;
  let cloudT: Target | null = null;
  let cloudSize = [0, 0];
  let cloudKey = "";
  let cloudSet = 0;
  let img: HTMLImageElement | null = null;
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
  // Scene at canvas resolution (none for an orb), then two 1/4-resolution targets for the blur ping-pong.
  let targets: (Target | null)[] = [];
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

  const buildNoise = () => {
    const N = 64;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, N, N, N);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, N, N);
    gl.useProgram(gen.p);
    for (let z = 0; z < N; z++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z);
      gl.uniform1f(gen.u.uZ, (z + 0.5) / N);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteFramebuffer(f);
    gl.generateMipmap(gl.TEXTURE_3D);
    noise3 = t;
  };

  /** Marches the clouds into cloudT if the canvas size, time, scroll or settings changed. */
  const marchClouds = (w: number, h: number, ky: number) => {
    const cw = Math.max(1, Math.round(w * s.cloudRes));
    const ch = Math.max(1, Math.round(h * s.cloudRes));
    if (!noise3) buildNoise();
    if (!cloudT || cloudSize[0] != cw || cloudSize[1] != ch) {
      if (cloudT) {
        gl.deleteFramebuffer(cloudT[0]);
        gl.deleteTexture(cloudT[1]);
      }
      cloudT = fbo(cw, ch);
      cloudSize = [cw, ch];
      cloudKey = "";
    }
    const scroll = s.cloudParallax ? scrollY * ky * s.cloudRes : 0;
    const key = `${cw} ${ch} ${time} ${scroll} ${cloudSet}`;
    if (key == cloudKey) return;
    cloudKey = key;
    const a = (s.cloudWind * Math.PI) / 180;
    const sun = (s.cloudSun * Math.PI) / 180;
    bind(cloudT, cw, ch);
    gl.useProgram(march.p);
    gl.bindTexture(gl.TEXTURE_3D, noise3);
    gl.uniform1f(march.u.uTime, time);
    gl.uniform1f(march.u.uScroll, scroll);
    gl.uniform2f(march.u.uResolution, cw, ch);
    gl.uniform4f(march.u.uCloud, s.cloudSize, s.cloudHeight, s.cloudCover, s.cloudDensity);
    gl.uniform4f(march.u.uCloudShape, s.cloudSteps, s.cloudThick, s.cloudCam, s.cloudParallax);
    gl.uniform4f(march.u.uLight, s.cloudVolume, 0, Math.sin(sun), Math.cos(sun));
    gl.uniform2f(march.u.uWind, Math.cos(a), Math.sin(a));
    gl.uniform2f(march.u.uVol, s.cloudErosion, s.cloudHaze);
    gl.uniform3f(march.u.uCloudColor, ...rgb(s.cloudColor));
    gl.uniform3f(march.u.uCloudShadow, ...rgb(s.cloudShadow));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const upload = () => {
    if (!img) return;
    tex = texture(false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const init = () => {
    noise = program(BG_NOISE);
    clouds = program(BG_CLOUDS);
    gen = program(NOISE3D);
    march = program(CLOUD_MARCH);
    noise3 = cloudT = null;
    cloudKey = "";
    mesh = program(BG_MESH);
    image = program(BG_IMAGE);
    down = program(DOWN);
    blur = program(BLUR);
    panel = program(PANEL, PANEL_VERT);
    orbCopy = orbPaint = orbT = null;
    orbDirty = true;
    blurred = -1;
    generation++;
    tw = th = 0;
    upload();
  };

  const mark = () => root.classList.toggle("glass-on", s.glass == "gl" && !lost);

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
  // A live orb requests a frame itself whenever it changes.
  const animated = () => s.source != "image" && s.source != "orb" && s.speed > 0 && !reduced();
  const active = () => !lost && onScreen && !document.hidden;
  // A hosted orb drawn here: it fills the canvas, as its layer fills the screen.
  const hosting = () => s.source == "orb" && !!live?.hosted;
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

  const draw = (now = performance.now()) => {
    const t0 = performance.now();
    const hosted = hosting();
    const w = canvas.width;
    const h = canvas.height;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const kx = w / cw;
    const ky = h / ch;

    const quads: Quad[] = [];
    let sig = "";
    if (s.glass == "gl")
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
    // Image source: the sharp image is a fixed CSS layer under the canvas, moved by the
    // compositor so it never lags the scroll; the canvas only draws the glass, blurred from
    // its own copy of the image. No glass until that copy has loaded.
    // A live orb works the same way, with its canvas as the fixed layer.
    const orb = s.source == "orb";
    const css = orb || s.source == "image";
    if (css && !(orb ? live : img)) quads.length = 0;
    follow(hosted && !quads.length);

    const qw = Math.ceil(w / 4);
    const qh = Math.ceil(h / 4);
    // The sharp scene at the canvas's size, but for an orb, whose image is drawn otherwise.
    if (quads.length && (tw != w || th != h || !targets[0] != orb)) {
      for (const t of targets) {
        if (!t) continue;
        gl.deleteFramebuffer(t[0]);
        gl.deleteTexture(t[1]);
      }
      targets = [orb ? null : fbo(w, h), fbo(qw, qh), fbo(qw, qh)];
      tw = w;
      th = h;
      blurred = -1;
    }
    const [scene, a, b] = targets as Target[];

    // Background: straight to the screen when there is no glass to draw, unless CSS shows it.
    if (css && !hosted) {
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
    } else if (orb && live && quads.length) {
      // Straight at the blur's resolution, from the orb's state: reading its canvas from this
      // context would go through the CPU on WebKit, every frame.
      const r = live.canvas.getBoundingClientRect();
      const qx = qw / cw;
      const qy = qh / ch;
      orbCopy ??= orbPainter(gl, true);
      orbCopy.paint(live.frame(), a[0], qw, qh, [r.left * qx, (ch - r.bottom) * qy, r.width * qx, r.height * qy], pageColor);
    } else if (!css || quads.length) {
      const pr = css ? image : s.source == "clouds" ? clouds : s.source == "mesh" ? mesh : noise;
      if (pr == clouds) marchClouds(w, h, ky);
      bind(quads.length ? scene : null, w, h);
      gl.useProgram(pr.p);
      gl.uniform1f(pr.u.uTime, time);
      gl.uniform1f(pr.u.uScroll, scrollY * ky);
      gl.uniform2f(pr.u.uResolution, w, h);
      if (css) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform2f(pr.u.uImageSize, img!.naturalWidth, img!.naturalHeight);
      }
      if (pr == clouds) {
        gl.bindTexture(gl.TEXTURE_2D, cloudT![1]);
        gl.uniform4f(pr.u.uCloud, s.cloudSize, s.cloudHeight, s.cloudCover, s.cloudDensity);
        gl.uniform4f(pr.u.uCloudShape, s.cloudSteps, s.cloudThick, s.cloudCam, s.cloudParallax);
        gl.uniform2f(pr.u.uCloudFade, s.cloudOpacity, s.cloudFade);
        gl.uniform2f(pr.u.uStars, s.stars, s.starBright);
        gl.uniform3f(pr.u.uSkyTop, ...rgb(s.skyTop));
        gl.uniform3f(pr.u.uSkyMid, ...rgb(s.skyMid));
        gl.uniform3f(pr.u.uSkyBottom, ...rgb(s.skyBottom));
      }
      if (pr == mesh) {
        gl.uniform4f(pr.u.uMesh, s.meshTiles, s.meshPixel, s.meshLines, s.meshRelief);
        gl.uniform4f(pr.u.uMeshShape, s.meshScale, s.meshContrast, s.meshParallax, s.meshVignette);
        gl.uniform3f(pr.u.uMeshA, ...rgb(s.meshA));
        gl.uniform3f(pr.u.uMeshB, ...rgb(s.meshB));
        gl.uniform3f(pr.u.uMeshC, ...rgb(s.meshC));
        gl.uniform3f(pr.u.uMeshD, ...rgb(s.meshD));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    if (quads.length) {
      if (!orb) pass(down, scene, a, qw, qh);
      for (let i = 0; blurAgain && i < s.passes; i++) {
        pass(blur, a, b, qw, qh, s.blur, 0);
        pass(blur, b, a, qw, qh, 0, s.blur);
      }

      // Composite: the sharp scene (unless CSS shows it), then each panel over it.
      if (!css) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene[0]);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }

      bind(null, w, h);
      gl.useProgram(panel.p);
      gl.bindTexture(gl.TEXTURE_2D, a[1]);
      gl.uniform2f(panel.u.uResolution, w, h);
      gl.uniform2f(panel.u.uView, cw, ch);
      gl.uniform1f(panel.u.uThick, s.thick);
      gl.uniform1f(panel.u.uMatter, s.matter);
      gl.uniform2f(panel.u.uGlow, s.glow, s.glowSize);
      gl.uniform4f(panel.u.uTint, ...rgb(s.tint), s.opacity);
      gl.uniform4f(panel.u.uMerged, s.mergedThick, s.mergedRim, s.mergedOpacity, s.mergedEdge);
      gl.uniform3f(panel.u.uOrb, ...rgb(s.mergedColor));
      gl.enable(gl.BLEND);
      // Premultiplied output, so antialiased edges composite cleanly over the CSS image.
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      for (const [bb, m, size, x, y, r, a, l, merge] of quads) {
        // Scissor to the transformed bounding box.
        gl.scissor(
          Math.floor(bb.left * kx) - 1,
          Math.floor((ch - bb.bottom) * ky) - 1,
          Math.ceil(bb.width * kx) + 2,
          Math.ceil(bb.height * ky) + 2,
        );
        gl.uniformMatrix4fv(panel.u.uM, false, m);
        gl.uniform4fv(panel.u.uBox, size);
        gl.uniform2f(panel.u.uPos, x, y);
        gl.uniform4f(panel.u.uGlass, r, s.grain, s.rim, a);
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

    frames++;
    cpu += performance.now() - t0;
  };

  function frame(now: number) {
    raf = 0;
    if (!active()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    if (!reduced()) time += dt * s.speed;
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
    if (animated() || changed || liquid || layered) request();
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
  // Tuning variables or mode classes changed on the root: the panels' transforms may have too.
  const ao = new MutationObserver(request);
  ao.observe(root, { attributeFilter: ["style", "class"] });

  addEventListener("scroll", onScroll, { passive: true });
  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerout", onOut);
  // A CSS transition or animation starting on a panel: render until its transform settles.
  root.addEventListener("transitionrun", request);
  root.addEventListener("animationstart", request);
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
      cloudSet++;
      blurred = -1;
      mark();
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
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", request);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      root.classList.remove("glass-on");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
