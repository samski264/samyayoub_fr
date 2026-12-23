import type { Limits, StepData } from "./bench";

/*
 * What a step's raw data says: its metrics, as the report gives them and as the bench holds them
 * within a step's limits (see bench.ts). Lower = less, not always better:
 * - raf.*: the rAF clock, the browser's cadence: intervals p50, p95, p99 (ms), share over 33.3 ms,
 *   longest run of intervals over 1.5 × p50 (stalls in a row);
 * - frames.*: the renderer's frames (trace): count, CPU ms p50, p95 and mean (WebKit gives its
 *   clock to the ms only: there, the mean), GPU ms p50 and p95 (null: unavailable), the hosted orb
 *   painted again, the blur made again, the largest gap between a panel's box and its glass
 *   (align, CSS px);
 * - sync.*: from the scroll read to the first frame drawing the light for it, ms;
 * - scroll.*: the scroll's positions as the renderer's frames got them while the page moved: ms
 *   from one to the next (gap: a frame's time when none is lost), share of the frames drawn for a
 *   position already drawn (stale), CSS px the page went from one to the next (jump): as far as
 *   the canvas went with the page before a frame put it back over the screen; in the steps a
 *   finger moves the page in only (a wheel or a script moves it a step at a time);
 * - gl.*: what was asked of the GPU over the step: draws, framebuffers bound, uploads, objects
 *   made (reallocations), ms of shader builds; per frame where it says so;
 * - cdp.*: Chromium's layouts and style recalcs, and its script, layout and task times (ms);
 * - any other name: a value the scenario measured itself (see its file).
 */

export type Metrics = Record<string, number | null>;

export const quantile = (sorted: number[], p: number) => {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const [lo, hi] = [Math.floor(i), Math.ceil(i)];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};

export const sort = (values: (number | null)[]) =>
  values.filter((v): v is number => v != null && Number.isFinite(v)).sort((a, b) => a - b);

const p = (values: (number | null)[], at: number) => quantile(sort(values), at);

/** Whether `v` is within a limit: at its `min` or more, at its `max` or less. Without a value, it is not. */
export const within = (v: number | null, { min, max }: Limits[string]) =>
  v != null && (min == null || v >= min) && (max == null || v <= max);

/** From each new scroll read to the first frame drawing the light for it, ms. */
function lags(trace: NonNullable<StepData["trace"]>) {
  const out: number[] = [];
  let drawn: number | null = null;
  for (const f of trace.frames) {
    if (f.light == null || f.light === drawn) continue;
    drawn = f.light;
    const read = trace.scrolls.findLast((s) => s.value === f.light && s.t <= f.end);
    if (read) out.push(f.end - read.t);
  }
  return out;
}

/**
 * The scroll's positions as the frames got them while the page moved: from one new position to the
 * next, the ms (gaps) and the CSS px (jumps), and the share of the frames drawn in between for a
 * position already drawn (stale). Moving: the page going a px a frame or more in between, and no
 * finger laid in between (at one of `touches`): the page had stopped for it.
 */
function moves(frames: NonNullable<StepData["trace"]>["frames"], touches: number[]) {
  const [gaps, jumps]: number[][] = [[], []];
  let [stale, drawn, last] = [0, 0, 0];
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].scrollY == frames[i - 1].scrollY) continue;
    const [gap, jump, n] = [frames[i].t - frames[last].t, Math.abs(frames[i].scrollY - frames[last].scrollY), i - last];
    if (last && jump >= n && !touches.some((t) => t > frames[last].t && t <= frames[i].t)) {
      gaps.push(gap);
      jumps.push(jump);
      stale += n - 1;
      drawn += n;
    }
    last = i;
  }
  return { gaps, jumps, stale: drawn ? stale / drawn : null };
}

/** A pass's metrics (see the header). */
export function metrics(d: StepData): Metrics {
  const m: Metrics = {};
  if (d.ticks && d.ticks.t.length > 2) {
    const iv = d.ticks.t.slice(1).map((t, i) => t - d.ticks!.t[i]);
    const median = p(iv, 0.5)!;
    let [run, longest] = [0, 0];
    for (const v of iv) longest = Math.max(longest, (run = v > 1.5 * median ? run + 1 : 0));
    Object.assign(m, {
      "raf.p50": median,
      "raf.p95": p(iv, 0.95),
      "raf.p99": p(iv, 0.99),
      "raf.over33": iv.filter((v) => v > 1000 / 30).length / iv.length,
      "raf.stalls": longest,
    });
  }
  const frames = d.trace?.frames ?? [];
  if (d.trace) {
    const sync = lags(d.trace);
    // By a finger only: a wheel or a script moves the page a step at a time, and the frames in
    // between rightly get no new position. A trace exported by hand is taken for a finger's.
    const touches = d.inputs.filter(([type]) => type == "touchstart").map(([, t]) => t);
    const { gaps, jumps, stale } = d.meta.gesture && !touches.length ? { gaps: [], jumps: [], stale: null } : moves(frames, touches);
    Object.assign(m, {
      "frames.count": frames.length,
      "frames.cpu.p50": p(frames.map((f) => f.cpu), 0.5),
      "frames.cpu.p95": p(frames.map((f) => f.cpu), 0.95),
      "frames.cpu.mean": frames.length ? frames.reduce((sum, f) => sum + f.cpu, 0) / frames.length : null,
      "frames.gpu.p50": p(frames.map((f) => f.gpu), 0.5),
      "frames.gpu.p95": p(frames.map((f) => f.gpu), 0.95),
      "frames.painted": frames.filter((f) => f.painted).length,
      "frames.blurred": frames.filter((f) => f.blurred).length,
      "frames.align.p95": p(frames.map((f) => f.align), 0.95),
      "frames.align.max": frames.length ? Math.max(...frames.map((f) => f.align)) : null,
      "sync.p50": p(sync, 0.5),
      "sync.p95": p(sync, 0.95),
      "sync.max": sync.length ? Math.max(...sync) : null,
      "scroll.gap.p95": p(gaps, 0.95),
      "scroll.gap.max": gaps.length ? Math.max(...gaps) : null,
      "scroll.stale": stale,
      "scroll.jump.p95": p(jumps, 0.95),
      "scroll.jump.max": jumps.length ? Math.max(...jumps) : null,
    });
  }
  if (d.after) {
    // Without a snapshot before (the cold load), from 0 with the page.
    const [a, b] = [d.after, d.before ?? { ...d.after, created: {}, draws: 0, binds: 0, uploads: 0, build: 0 }];
    const made = Object.keys(a.created).reduce((n, k) => (k == "Query" ? n : n + a.created[k] - (b.created[k] ?? 0)), 0);
    const per = (n: number) => (frames.length ? n / frames.length : null);
    Object.assign(m, {
      "gl.draws": a.draws - b.draws,
      "gl.draws.perFrame": per(a.draws - b.draws),
      "gl.binds.perFrame": per(a.binds - b.binds),
      "gl.uploads": a.uploads - b.uploads,
      "gl.created": made,
      "gl.build": a.build - b.build,
    });
  }
  for (const [k, v] of Object.entries(d.cdp ?? {})) m[`cdp.${k}`] = v;
  Object.assign(m, d.values);
  return m;
}
