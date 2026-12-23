import { latency, test, type Bench } from "../bench";
import { sweep } from "../gestures";
import { glass, gridCenter, lab, middle } from "../lab";

/*
 * 4. Components under load: one card on the screen, then several, then the whole page; with a
 * mouse, the orb, a card, a preview and an LED button hovered; with a finger, a touch and a
 * rotation; on a hybrid tablet, the mouse then the finger. For each: the cadence, the renderer's
 * work, and the delay from the input to its visual feedback, as far as the page shows it: the
 * first frame drawn after the input, or the first change of the DOM it makes (a preview shown,
 * an LED lit), not the screen itself.
 * The orb turns around its card while the visitor is there: the steps measure it moving.
 * Held: under load, as the scroll's steps (see 03-scroll); the LED lit within 100 ms, under which
 * an answer feels immediate, and the preview shown within 1 s, on the local server; after a
 * rotation, the canvas as sharp as before, a frame drawn since, the glass within a px of its box.
 * Not held: the first frame after a hover or a touch, drawn at once whatever the input does, and
 * the hybrid tablet's step, whose profile shows no preview.
 */

const pointer = ["pointermove", "pointerdown", "touchstart"];

/** Over the card from the screen's right edge, once, waiting for the change of `attribute` it makes under it. */
async function hover(bench: Bench, card: string, target: string, attribute: string, match?: string) {
  const [x, y] = await middle(bench, target);
  await bench.page.evaluate(([card, attribute, match]) => window.__probe!.watch(card, attribute, match), [card, attribute, match] as const);
  const entered = await bench.page.evaluate(() => performance.now());
  await bench.page.mouse.move(x, y);
  const changed = await bench.page.evaluate(() => window.__probe!.changed());
  return { entered, changed };
}

test("composants", async ({ bench }) => {
  const { page, profile } = bench;
  const { width, height } = profile.viewport;
  const out = [width - 4, height / 2];
  await bench.open();
  await bench.warm();
  const limits = { "frames.align.max": { max: 1 }, "raf.over33": { max: 0.05 } };

  await bench.scrollTo(await bench.center(lab.standardPlus), 1000);
  await bench.step(
    "une-carte",
    async (step) => {
      step.value("visible", await bench.visible());
      await page.waitForTimeout(5000);
    },
    { limits },
  );

  await bench.scrollTo(await gridCenter(bench), 1000);
  await bench.step(
    "plusieurs-cartes",
    async (step) => {
      step.value("visible", await bench.visible());
      await page.waitForTimeout(5000);
    },
    { limits },
  );

  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await bench.step(
    "page-complete",
    async () => {
      await bench.scrollTo(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 6000);
      await page.waitForTimeout(1000);
    },
    { limits: { ...limits, ...(bench.gesture == "touch" && { "scroll.gap.max": { max: 58 } }) } },
  );

  if (profile.mouse) {
    await bench.scrollTo(0, 1000);
    await bench.step(
      "survol-orbe",
      async (step) => {
        step.value("from", await page.evaluate(() => performance.now()));
        await sweep(page, [0.1 * width, height / 2], [0.9 * width, height / 2], 2000);
        await sweep(page, [0.9 * width, height / 2], out, 300);
        await page.waitForTimeout(1000);
      },
      { summarize: (data) => ({ latency: latency(data, data.values.from!, pointer) }) },
    );

    await bench.scrollTo(await bench.center(lab.standardPlus), 1000);
    await bench.step(
      "survol-carte",
      async (step) => {
        step.value("from", await page.evaluate(() => performance.now()));
        await sweep(page, out, await middle(bench, lab.standardPlus), 300);
        await page.waitForTimeout(1500);
        await sweep(page, await middle(bench, lab.standardPlus), out, 300);
        await page.waitForTimeout(1000);
      },
      { summarize: (data) => ({ latency: latency(data, data.values.from!, pointer) }) },
    );

    // The preview's first hover: its clip is fetched then.
    await bench.scrollTo(await bench.center(lab.immatis), 1000);
    await bench.step(
      "apercu",
      async (step) => {
        const { entered, changed } = await hover(bench, lab.immatis, lab.immatis, "style", '[class*="preview"]');
        step.value("shown", changed == null ? null : changed - entered);
        await page.waitForTimeout(2000);
        await page.mouse.move(out[0], out[1]);
        await page.waitForTimeout(1000);
      },
      // A screen that is touched has no preview (see Card.tsx).
      { limits: profile.touch ? {} : { shown: { max: 1000 } } },
    );

    await bench.scrollTo(await bench.center(lab.standardPlus), 1000);
    await bench.step(
      "bouton-led",
      async (step) => {
        const button = `${lab.standardPlus} a`;
        const { entered, changed } = await hover(bench, lab.standardPlus, button, "fill");
        step.value("lit", changed == null ? null : changed - entered);
        await page.waitForTimeout(1500);
        await page.mouse.move(out[0], out[1]);
        await page.waitForTimeout(1000);
      },
      { limits: { lit: { max: 100 } } },
    );
  }

  if (profile.touch) {
    await bench.scrollTo(await bench.center(lab.standardPlus), 1000);
    await bench.step(
      "toucher",
      async (step) => {
        const r = (await page.locator(lab.standardPlus).boundingBox())!;
        step.value("from", await page.evaluate(() => performance.now()));
        // On the card's picture, away from its links; on the screen, where the card begins above it.
        await page.touchscreen.tap(r.x + 30, Math.max(r.y, 0) + 30);
        await page.waitForTimeout(1500);
      },
      { summarize: (data) => ({ latency: latency(data, data.values.from!, pointer) }) },
    );

    await bench.step(
      "rotation",
      async (step) => {
        const before = await glass(bench);
        for (const [name, size] of [
          ["paysage", { width: height, height: width }],
          ["portrait", { width, height }],
        ] as const) {
          const resized = await page.evaluate(() => performance.now());
          await page.setViewportSize(size);
          await page.waitForTimeout(1000);
          const after = await glass(bench);
          step.value(`${name}.wide`, +after.wide);
          step.value(`${name}.ratioKept`, +(after.ratio != null && before.ratio != null && Math.abs(after.ratio - before.ratio) < 0.01));
          step.value(`${name}.align`, after.align);
          step.value(`${name}.drawnAfter`, after.drawn == null ? null : after.drawn - resized);
        }
      },
      {
        limits: Object.fromEntries(
          ["paysage", "portrait"].flatMap((name) => [
            [`${name}.ratioKept`, { min: 1 }],
            [`${name}.align`, { max: 1 }],
            // Drawn since the rotation, not before it: the step looks 1 s after.
            [`${name}.drawnAfter`, { min: 500 }],
          ]),
        ),
      },
    );
  }

  // A hybrid tablet: the mouse, then the finger, without reloading.
  if (profile.touch && profile.mouse) {
    await bench.scrollTo(await bench.center(lab.immatis), 1000);
    await bench.step("mixte", async (step) => {
      const [cx, cy] = await middle(bench, lab.immatis);
      await page.mouse.move(cx, cy);
      await page.waitForTimeout(1500);
      // A finger beside the cards: no hover should stay on.
      await page.touchscreen.tap(8, height / 2);
      await page.waitForTimeout(1000);
      step.value("previewStuck", await page.locator(`${lab.immatis} [class*="preview"]`).count());
      // A finger on a card's button: one action only.
      const visits = await page.evaluate(() => window.history.length);
      const [x, y] = await middle(bench, `${lab.standardPlus} a`);
      await page.touchscreen.tap(x, y);
      await page.waitForURL("**/standard-plus");
      await page.waitForTimeout(1000);
      step.value("navigations", (await page.evaluate(() => window.history.length)) - visits);
    });
  }
});
