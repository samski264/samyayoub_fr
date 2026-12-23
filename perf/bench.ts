import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test as base, expect, type CDPSession, type Page, type TestInfo } from "@playwright/test";
import type { Trace } from "@/components/webgl/context/trace";
import { chromiumFinger, scroll, type Ease, type Finger, type Gesture } from "./gestures";
import { metrics, within } from "./metrics.mts";
import { profiles, type Profile } from "./profiles";
import { probe, type Entries, type Snapshot, type Ticks } from "./probe";
import { simulate } from "./simulator";

/*
 * The bench every path runs on: the page opened on a profile, with the probe and the page's own
 * trace (?perf=1), and its steps measured one by one, each saved raw as JSON under
 * results/<label>/<project>/<scenario>/<step>/, for report.mts. A step may hold some of its
 * metrics within limits: outside, the test fails.
 * Set from the environment:
 * - PERF_URL: the server to measure; by default the production build, served here (see the config);
 * - PERF_LABEL: the folder of the results; by default the commit, "-dirty" with changes not committed;
 * - PERF_TRACE=0: without the instrumentation (the trace and the probe's GPU share), to measure its cost;
 * - PERF_VARIANT: a diagnostic variant, as the address gives it (see components/webgl/context/perf.ts);
 * - PERF_SIMULATOR: an iPhone of the iOS Simulator, by its name: the paths in its Safari (see simulator.ts).
 */

const git = (args: string) => execSync(`git ${args}`, { encoding: "utf8" }).trim();
const sha = git("rev-parse --short HEAD") + (git("status --porcelain") ? "-dirty" : "");
const label = process.env.PERF_LABEL || sha;
const instrumented = process.env.PERF_TRACE != "0";
const variant = process.env.PERF_VARIANT || null;
const simulator = process.env.PERF_SIMULATOR || null;

export type Values = Record<string, number | null>;

/** By metric (see metrics.mts), what it may be at least, at most, or both. */
export type Limits = Record<string, { min?: number; max?: number }>;

export type Meta = {
  label: string;
  scenario: string;
  step: string;
  project: string;
  browser: string;
  version: string;
  profile: Profile["name"];
  viewport: { width: number; height: number };
  dpr: number;
  gesture: Gesture;
  instrumented: boolean;
  variant: string | null;
  /** The profile's network, emulated or not (WebKit); null: the local server as it is. */
  network: "emulated" | "not emulated" | null;
  url: string;
  /** Its pass, of those --repeat-each asks for. */
  pass: number;
  startedAt: string;
  sha: string;
  os: string;
  gpu: string | null;
};

/** A step's raw data, as saved. */
export type StepData = {
  meta: Meta;
  /** What the scenario measured itself, besides what report.mts makes of the rest. */
  values: Values;
  ticks: Ticks | null;
  inputs: [string, number][];
  entries: Entries;
  before: Snapshot | null;
  after: Snapshot | null;
  /** Chromium's counters over the step (DevTools protocol), durations in ms; null elsewhere. */
  cdp: Record<string, number> | null;
  trace: ReturnType<Trace["export"]> | null;
  /** The limits the step was held within; none in the results from before there were any. */
  limits?: Limits;
};

/** What the page holds, to compare at the same state: the probe's snapshot, the layers last drawn, the JS heap. */
export type Resources = Snapshot & { layers: number | null; heap: number | null };

type Step = { value(name: string, v: number | null): void };

type StepOptions = {
  /** Records the rAF clock: off where it would keep the page drawing (rest). */
  raf?: boolean;
  /** Values made from the data once collected, saved with it. */
  summarize?: (data: StepData) => Values;
  /** Keeps what the page recorded since it loaded (the cold load), rather than starting afresh. */
  fromLoad?: boolean;
  /**
   * The step's metrics to hold within bounds: one outside, or without a value, fails the test,
   * which goes on. Not without the instrumentation: that pass measures what it costs.
   */
  limits?: Limits;
};

// Chromium's counters kept: counts, and durations in s, given in ms.
const COUNTERS = ["LayoutCount", "RecalcStyleCount", "LayoutDuration", "RecalcStyleDuration", "ScriptDuration", "TaskDuration"];

export class Bench {
  readonly gesture: Gesture;
  private network: Meta["network"] = null;

  constructor(
    readonly page: Page,
    readonly profile: Profile,
    private cdp: CDPSession | null,
    private finger: Finger | null,
    private info: TestInfo,
    /** `device` and `dpr`: what the browser runs on and its screen's density, when not the profile's on this machine. */
    private browser: { name: string; version: string; device?: string; dpr?: number },
  ) {
    this.gesture = finger ? "touch" : profile.phone ? "script" : "wheel";
  }

  get instrumented() {
    return instrumented;
  }

  /** Opens `path` with the instrumentation, waits for the glass drawn (unless `glass` is false) and the fonts. */
  async open(path = "/", { glass = true } = {}) {
    const query = instrumented ? `?perf=1${variant ? `&${variant}` : ""}` : "";
    await this.page.goto(path + query);
    if (glass) await this.page.locator(".glass-root.glass-on").waitFor({ timeout: 30_000 });
    await this.page.evaluate(() => document.fonts.ready);
    // Out of the column of cards, so as not to hover one.
    if (this.profile.mouse) await this.page.mouse.move(this.profile.viewport.width - 4, this.profile.viewport.height / 2);
  }

  /** Goes through the whole page once and back, so that its images are in and its shaders built; then lets it settle. */
  async warm() {
    await this.page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo({ top: y, behavior: "instant" });
        await frame();
        await frame();
      }
    });
    await this.page.waitForLoadState("networkidle");
    await this.page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await this.page.waitForTimeout(1500);
  }

  /** The profile's network for what follows, where the browser can emulate it (Chromium). */
  async throttle() {
    const n = this.profile.network;
    if (!n) return;
    this.network = this.cdp ? "emulated" : "not emulated";
    await this.cdp?.send("Network.enable");
    await this.cdp?.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: n.latency,
      downloadThroughput: n.download,
      uploadThroughput: n.upload,
    });
  }

  /** Runs a step of the path, measured, saves its data, and holds it within its limits. */
  async step(name: string, run: (step: Step) => Promise<void>, { raf = true, summarize, fromLoad = false, limits = {} }: StepOptions = {}) {
    const values: Values = {};
    const startedAt = new Date().toISOString();
    await this.page.evaluate(
      ([name, raf, fromLoad]) => {
        if (!fromLoad) window.__perf?.reset();
        window.__perf?.mark(name);
        window.__probe!.begin(raf, fromLoad);
      },
      [name, raf, fromLoad] as const,
    );
    // From the cold load, the counters start from 0 with the page.
    const before = fromLoad ? { snapshot: null, cdp: null } : await this.counters();
    await run({ value: (k, v) => void (values[k] = v) });
    const after = await this.counters();
    const collected = await this.page.evaluate(() => ({ ...window.__probe!.end(), trace: window.__perf?.export() ?? null }));
    const data: StepData = {
      meta: this.meta(name, startedAt, after.snapshot?.gpu ?? null),
      values,
      ...collected,
      before: before.snapshot,
      after: after.snapshot,
      cdp: after.cdp && Object.fromEntries(COUNTERS.map((k) => [k, after.cdp![k] - (before.cdp?.[k] ?? 0)])),
      limits: instrumented ? limits : {},
    };
    Object.assign(values, summarize?.(data));
    const dir = path.join(__dirname, "results", label, this.info.project.name, data.meta.scenario, name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, `${startedAt.replace(/[:.]/g, "-")}.json`), JSON.stringify(data));
    const got = metrics(data);
    for (const [metric, limit] of Object.entries(data.limits!)) {
      const v = got[metric] ?? null;
      expect.soft(within(v, limit), `${name}: ${metric} is ${v}, held within ${JSON.stringify(limit)}`).toBe(true);
    }
    return data;
  }

  /**
   * Scrolls the page to `y`, document CSS px, in about `ms` (see gestures.ts); then waits for it
   * to stop, a wheel's last events still landing, unless it is to run on (`fling`).
   */
  async scrollTo(y: number, ms: number, options?: { ease?: Ease; fling?: boolean }) {
    const from = await this.y();
    await scroll(this.page, this.finger, this.gesture, Math.round(y - from), ms, options);
    if (options?.fling) return;
    await this.page.evaluate(async () => {
      let [last, still] = [scrollY, 0];
      for (let i = 0; i < 120 && still < 3; i++) {
        await new Promise(requestAnimationFrame);
        still = scrollY == last ? still + 1 : 0;
        last = scrollY;
      }
    });
  }

  async brake() {
    await this.finger?.brake();
  }

  /** The page's scroll, CSS px. */
  y() {
    return this.page.evaluate(() => scrollY);
  }

  /** The scroll that puts the middle of the first element matching `selector` at the middle of the screen. */
  center(selector: string) {
    return this.page.evaluate((selector) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      const y = scrollY + r.top + r.height / 2 - innerHeight / 2;
      return Math.min(Math.max(y, 0), document.documentElement.scrollHeight - innerHeight);
    }, selector);
  }

  /** Where the first element matching `selector` is in the document, CSS px. */
  box(selector: string) {
    return this.page.evaluate((selector) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, height: r.height };
    }, selector);
  }

  /** Glass panels on the screen now. */
  visible() {
    return this.page.evaluate(
      () =>
        [...document.querySelectorAll("[data-glass]")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0;
        }).length,
    );
  }

  /** What the page holds now (see Resources); null without the instrumentation. */
  async resources(): Promise<Resources | null> {
    const page = await this.page.evaluate(() => {
      // The trace first: it lets go of its GPU timer's queries whose results are in.
      const layers = window.__perf?.export().frames.at(-1)?.layers ?? null;
      const s = window.__probe!.snapshot();
      return s && { ...s, layers };
    });
    return page && { ...page, heap: await this.heap() };
  }

  /** The JS heap after a garbage collection, bytes: Chromium only. */
  private async heap() {
    if (!this.cdp) return null;
    await this.cdp.send("HeapProfiler.collectGarbage");
    return (await this.cdp.send("Runtime.getHeapUsage")).usedSize;
  }

  private async counters() {
    const snapshot = await this.page.evaluate(() => window.__probe!.snapshot());
    if (!this.cdp) return { snapshot, cdp: null };
    const { metrics } = await this.cdp.send("Performance.getMetrics");
    const cdp = Object.fromEntries(
      metrics.filter((m) => COUNTERS.includes(m.name)).map((m) => [m.name, m.name.endsWith("Duration") ? m.value * 1000 : m.value]),
    );
    return { snapshot, cdp };
  }

  private meta(step: string, startedAt: string, gpu: string | null): Meta {
    return {
      label,
      scenario: path.basename(this.info.file, ".spec.ts").replace(/^\d+-/, ""),
      step,
      project: this.info.project.name,
      browser: this.browser.name,
      version: this.browser.version,
      profile: this.profile.name,
      viewport: this.page.viewportSize()!,
      dpr: this.browser.dpr ?? this.profile.dpr,
      gesture: this.gesture,
      instrumented,
      variant,
      network: this.network,
      url: this.page.url(),
      pass: this.info.repeatEachIndex,
      startedAt,
      sha,
      os: [this.browser.device, `${os.platform()} ${os.release()}`].filter(Boolean).join(", "),
      gpu,
    };
  }
}

/** The end of the first frame the renderer began at `t` or after, ms; null without one. */
export const frameAfter = (data: StepData, t: number) => data.trace?.frames.find((f) => f.t >= t)?.end ?? null;

/** The time of the first input of one of `types` at `t` or after; null without one. */
export const inputAfter = (data: StepData, t: number, types: string[]) =>
  data.inputs.find(([type, at]) => at >= t && types.includes(type))?.[1] ?? null;

/** From an input to the end of the first frame drawn after it, ms; null without either. */
export const latency = (data: StepData, t: number, types: string[]) => {
  const input = inputAfter(data, t, types);
  const end = input == null ? null : frameAfter(data, input);
  return input == null || end == null ? null : end - input;
};

/** What `after` holds more than `before`, by name, objects by kind: each should be 0 or less at the same state. */
export const growth = (before: Resources, after: Resources): Record<string, number> => ({
  contexts: after.contexts - before.contexts,
  detached: after.detached - before.detached,
  layers: (after.layers ?? 0) - (before.layers ?? 0),
  loops: after.loops - before.loops,
  canvases: after.canvases - before.canvases,
  ...Object.fromEntries(Object.keys(after.objects).map((k) => [`objects.${k}`, after.objects[k] - before.objects[k]])),
});

export type Options = { profile: Profile; webgl2: boolean };

export const test = base.extend<Options & { bench: Bench }>({
  profile: [profiles.desktop, { option: true }],
  webgl2: [true, { option: true }],
  // Playwright's `use`, named otherwise: the React hooks rule takes it for React's.
  bench: simulator
    ? [
        // Without Playwright's page or browser: naming one here would launch it.
        async ({ profile, webgl2, reducedMotion, baseURL }, provide, info) => {
          const script = `(${probe})(${JSON.stringify({ instrument: instrumented, webgl2 })})`;
          const safari = await simulate(simulator, baseURL!, script, reducedMotion == "reduce");
          await provide(new Bench(safari.page, profile, null, safari.finger, info, safari.browser));
          await safari.close();
        },
        // Apart from the test's time: the first time, Xcode builds what drives the simulator.
        { timeout: 300_000 },
      ]
    : async ({ page, browser, browserName, profile, webgl2 }, provide, info) => {
        await page.addInitScript(probe, { instrument: instrumented, webgl2 });
        const cdp = browserName == "chromium" ? await page.context().newCDPSession(page) : null;
        await cdp?.send("Performance.enable");
        const finger = cdp && profile.touch ? chromiumFinger(page, cdp) : null;
        await provide(new Bench(page, profile, cdp, finger, info, { name: browserName, version: browser.version() }));
      },
});

export { expect };
