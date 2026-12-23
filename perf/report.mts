import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { StepData } from "./bench";
import { metrics, quantile, sort, within } from "./metrics.mts";

/*
 * What the bench's raw results say: each step's metrics by pass, then their median and
 * interquartile range over the passes, by project (browser × profile), scenario and step.
 *
 *   node perf/report.mts perf/results/<label>
 *   node perf/report.mts perf/results/<label> --limits
 *   node perf/report.mts perf/results/<reference> perf/results/<candidate> --metric <name> [--higher]
 *
 * A trace exported by hand from a phone's console (see ios.md) is read too, filed the same way:
 * there, the trace's metrics alone.
 * With two labels: the comparison of the plan, on the target metric chosen before the test, lower
 * being better unless --higher. The passes are paired in the order they ran (reference and
 * candidate alternated on the same device). A gain is kept when the median of the pairs' gains
 * passes the reference's interquartile range and at least 4 pairs in 5 improve (never on fewer
 * than 4 pairs); the same rule finds a confirmed change on every other metric, listed to be judged.
 * With --limits: the limits the steps were held within (see bench.ts) against what the passes
 * gave, to judge each limit.
 * The metrics: see metrics.mts.
 */

type Group = { key: string; passes: StepData[] };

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

/**
 * Each limit against the passes the bench judged (not those without the instrumentation): its
 * bounds (the latest pass's, for all of them), the median, the pass that leaves it the least room,
 * that room as a share of the bound, and the passes outside or without a value. With little room,
 * a pass like the others may fail; with much, a regression that large still passes. A pass at the
 * bound itself, as a count at 0 or a yes at 1, holds it with no room to give.
 */
function limits(dir: string) {
  const rows: string[] = [];
  for (const { key, passes } of load(dir).values()) {
    const judged = passes.filter((d) => d.meta.instrumented);
    for (const [name, limit] of Object.entries(judged.at(-1)?.limits ?? {})) {
      const { min, max } = limit;
      const values = judged.map((d) => metrics(d)[name] ?? null);
      // As a share of the nearer bound, or in the metric's unit from a bound of 0; negative outside.
      const rooms = (v: number) => [max == null ? Infinity : (max - v) / (Math.abs(max) || 1), min == null ? Infinity : (v - min) / (Math.abs(min) || 1)];
      const room = (v: number) => Math.min(...rooms(v));
      const worst = sort(values).sort((a, b) => room(a) - room(b))[0] ?? null;
      const left = worst == null ? null : room(worst);
      const nearer = worst == null ? null : rooms(worst)[0] <= rooms(worst)[1] ? max : min;
      const outside = values.filter((v) => !within(v, limit)).length;
      const bounds = min != null && max != null ? `${fmt(min)} – ${fmt(max)}` : min != null ? `≥ ${fmt(min)}` : `≤ ${fmt(max!)}`;
      const held = !outside && (worst == min || worst == max);
      const advice = outside ? "hors limite" : held ? "tenue" : left! < 0.2 ? "serrée" : left! > 0.7 ? "large" : "ok";
      const share = left == null || held || !nearer ? "—" : `${Math.round(left * 100)} %`;
      rows.push(`| ${key} | ${name} | ${bounds} | ${fmt(quantile(sort(values), 0.5))} | ${fmt(worst)} | ${share} | ${outside}/${judged.length} | ${advice} |`);
    }
  }
  if (!rows.length) return console.log("Aucune limite enregistrée dans ces résultats.");
  console.log(["| étape | métrique | limite | médiane | pire | marge | hors limite | avis |", "|---|---|---|---|---|---|---|---|", ...rows].join("\n"));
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
const held = args.includes("--limits");
if (held) args.splice(args.indexOf("--limits"), 1);

if (args.length == 1 && held) limits(args[0]);
else if (args.length == 1) summary(args[0]);
else if (args.length == 2 && target) compare(args[0], args[1], target, higher);
else {
  console.error("node perf/report.mts <results> [--limits] | <reference> <candidate> --metric <name> [--higher]");
  process.exit(1);
}
