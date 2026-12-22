import { expect, growth, test, type Bench } from "../bench";
import { rest } from "../lab";

/*
 * 5. Navigation and endurance: ten round trips from / to the standard + and Immatis pages, by
 * their cards' buttons and back. What / holds before and after, at rest at its top (the same
 * state): contexts, WebGL objects, layers, rAF loops, canvases, and the JS heap where the browser
 * gives it. Past the warm-up, nothing should grow.
 */

const pages = [
  ["standard +", "/standard-plus"],
  ["Immatis", "/immatis"],
];

async function trip(bench: Bench, [title, path]: string[]) {
  const { page } = bench;
  await page.getByRole("link", { name: `Open ${title}` }).click();
  await page.waitForURL(`**${path}`);
  await page.locator("h1").first().waitFor();
  await page.waitForTimeout(500);
  await page.goBack();
  await page.locator(".glass-root.glass-on").waitFor();
  await page.waitForTimeout(500);
}

test("navigation", async ({ bench }) => {
  test.skip(!bench.instrumented, "Compares what the page holds: needs the probe's GPU share.");
  await bench.open();
  await bench.warm();
  // The warm-up: once to each page.
  for (const to of pages) await trip(bench, to);

  await bench.step(
    "allers-retours",
    async (step) => {
      await rest(bench);
      const before = (await bench.resources())!;
      for (let i = 0; i < 10; i++) await trip(bench, pages[i % 2]);
      // The trace's own frames would count in the heap: kept only from here.
      await bench.page.evaluate(() => window.__perf?.reset());
      await rest(bench);
      const after = (await bench.resources())!;
      for (const [k, v] of Object.entries(growth(before, after))) {
        step.value(`growth.${k}`, v);
        expect.soft(v, `${k} grew over ten round trips`).toBeLessThanOrEqual(0);
      }
      step.value("heap.before", before.heap);
      step.value("heap.after", after.heap);
      step.value("growth.heap", after.heap == null || before.heap == null ? null : after.heap - before.heap);
    },
    { raf: false },
  );
});
