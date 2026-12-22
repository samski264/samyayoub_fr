import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { StepData } from "./bench";

/*
 * What the bench's raw results say: each step's metrics by pass, then their median and
 * interquartile range over the passes, by project (browser × profile), scenario and step.
 *
 *   node perf/report.mts perf/results/<label>
 *   node perf/report.mts perf/results/<reference> perf/results/<candidate> --metric <name> [--higher]
 *
 * A trace exported by hand from a phone's console (see ios.md) is read too, filed the same way:
 * there, the trace's metrics alone.
 * With two labels: the comparison of the plan, on the target metric chosen before the test, lower
 * being better unless --higher. The passes are paired in the order they ran (reference and
 * candidate alternated on the same device). A gain is kept when the median of the pairs' gains
 * passes the reference's interquartile range and at least 4 pairs in 5 improve (never on fewer
 * than 4 pairs); the same rule finds a confirmed change on every other metric, listed to be judged.
 * Metrics (lower = less, not always better):
 * - raf.*: the rAF clock, the browser's cadence: intervals p50, p95, p99 (ms), share over 33.3 ms,
 *   longest run of intervals over 1.5 × p50 (stalls in a row);
 * - frames.*: the renderer's frames (trace): count, CPU ms p50, p95 and mean (WebKit gives its
 *   clock to the ms only: there, the mean), GPU ms p50 and p95 (null: unavailable), the hosted orb
 *   painted again, the blur made again, the largest gap between a panel's box and its glass
 *   (align, CSS px);
 * - sync.*: from the scroll read to the first frame drawing the light for it, ms;
 * - gl.*: what was asked of the GPU over the step: draws, framebuffers bound, uploads, objects
 *   made (reallocations), ms of shader builds; per frame where it says so;
 * - cdp.*: Chromium's layouts and style recalcs, and its script, layout and task times (ms);
 * - any other name: a value the scenario measured itself (see its file).
 */

type Metrics = Record<string, number | null>;
type Group = { key: string; passes: StepData[] };

const quantile = (sorted: number[], p: number) => {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const [lo, hi] = [Math.floor(i), Math.ceil(i)];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};

const sort = (values: (number | null)[]) => values.filter((v): v is number => v != null && Number.isFinite(v)).sort((a, b) => a - b);

const p = (values: (number | null)[], at: number) => quantile(sort(values), at);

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

/** A pass's metrics (see the header). */
function metrics(d: StepData): Metrics {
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

/**
 * A trace exported by hand from the console (`__perf.export()`, see ios.md), filed as the bench
 * files a step: <device>/<scenario>/<step>/<name>.json. Read as a step with the trace alone: no
 * rAF clock, no WebGL counts, no condition known but the screen's density and the variant.
 */
function exported(trace: NonNullable<StepData["trace"]>, file: string, startedAt: string): StepData {
  const folders = file.split(path.sep).slice(0, -1);
  const [project, scenario, step] = folders.length >= 3 ? folders.slice(-3) : ["manuel", "trace", path.basename(file, ".json")];
  const { off, res } = trace.variant;
  const variant = [off.length ? `off=${off}` : "", res != 1 ? `res=${res}` : ""].filter(Boolean).join("&") || null;
  const meta: Partial<StepData["meta"]> = { project, scenario, step, browser: "trace exportée", dpr: trace.dpr, instrumented: true, variant, url: trace.page, startedAt };
  const entries = { lcp: [], shifts: [], long: [], paint: [], unsupported: [] };
  return { meta: meta as StepData["meta"], values: {}, ticks: null, inputs: [], entries, before: null, after: null, cdp: null, trace };
}

/** Every step's passes under `dir`, by project, scenario and step, in the order they ran. */
function load(dir: string): Map<string, Group> {
  const groups = new Map<string, Group>();
  for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".json") || file.includes(".playwright")) continue;
    const read = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    // Neither a step nor a trace: an export of another tool filed alongside, as Web Inspector's.
    if (!read.meta && !read.frames) continue;
    const d: StepData = read.meta ? read : exported(read, file, statSync(path.join(dir, file)).mtime.toISOString());
    const key = `${d.meta.project} · ${d.meta.scenario}/${d.meta.step}`;
    if (!groups.has(key)) groups.set(key, { key, passes: [] });
    groups.get(key)!.passes.push(d);
  }
  for (const g of groups.values()) g.passes.sort((a, b) => a.meta.startedAt.localeCompare(b.meta.startedAt));
  return new Map([...groups].sort(([a], [b]) => a.localeCompare(b)));
}

const fmt = (v: number | null) =>
  v == null ? "indisponible" : Number.isInteger(v) ? String(v) : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2);

/** Of a metric over passes: median, first and third quartiles, passes with a value. */
const spread = (values: (number | null)[]) => {
  const s = sort(values);
  return { median: quantile(s, 0.5), q1: quantile(s, 0.25), q3: quantile(s, 0.75), n: s.length };
};

/** The conditions that differ from one of `passes` to another. */
function mixed(passes: StepData[]) {
  const seen = (k: keyof StepData["meta"]) => new Set(passes.map((d) => JSON.stringify(d.meta[k]))).size > 1;
  return (["browser", "version", "gpu", "os", "dpr", "gesture", "instrumented", "variant", "network"] as const).filter(seen);
}

function summary(dir: string) {
  for (const { key, passes } of load(dir).values()) {
    const all = passes.map(metrics);
    const names = [...new Set(all.flatMap(Object.keys))];
    const meta = passes[0].meta;
    console.log(`\n## ${key} — ${passes.length} passage(s)`);
    const conditions = [
      [meta.browser, meta.version].filter(Boolean).join(" "),
      meta.gpu ?? "GPU inconnu",
      meta.gesture,
      meta.instrumented ? null : "sans instrumentation",
      meta.variant && `variante ${meta.variant}`,
    ];
    console.log(conditions.filter(Boolean).join(" · "));
    const differ = mixed(passes);
    if (differ.length) console.log(`⚠ Conditions différentes entre passages : ${differ.join(", ")}`);
    console.log("\n| métrique | médiane | q1 – q3 | n |\n|---|---|---|---|");
    for (const name of names) {
      const { median, q1, q3, n } = spread(all.map((m) => m[name] ?? null));
      console.log(`| ${name} | ${fmt(median)} | ${fmt(q1)} – ${fmt(q3)} | ${n} |`);
    }
  }
}

/** The plan's rule on paired passes: `gains` from reference to candidate, `iqr` the reference's spread. */
function verdict(gains: number[], iqr: number) {
  const median = quantile([...gains].sort((a, b) => a - b), 0.5) ?? 0;
  // At least 4 pairs, as 4 in 5, and as many in proportion past 5: below, nothing is concluded.
  const enough = Math.max(4, Math.ceil(0.8 * gains.length));
  if (median > iqr && gains.filter((g) => g > 0).length >= enough) return { median, kind: "gain" as const };
  if (-median > iqr && gains.filter((g) => g < 0).length >= enough) return { median, kind: "loss" as const };
  return { median, kind: "unsure" as const };
}

function compare(refDir: string, candDir: string, target: string, higher: boolean) {
  const [refs, cands] = [load(refDir), load(candDir)];
  for (const [key, ref] of refs) {
    const cand = cands.get(key);
    if (!cand) continue;
    const n = Math.min(ref.passes.length, cand.passes.length);
    const [a, b] = [ref.passes.slice(0, n).map(metrics), cand.passes.slice(0, n).map(metrics)];
    const differ = mixed([...ref.passes, ...cand.passes]).filter((k) => k != "variant");
    console.log(`\n## ${key} — ${n} paire(s)`);
    if (differ.length) console.log(`⚠ Référence et candidat diffèrent par : ${differ.join(", ")}. Ne pas conclure.`);
    if (n < 5) console.log("⚠ Moins de cinq paires.");

    const judge = (name: string, sign: number) => {
      const pairs = a.map((m, i) => [m[name], b[i][name]]).filter((x): x is [number, number] => x[0] != null && x[1] != null);
      if (!pairs.length) return null;
      const { q1, q3 } = spread(pairs.map(([r]) => r));
      return { ...verdict(pairs.map(([r, c]) => sign * (r - c)), (q3 ?? 0) - (q1 ?? 0)), pairs: pairs.length, iqr: (q3 ?? 0) - (q1 ?? 0) };
    };

    const t = judge(target, higher ? -1 : 1);
    if (t) {
      const word = { gain: "gain retenu", loss: "régression confirmée", unsure: "non concluant : augmenter le nombre de passages" }[t.kind];
      console.log(`Cible ${target} (${higher ? "plus haut" : "plus bas"} = mieux) : médiane des gains ${fmt(t.median)} contre un IQR de référence de ${fmt(t.iqr)}, sur ${t.pairs} paire(s) → **${word}**`);
    } else console.log(`Cible ${target} : absente de cette étape.`);

    const changed = [...new Set(a.flatMap(Object.keys))]
      .filter((name) => name != target)
      .map((name) => [name, judge(name, 1)] as const)
      .filter(([, j]) => j && j.kind != "unsure");
    if (changed.length) {
      console.log("\nChangements confirmés sur les autres métriques, à juger :\n\n| métrique | sens | médiane des écarts | IQR de référence |\n|---|---|---|---|");
      for (const [name, j] of changed) console.log(`| ${name} | ${j!.kind == "gain" ? "baisse" : "hausse"} | ${fmt(Math.abs(j!.median))} | ${fmt(j!.iqr)} |`);
    }
  }
}

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i < 0 ? null : (args.splice(i, 2)[1] ?? null);
};
const higher = args.includes("--higher");
if (higher) args.splice(args.indexOf("--higher"), 1);
const target = flag("--metric");

if (args.length == 1) summary(args[0]);
else if (args.length == 2 && target) compare(args[0], args[1], target, higher);
else {
  console.error("node perf/report.mts <results> | <reference> <candidate> --metric <name> [--higher]");
  process.exit(1);
}
