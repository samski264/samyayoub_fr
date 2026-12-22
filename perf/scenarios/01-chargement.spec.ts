import { test, type StepData } from "../bench";

/*
 * 1. Cold load: / opened without cache (each test has a new browser context), on the profile's
 * network. The bytes by kind, the navigation's times, the largest contentful paint, the layout
 * shifts, the shaders' build, and when the first complete WebGL frame came: the glass shown over
 * the orb. A browser that gives no such entry leaves it null: unavailable.
 * Times in ms from the start of the navigation.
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
