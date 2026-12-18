// Runs a pen.dev shader fill (WebGL 1, as in the editor) on a canvas, so a .glsl file from the
// design and the uniforms set on its node render the same here.
// Supported annotations: @default, @resolution, @content (the image below the shader).

export type UniformValue = number | string | readonly number[];
export type Uniforms = Record<string, UniformValue>;

/**
 * Image fill under the shader, cover-fitted like in pen.dev. `transform` is the fill's
 * [a, b, c, d, e, f]: the box the image covers is scaled by (a, d) and moved by (e, f), in node sizes.
 */
export type PenImage = { src: string; transform?: readonly number[] };

export type PenShader = {
  /** Numbers ease to their new value over `ms`; the first call applies at once. */
  set: (uniforms: Uniforms, ms?: number) => void;
  destroy: () => void;
};

type Decl = { name: string; type: string; tags: Record<string, string> };

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

// A doc comment only belongs to the uniform right after it.
const DECL = /(?:\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*)?uniform\s+(\w+)\s+(\w+)\s*;/g;

const parse = (source: string): Decl[] =>
  [...source.matchAll(DECL)].map(([, doc = "", type, name]) => ({
    name,
    type,
    tags: Object.fromEntries([...doc.matchAll(/@(\w+)[ \t]*([^\n]*)/g)].map(([, k, v]) => [k, v.trim()])),
  }));

const value = (s: string): UniformValue => (s.startsWith("#") ? s : s.includes(",") ? s.split(",").map(Number) : +s);

/** Hex colours are sRGB in 0..1, as pen.dev passes them: the shaders linearise themselves. */
const vec = (v: UniformValue, size: number): number[] => {
  const a =
    typeof v == "string"
      ? [1, 3, 5, 7].filter((i) => i < v.length).map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
      : typeof v == "number"
        ? [v]
        : [...v];
  while (a.length < size) a.push(a.length == 3 ? 1 : 0);
  return a.slice(0, size);
};

const ease = (t: number) => 1 - (1 - t) ** 3;

export function createPenShader(
  canvas: HTMLCanvasElement,
  source: string,
  { image, dpr = 2, bands = 1 }: { image?: PenImage; dpr?: number; bands?: number } = {},
): PenShader | null {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const decls = parse(source);
  const content = decls.find((d) => d.type == "sampler2D" && "content" in d.tags)?.name;
  let values: Uniforms = Object.fromEntries(
    decls.filter((d) => d.tags.default != null).map((d) => [d.name, value(d.tags.default)]),
  );
  let from: Uniforms = {};
  let to: Uniforms = {};
  let t0 = 0;
  let duration = 0;
  let tweening = false;
  let drawn = false;

  let program: WebGLProgram | null = null;
  let locations: Record<string, WebGLUniformLocation | null> = {};
  let texture: WebGLTexture | null = null;
  let picture: HTMLImageElement | null = null;
  // Next band to draw, from the top; -1 when the frame is complete.
  let pending = -1;
  let raf = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  const init = () => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, source],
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
    program = p;
    locations = Object.fromEntries(decls.map((d) => [d.name, gl.getUniformLocation(p, d.name)]));
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    texture = null;
    upload();
  };

  /** Draws the image at the canvas size, as the node would show it, and binds it on unit 0. */
  const upload = () => {
    if (!picture || !canvas.width || !canvas.height) return;
    const w = canvas.width;
    const h = canvas.height;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const [a, , , d, e, f] = image?.transform ?? [1, 0, 0, 1, 0, 0];
    const k = Math.max((a * w) / picture.naturalWidth, (d * h) / picture.naturalHeight);
    const iw = picture.naturalWidth * k;
    const ih = picture.naturalHeight * k;
    c.getContext("2d")!.drawImage(picture, e * w + (a * w - iw) / 2, f * h + (d * h - ih) / 2, iw, ih);
    texture ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  };

  const apply = () => {
    for (const d of decls) {
      const loc = locations[d.name];
      if (!loc) continue;
      if (d.type == "sampler2D") {
        gl.uniform1i(loc, 0);
        continue;
      }
      const v = "resolution" in d.tags ? [canvas.width, canvas.height] : values[d.name];
      if (v == null) continue;
      const size = +(d.type.match(/\d$/)?.[0] ?? 1);
      const data = vec(v, size);
      if (d.type.startsWith("i")) [gl.uniform1iv, gl.uniform2iv, gl.uniform3iv, gl.uniform4iv][size - 1].call(gl, loc, data.map(Math.round));
      else [gl.uniform1fv, gl.uniform2fv, gl.uniform3fv, gl.uniform4fv][size - 1].call(gl, loc, data);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (tweening) {
      const t = duration > 0 ? Math.min((now - t0) / duration, 1) : 1;
      const k = ease(t);
      values = { ...values, ...to };
      for (const [name, a] of Object.entries(from)) {
        const b = to[name];
        if (typeof a == "number" && typeof b == "number") values[name] = a + (b - a) * k;
      }
      tweening = t < 1;
      pending = 0;
    }
    if (pending >= 0 && program && (!content || texture)) {
      const W = canvas.width;
      const H = canvas.height;
      // A tween redraws every frame, so it can't wait for the bands.
      const n = tweening ? 1 : bands;
      const top = Math.floor((H * pending) / n);
      const bottom = Math.floor((H * (pending + 1)) / n);
      gl.viewport(0, 0, W, H);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, H - bottom, W, bottom - top);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      apply();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pending = pending + 1 < n ? pending + 1 : -1;
      drawn = true;
    }
    if (tweening || pending >= 0) raf = requestAnimationFrame(frame);
  };

  const redraw = () => {
    pending = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const k = Math.min(devicePixelRatio, dpr);
    const w = Math.max(1, Math.round(canvas.clientWidth * k));
    const h = Math.max(1, Math.round(canvas.clientHeight * k));
    if (canvas.width == w && canvas.height == h) return;
    canvas.width = w;
    canvas.height = h;
    upload();
    redraw();
  };

  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const restored = () => {
    init();
    redraw();
  };

  if (image) {
    const img = new Image();
    img.src = image.src;
    img
      .decode()
      .then(() => {
        picture = img;
        upload();
        redraw();
      })
      .catch(() => {});
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  init();
  resize();

  return {
    set: (next, ms = 0) => {
      from = { ...values };
      to = next;
      t0 = performance.now();
      duration = drawn && !motion.matches ? ms : 0;
      tweening = true;
      if (!raf) raf = requestAnimationFrame(frame);
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
