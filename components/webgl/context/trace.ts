/**
 * The timestamped trace of the page's WebGL, kept in memory while `?perf=1` is on (see perf.ts):
 * what the renderer drew in each of its frames, what RisingScene read of the scroll, and the
 * glass shown or not. Nothing is logged as it is recorded, and nothing is read back from the GPU
 * but a timer query's result, once it is there. Read with export(), as JSON.
 */

/** A frame drawn by the renderer (see createRenderer). */
type FrameRecord = {
  /** rAF time of the frame, then when its drawing ended, ms. */
  t: number;
  end: number;
  /** CPU ms of its drawing; GPU ms where the context has a timer, once its result is in. */
  cpu: number;
  gpu: number | null;
  /** Canvas size, px. */
  w: number;
  h: number;
  /** Panels drawn, and layers drawn over the orb. */
  panels: number;
  layers: number;
  /** The hosted orb painted again, and the blur under the glass made again. */
  painted: boolean;
  blurred: boolean;
  /** The canvas's translateY, which keeps it over the viewport (see follow in createRenderer), CSS px. */
  follow: number;
  /** The scroll the orb's light was drawn for (OrbSettings.meshLightScroll); null without a hosted orb. */
  light: number | null;
  /** Largest gap between a panel's box on the page and the one drawn for it, CSS px (see gap). */
  align: number;
  /** The page as the frame was drawn: its scroll, the window's and the visual viewport's heights, CSS px. */
  scrollY: number;
  vh: number;
  vvh: number | null;
};

/** The scroll as RisingScene read it, in screen heights (`value`), and the page then. */
type ScrollRecord = { t: number; value: number; scrollY: number; vh: number; vvh: number | null };

type EventRecord = { t: number; name: string };

/** A panel as the renderer draws it: its box on the page, its CSS matrix, [size, origin], its layout x, y. */
type Panel = readonly [DOMRect, Float32Array, number[], number, number, ...unknown[]];

/** What the renderer gives of a frame, besides its panels. */
type Drawn = Pick<FrameRecord, "w" | "h" | "layers" | "painted" | "blurred" | "follow" | "light">;

export type Trace = ReturnType<typeof createTrace>;

/**
 * Largest gap, CSS px, between each panel's box on the page and its quad as panel.vert.glsl
 * places it: the same corners, through the same matrix, from the same layout position.
 */
const gap = (panels: readonly Panel[]) => {
  let most = 0;
  for (const [box, m, [w, h, ox, oy], x, y] of panels) {
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [vx, vy] of [
      [-ox, -oy],
      [w - ox, -oy],
      [-ox, h - oy],
      [w - ox, h - oy],
    ]) {
      const pw = m[3] * vx + m[7] * vy + m[15];
      const px = (m[0] * vx + m[4] * vy + m[12]) / pw + x + ox;
      const py = (m[1] * vx + m[5] * vy + m[13]) / pw + y + oy;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
    most = Math.max(
      most,
      Math.abs(left - box.left),
      Math.abs(top - box.top),
      Math.abs(right - box.right),
      Math.abs(bottom - box.bottom),
    );
  }
  return most;
};

/** A trace for the page; `variant` is the diagnostic variant it runs with (see perf.ts). */
export function createTrace(variant: { off: string[]; res: number }) {
  let frames: FrameRecord[] = [];
  let scrolls: ScrollRecord[] = [];
  let events: EventRecord[] = [];
  // Frames past what the trace keeps, about 14 minutes at 60 Hz.
  let dropped = 0;
  // The GPU timer's queries in flight, and the frame each times; whether a context had a timer.
  let pending: [WebGL2RenderingContext, WebGLQuery, FrameRecord][] = [];
  let timed: boolean | null = null;
  let query: WebGLQuery | null = null;

  // Asked for again each time: a context restored after a loss has to enable it again.
  const timer = (gl: WebGL2RenderingContext) => {
    const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    timed ||= !!ext;
    return ext;
  };

  // The results in, without waiting for any: those of a lost context, or of a disjoint run, are dropped.
  const collect = () => {
    pending = pending.filter(([gl, q, record]) => {
      if (gl.isContextLost()) return false;
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true;
      if (!gl.getParameter(timer(gl)!.GPU_DISJOINT_EXT)) record.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(q);
      return false;
    });
  };

  return {
    /** At the start of a frame's drawing: times it on the GPU, where the context can. */
    begin(gl: WebGL2RenderingContext) {
      collect();
      const ext = timer(gl);
      if (!ext) return;
      query = gl.createQuery();
      if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    },

    /** At the end of a frame's drawing: its rAF time `t`, `t0` when its drawing began, its panels. */
    frame(gl: WebGL2RenderingContext, t: number, t0: number, panels: readonly Panel[], drawn: Drawn) {
      const end = performance.now();
      const record: FrameRecord = {
        t,
        end,
        cpu: end - t0,
        gpu: null,
        ...drawn,
        panels: panels.length,
        align: gap(panels),
        scrollY,
        vh: innerHeight,
        vvh: visualViewport?.height ?? null,
      };
      if (query) {
        gl.endQuery(timer(gl)!.TIME_ELAPSED_EXT);
        pending.push([gl, query, record]);
        query = null;
      }
      if (frames.length < 50_000) frames.push(record);
      else dropped++;
    },

    /** RisingScene read the scroll: `value` in screen heights, as it gives it to the orb. */
    scroll(value: number) {
      scrolls.push({ t: performance.now(), value, scrollY, vh: innerHeight, vvh: visualViewport?.height ?? null });
    },

    event(name: string) {
      events.push({ t: performance.now(), name });
    },

    /** A named point in the trace, for the bench's steps or a gesture made by hand. */
    mark(name: string) {
      events.push({ t: performance.now(), name: `mark:${name}` });
    },

    /** Forgets what was recorded; GPU times still in flight go to frames no longer kept. */
    reset() {
      frames = [];
      scrolls = [];
      events = [];
      dropped = 0;
    },

    /** What was recorded, as JSON; times in ms from the page's time origin, as performance.now(). */
    export() {
      collect();
      return {
        page: location.pathname,
        dpr: devicePixelRatio,
        variant,
        gpu: timed == null ? "unknown" : timed ? "available" : "unavailable",
        frames,
        scrolls,
        events,
        dropped,
      };
    },
  };
}
