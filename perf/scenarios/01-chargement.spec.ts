import { test, type StepData } from "../bench";

/*
 * 1. Cold load: / opened without cache (each test has a new browser context), on the profile's
 * network. The bytes by kind, the navigation's times, the largest contentful paint, the layout
 * shifts, the shaders' build, and when the first complete WebGL frame came: the glass shown over
 * the orb. A browser that gives no such entry leaves it null: unavailable.
 * Times in ms from the start of the navigation.
 * Held as the Web Vitals call good, where the browser gives the entry: the largest paint within
 * 2.5 s, and layout shifts of 0.1 at most. That paint is the page's text, not its glass, and it
 * waits for the network on the mobile profile in Chromium only: elsewhere the load is local.
 */

/** The largest burst of layout shifts: shifts less than 1 s apart, over 5 s at most (CLS). */
const cls = ({ entries }: StepData) => {
  if (entries.unsupported.includes("layout-shift")) return null;
  let [most, sum, first, last] = [0, 0, -Infinity, -Infinity];
  for (const [t, value] of entries.shifts) {
    if (t - last > 1000 || t - first > 5000) [sum, first] = [0, t];
    sum += value;
    last = t;
    most = Math.max(most, sum);
  }
  return most;
};

test("chargement", async ({ bench }) => {
  const bytes: Record<string, number> = {};
  const sizes: Promise<void>[] = [];
  bench.page.on("requestfinished", (request) =>
    sizes.push(
      request.sizes().then(({ responseBodySize }) => {
        const kind = request.resourceType();
        bytes[kind] = (bytes[kind] ?? 0) + responseBodySize;
      }),
    ),
  );
  await bench.throttle();
  await bench.open();
  const given = await bench.page.evaluate(() => PerformanceObserver.supportedEntryTypes);

  await bench.step(
    "froid",
    async (step) => {
      // What comes in after the first complete frame: late images, the shifts they make.
      await bench.page.waitForTimeout(2000);
      await Promise.all(sizes);
      for (const [kind, n] of Object.entries(bytes)) step.value(`bytes.${kind}`, n);
      const [response, dom, load] = await bench.page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        return [n.responseEnd, n.domContentLoadedEventEnd, n.loadEventEnd];
      });
      step.value("response", response);
      step.value("domContentLoaded", dom);
      step.value("load", load || null);
    },
    {
      raf: false,
      fromLoad: true,
      limits: {
        ...(given.includes("largest-contentful-paint") && { lcp: { max: 2500 } }),
        ...(given.includes("layout-shift") && { cls: { max: 0.1 } }),
      },
      summarize: (data) => ({
        fcp: data.entries.paint.find(([name]) => name == "first-contentful-paint")?.[1] ?? null,
        lcp: data.entries.unsupported.includes("largest-contentful-paint") ? null : (data.entries.lcp.at(-1) ?? null),
        cls: cls(data),
        longTasks: data.entries.unsupported.includes("longtask")
          ? null
          : data.entries.long.reduce((sum, [, duration]) => sum + duration, 0),
        shaderBuild: data.after?.build ?? null,
        firstFrame: data.trace?.frames[0]?.end ?? null,
        glassOn: data.trace?.events.find((e) => e.name == "glass-on")?.t ?? null,
      }),
    },
  );
});
