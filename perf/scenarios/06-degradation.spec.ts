import { expect, growth, test, type Bench } from "../bench";
import { lab, rest } from "../lab";

/*
 * 6. Degradation and recovery: without WebGL2, through the loss and the restoring of the context,
 * after more than 60 s in the background (the context is then let go: RELEASE_AFTER in
 * contextManager.ts), and with reduced motion. Each time: the page readable, its buttons usable,
 * the CSS fallback while there is no glass, and, back, nothing twice: compared at rest at the top
 * of the page with what it held before.
 * The background is the page's visibility as the browser gives it hidden, not a real tab switch.
 */

/** The page usable: its title shown, and each card's button under the pointer at its middle. */
async function usable(bench: Bench) {
  await bench.page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  const title = await bench.page.locator("h1").first().isVisible();
  const buttons = await bench.page.evaluate(async (selector) => {
    let hit = 0;
    const links = [...document.querySelectorAll<HTMLAnchorElement>(`${selector} a`)];
    for (const a of links) {
      a.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise(requestAnimationFrame);
      const r = a.getBoundingClientRect();
      if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a") == a) hit++;
    }
    scrollTo({ top: 0, behavior: "instant" });
    return [hit, links.length];
  }, "[data-glass]");
  return { title, buttons };
}

/** Whether the panels show their CSS fallback: a background of their own, not the canvas's glass. */
const fallback = (bench: Bench) =>
  bench.page.evaluate(
    (selector) => getComputedStyle(document.querySelector(selector)!).backgroundColor != "rgba(0, 0, 0, 0)",
    lab.standardPlus,
  );

const glassOn = (bench: Bench) => bench.page.locator(".glass-root.glass-on").waitFor({ timeout: 10_000 });

test.describe("sans WebGL2", () => {
  test.use({ webgl2: false });

  test("sans-webgl2", async ({ bench }) => {
    await bench.open("/", { glass: false });
    await bench.page.waitForTimeout(2000);
    await bench.step(
      "sans-webgl2",
      async (step) => {
        const { title, buttons } = await usable(bench);
        step.value("glassOn", await bench.page.locator(".glass-root.glass-on").count());
        step.value("fallback", +(await fallback(bench)));
        step.value("title", +title);
        step.value("buttons", buttons[0]);
        step.value("buttonsMissed", buttons[1] - buttons[0]);
        expect.soft(title, "title shown").toBe(true);
        expect.soft(buttons[0], "every card's button usable").toBe(buttons[1]);
        expect.soft(await fallback(bench), "the panels' CSS fallback").toBe(true);
      },
      { raf: false },
    );
  });
});

test("perte-contexte", async ({ bench }) => {
  test.skip(!bench.instrumented, "Loses the context through the probe: needs the instrumentation.");
  await bench.open();
  await bench.warm();
  await bench.step(
    "perte-contexte",
    async (step) => {
      await rest(bench);
      const before = (await bench.resources())!;
      const lostAt = await bench.page.evaluate(() => (window.__probe!.lose(), performance.now()));
      await bench.page.locator(".glass-root:not(.glass-on)").waitFor();
      step.value("fallback", +(await fallback(bench)));
      await bench.page.waitForTimeout(1000);
      const restoredAt = await bench.page.evaluate(() => (window.__probe!.restore(), performance.now()));
      await glassOn(bench);
      const back = await bench.page.evaluate(() => window.__perf?.export().events.findLast((e) => e.name == "glass-on")?.t ?? null);
      step.value("lostAt", lostAt);
      step.value("back", back == null ? null : back - restoredAt);
      await rest(bench);
      const after = (await bench.resources())!;
      for (const [k, v] of Object.entries(growth(before, after))) {
        step.value(`growth.${k}`, v);
        expect.soft(v, `${k} after the context came back`).toBeLessThanOrEqual(0);
      }
    },
    { raf: false },
  );
});

test("arriere-plan", async ({ bench }) => {
  test.skip(!bench.instrumented, "Follows the context through the probe: needs the instrumentation.");
  test.setTimeout(240_000);
  await bench.open();
  await bench.warm();
  await bench.step(
    "arriere-plan",
    async (step) => {
      await rest(bench);
      const before = (await bench.resources())!;
      await bench.page.evaluate(() => window.__probe!.hide());
      await bench.page.waitForTimeout(62_000);
      step.value("released", +((await bench.resources())!.contexts < before.contexts));
      const shownAt = await bench.page.evaluate(() => (window.__probe!.show(), performance.now()));
      await glassOn(bench);
      const back = await bench.page.evaluate(() => window.__perf?.export().events.findLast((e) => e.name == "glass-on")?.t ?? null);
      step.value("back", back == null ? null : back - shownAt);
      const { title, buttons } = await usable(bench);
      step.value("title", +title);
      step.value("buttonsMissed", buttons[1] - buttons[0]);
      await rest(bench);
      const after = (await bench.resources())!;
      for (const [k, v] of Object.entries(growth(before, after))) {
        step.value(`growth.${k}`, v);
        expect.soft(v, `${k} after the page came back`).toBeLessThanOrEqual(0);
      }
    },
    { raf: false },
  );
});

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });

  test("mouvement-reduit", async ({ bench }) => {
    await bench.open();
    await bench.warm();
    await bench.step("mouvement-reduit", async (step) => {
      const { title, buttons } = await usable(bench);
      step.value("title", +title);
      step.value("buttonsMissed", buttons[1] - buttons[0]);
      // Left alone, still awake: what the page keeps drawing on its own.
      await bench.page.waitForTimeout(5000);
      expect.soft(title, "title shown").toBe(true);
      expect.soft(buttons[0], "every card's button usable").toBe(buttons[1]);
    });
  });
});
