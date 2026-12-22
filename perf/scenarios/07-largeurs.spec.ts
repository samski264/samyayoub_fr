import { expect, growth, test, type Bench } from "../bench";
import { glass, lab, rest } from "../lab";

/*
 * 7. Widths without reloading: / with a card on the screen, three cycles of 1440 → 820 → 393 →
 * 820 → 1440 CSS px at a constant device pixel ratio; then both sides of the thresholds 767/768 and
 * 1023/1024 of the cards' container (RisingScene's root, container-type: inline-size). At each
 * width: the canvas as wide as the page and as sharp as before, the panels and their glass where
 * the last frame drew them, the cards' buttons under the pointer, no sideways scroll; back at the
 * first width, nothing more held than before. A layout test: neither touch nor a phone's power.
 * On the computer's profiles only.
 */

/** The page at its current width, as `check` in the header lists it. */
async function check(bench: Bench) {
  await bench.page.waitForTimeout(400);
  const state = await glass(bench);
  const page = await bench.page.evaluate((medium) => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-glass] a")].filter((a) => {
      const r = a.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    });
    const hit = links.filter((a) => {
      const r = a.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a") == a;
    }).length;
    const grid = document.querySelector(medium)!.parentElement!;
    return {
      container: document.querySelector<HTMLElement>(".glass-root")!.clientWidth,
      sideways: +(document.documentElement.scrollWidth > innerWidth),
      missed: links.length - hit,
      columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
    };
  }, lab.medium);
  return { ...state, ...page };
}

test("largeurs", async ({ bench }) => {
  test.skip(!bench.profile.name.startsWith("desktop"), "Starts from the computer's 1440 px.");
  test.skip(!bench.instrumented, "Compares what the page holds and the glass drawn: needs the instrumentation.");
  const { page } = bench;
  const { height } = bench.profile.viewport;
  await bench.open();
  await bench.warm();

  // The widest gap, the worst of each check, over the widths of a step.
  const worst = { align: 0, wide: 1, ratioKept: 1, sideways: 0, missed: 0 };
  const note = (state: Awaited<ReturnType<typeof check>>, ratio: number | null) => {
    worst.align = Math.max(worst.align, state.align ?? 0);
    worst.wide = Math.min(worst.wide, +state.wide);
    worst.ratioKept = Math.min(worst.ratioKept, +(state.ratio != null && ratio != null && Math.abs(state.ratio - ratio) < 0.01));
    worst.sideways = Math.max(worst.sideways, state.sideways);
    worst.missed = Math.max(worst.missed, state.missed);
  };

  await bench.step(
    "cycles",
    async (step) => {
      await rest(bench);
      const before = (await bench.resources())!;
      await page.evaluate((selector) => document.querySelector(selector)!.scrollIntoView({ block: "center", behavior: "instant" }), lab.standardPlus);
      const { ratio } = await check(bench);
      for (let i = 0; i < 3; i++)
        for (const width of [820, 393, 820, 1440]) {
          await page.setViewportSize({ width, height });
          note(await check(bench), ratio);
        }
      for (const [k, v] of Object.entries(worst)) step.value(k, v);
      await rest(bench);
      const after = (await bench.resources())!;
      for (const [k, v] of Object.entries(growth(before, after))) {
        step.value(`growth.${k}`, v);
        expect.soft(v, `${k} after three cycles of widths`).toBeLessThanOrEqual(0);
      }
    },
    { raf: false },
  );

  await bench.step(
    "seuils",
    async (step) => {
      const { ratio } = await check(bench);
      Object.assign(worst, { align: 0, wide: 1, ratioKept: 1, sideways: 0, missed: 0 });
      for (const container of [767, 768, 1023, 1024]) {
        // The page's width for that container: the scrollbar's, if any, beside it.
        const { width } = page.viewportSize()!;
        const { container: now } = await check(bench);
        await page.setViewportSize({ width: container + width - now, height });
        const state = await check(bench);
        note(state, ratio);
        step.value(`container.${container}`, state.container);
        step.value(`columns.${container}`, state.columns);
      }
      for (const [k, v] of Object.entries(worst)) step.value(k, v);
      await page.setViewportSize(bench.profile.viewport);
    },
    { raf: false },
  );
});
