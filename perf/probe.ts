/**
 * What the bench measures from the browser, whatever the page: installed before the page's own
 * scripts (addInitScript), so self-contained. Read in the page as `__probe`.
 * Always: the rAF clock while a step records (begin, end), and the browser's own entries (largest
 * contentful paint, layout shifts, long tasks, paints).
 * With `instrument`: what the page's WebGL asks of the GPU (contexts, objects, draws, uploads,
 * shader builds), its rAF loops and the visitor's inputs. Their cost is part of the
 * instrumentation, which the bench can turn off to measure it (see bench.ts).
 * Without `webgl2`, the page gets no WebGL2 context.
 */

export type ProbeOptions = { instrument: boolean; webgl2: boolean };

/** What the page holds and has asked for, at a time: the GPU's share only with `instrument`. */
export type Snapshot = {
  /** WebGL contexts made and neither lost nor collected. */
  contexts: number;
  /**
   * Of them, those whose canvas has left the document: dropped without being lost, they hold the
   * GPU's memory until the browser collects them, which WebKit may not do for long.
   */
  detached: number;
  /** WebGL objects alive, then made since the page loaded, by kind (Texture, Framebuffer…). */
  objects: Record<string, number>;
  created: Record<string, number>;
  /** Since the page loaded: draws (blits included), framebuffers bound to draw in, texture uploads. */
  draws: number;
  binds: number;
  uploads: number;
  /** ms spent in compiling and linking shaders, their status and uniforms included. */
  build: number;
  /** rAF callbacks asked for and not yet run, then run since the page loaded. */
  loops: number;
  callbacks: number;
  /** <canvas> in the document. */
  canvases: number;
  /** The GPU as WebGL names it, once a context is made. */
  gpu: string | null;
};

export type Entries = {
  /** Largest contentful paint candidates' times. */
  lcp: number[];
  /** Layout shifts without a recent input: time, value. */
  shifts: [number, number][];
  /** Long tasks: start, duration. */
  long: [number, number][];
  paint: [string, number][];
  /** Entry types this browser does not give. */
  unsupported: string[];
};

export type Ticks = { t: number[]; scrollY: number[] };

export type Probe = {
  /** A step begins: records the rAF clock if `raf`, and forgets the inputs unless `keep`. */
  begin(raf: boolean, keep?: boolean): void;
  /** The step ends: its rAF clock, its inputs (type, time), and the entries since the page loaded. */
  end(): { ticks: Ticks | null; inputs: [string, number][]; entries: Entries };
  snapshot(): Snapshot | null;
  /** Loses every live context, as a GPU reset would; restore() gives them back. */
  lose(): number;
  restore(): void;
  /** The page as hidden (another tab, the app in the background), then shown again. */
  hide(): void;
  show(): void;
  /**
   * Waits for the first change of `attribute` under `selector` (on an element matching `match`),
   * in at most 5 s: watch() returns at once, then changed() gives its time, or null.
   */
  watch(selector: string, attribute: string, match?: string): void;
  changed(): Promise<number | null>;
};

declare global {
  interface Window {
    __probe?: Probe;
  }
}

export function probe({ instrument, webgl2 }: ProbeOptions) {
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);

  let ticks: Ticks | null = null;

  const entries: Entries = { lcp: [], shifts: [], long: [], paint: [], unsupported: [] };
  const observe = (type: string, add: (e: PerformanceEntry) => void) => {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) entries.unsupported.push(type);
    else new PerformanceObserver((list) => list.getEntries().forEach(add)).observe({ type, buffered: true });
  };
  observe("largest-contentful-paint", (e) => entries.lcp.push(e.startTime));
  observe("layout-shift", (e) => {
    const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
    if (!shift.hadRecentInput) entries.shifts.push([shift.startTime, shift.value]);
  });
  observe("longtask", (e) => entries.long.push([e.startTime, e.duration]));
  observe("paint", (e) => entries.paint.push([e.name, e.startTime]));

  const getContext = HTMLCanvasElement.prototype.getContext;
  if (!webgl2)
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type == "webgl2" ? null : getContext.call(this, type, ...(rest as []));
    } as typeof getContext;

  // The GPU's share: each context's live objects, counted again from 0 when it is lost.
  type GL = WebGL2RenderingContext | WebGLRenderingContext;
  const kinds = ["Texture", "Framebuffer", "Buffer", "Program", "Shader", "Renderbuffer", "Query", "VertexArray"];
  const contexts: WeakRef<GL>[] = [];
  const seen = new WeakSet<GL>();
  const live = new WeakMap<GL, Record<string, number>>();
  // Each object's context and that context's loss count when it was made: one made before a loss died with it.
  const owners = new WeakMap<object, [GL, number]>();
  const losses = new WeakMap<GL, number>();
  const created: Record<string, number> = Object.fromEntries(kinds.map((k) => [k, 0]));
  // Kept from before the loss: a lost context gives no extension.
  let lost: (WEBGL_lose_context | null)[] = [];
  let [draws, binds, uploads, build, callbacks] = [0, 0, 0, 0, 0];
  let gpu: string | null = null;
  const pending = new Set<number>();
  let inputs: [string, number][] = [];
  let result: Promise<number | null> = Promise.resolve(null);

  if (instrument) {
    // rAF callbacks asked for and not yet run: the page's loops.
    window.requestAnimationFrame = (cb) => {
      const id = raf((t) => {
        pending.delete(id);
        callbacks++;
        cb(t);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      caf(id);
    };

    const zero = () => Object.fromEntries(kinds.map((k) => [k, 0]));
    const made = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const gl = made.apply(this, args as never) as unknown;
      if ((gl instanceof WebGL2RenderingContext || gl instanceof WebGLRenderingContext) && !seen.has(gl)) {
        seen.add(gl);
        contexts.push(new WeakRef(gl));
        live.set(gl, zero());
        losses.set(gl, 0);
        this.addEventListener("webglcontextlost", () => {
          live.set(gl, zero());
          losses.set(gl, losses.get(gl)! + 1);
        });
        if (gpu == null) {
          const info = gl.getExtension("WEBGL_debug_renderer_info");
          gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
        }
      }
      return gl;
    } as typeof made;

    for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype] as unknown as Record<string, unknown>[]) {
      const wrap = (name: string, around: (call: () => unknown, gl: GL, args: unknown[]) => unknown) => {
        const fn = proto[name] as ((...a: unknown[]) => unknown) | undefined;
        if (!fn) return;
        proto[name] = function (this: GL, ...args: unknown[]) {
          return around(() => fn.apply(this, args), this, args);
        };
      };
      for (const kind of kinds) {
        wrap(`create${kind}`, (call, gl) => {
          const o = call();
          if (o) {
            created[kind]++;
            live.get(gl)![kind]++;
            owners.set(o as object, [gl, losses.get(gl)!]);
          }
          return o;
        });
        wrap(`delete${kind}`, (call, gl, [o]) => {
          const owner = o ? owners.get(o as object) : undefined;
          if (owner && owner[1] == losses.get(gl)) live.get(gl)![kind]--;
          if (owner) owners.delete(o as object);
          return call();
        });
      }
      for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "blitFramebuffer"])
        wrap(name, (call) => (draws++, call()));
      wrap("bindFramebuffer", (call, gl, [target]) => {
        if (target != (gl as WebGL2RenderingContext).READ_FRAMEBUFFER) binds++;
        return call();
      });
      for (const name of ["texImage2D", "texSubImage2D", "texStorage2D"]) wrap(name, (call) => (uploads++, call()));
      // The driver may defer a build to the first call that needs it: each of these is timed.
      for (const name of ["compileShader", "linkProgram", "getShaderParameter", "getProgramParameter", "getUniformLocation"])
        wrap(name, (call) => {
          const t = performance.now();
          const r = call();
          build += performance.now() - t;
          return r;
        });
    }

    for (const type of ["pointerdown", "pointermove", "pointerup", "wheel", "touchstart", "keydown", "scroll"])
      addEventListener(type, (e) => inputs.push([type, e.timeStamp]), { capture: true, passive: true });
  }

  const alive = () => contexts.map((r) => r.deref()).filter((gl): gl is GL => !!gl && !gl.isContextLost());

  // The page's visibility, as the browser would give it hidden.
  const visibility = (hidden: boolean) => {
    if (hidden) {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    } else {
      delete (document as { hidden?: boolean }).hidden;
      delete (document as { visibilityState?: string }).visibilityState;
    }
    document.dispatchEvent(new Event("visibilitychange"));
  };

  const api: Probe = {
    begin(record, keep) {
      if (!keep) inputs = [];
      ticks = null;
      if (record) {
        const into: Ticks = (ticks = { t: [], scrollY: [] });
        // Stops with its own step: the last step's may still be waiting for its frame.
        const tick = (t: number) => {
          if (ticks != into) return;
          into.t.push(t);
          into.scrollY.push(scrollY);
          raf(tick);
        };
        raf(tick);
      }
    },
    end() {
      const r = { ticks, inputs, entries };
      ticks = null;
      return r;
    },
    snapshot() {
      if (!instrument) return null;
      const objects: Record<string, number> = Object.fromEntries(kinds.map((k) => [k, 0]));
      const gls = alive();
      for (const gl of gls) for (const k of kinds) objects[k] += live.get(gl)![k];
      return {
        contexts: gls.length,
        detached: gls.filter((gl) => gl.canvas instanceof HTMLCanvasElement && !gl.canvas.isConnected).length,
        objects,
        created: { ...created },
        draws,
        binds,
        uploads,
        build,
        loops: pending.size,
        callbacks,
        canvases: document.querySelectorAll("canvas").length,
        gpu,
      };
    },
    lose() {
      lost = alive().map((gl) => gl.getExtension("WEBGL_lose_context"));
      for (const ext of lost) ext?.loseContext();
      return lost.length;
    },
    restore() {
      for (const ext of lost) ext?.restoreContext();
      lost = [];
    },
    hide: () => visibility(true),
    show: () => visibility(false),
    watch(selector, attribute, match) {
      const root = document.querySelector(selector);
      result = new Promise((resolve) => {
        if (!root) return resolve(null);
        const mo = new MutationObserver((records) => {
          if (records.some((r) => !match || (r.target as Element).matches(match))) {
            mo.disconnect();
            resolve(performance.now());
          }
        });
        mo.observe(root, { subtree: true, attributeFilter: [attribute] });
        setTimeout(() => {
          mo.disconnect();
          resolve(null);
        }, 5000);
      });
    },
    changed: () => result,
  };
  window.__probe = api;
}
