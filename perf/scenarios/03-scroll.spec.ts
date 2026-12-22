import { test } from "../bench";
import { easeIn, easeInOut } from "../gestures";
import { lab } from "../lab";

/*
 * 3. Scroll and synchronisation: from the hero down to standard + in 3 s; across its threshold of
 * entry three times each way; faster and faster down to Immatis, a stop, and back up. Each step
 * ends with 1 s of the page's own motion after the gesture (the orb on its way, the light's lag).
 * The cadence (rAF clock), the renderer's work, and the sync: what the light was drawn for against
 * the scroll read, and the panels drawn against their boxes (see report.mts).
 * On the iPhone, by finger with and without the Safari bar moving: see ios.md.
 */

test("scroll", async ({ bench }) => {
  await bench.open();
  await bench.warm();
  const vh = await bench.page.evaluate(() => innerHeight);
  const card = await bench.box(lab.standardPlus);
  const settle = () => bench.page.waitForTimeout(1000);

  await bench.step("descente", async () => {
    await bench.scrollTo(await bench.center(lab.standardPlus), 3000);
    await settle();
  });

  // The card's top at the bottom of the screen: where its glass starts being drawn. Crossed by
  // 15 % of the screen each way, in 0.5 s.
  const threshold = Math.max(card.top - vh, 0);
  await bench.step("seuil", async () => {
    for (let i = 0; i < 3; i++) {
      await bench.scrollTo(Math.max(threshold - 0.15 * vh, 0), 500);
      await bench.scrollTo(threshold + 0.15 * vh, 500);
    }
    await settle();
  });

  await bench.step("acceleration", async () => {
    await bench.scrollTo(await bench.center(lab.immatis), 2000, { ease: easeIn, fling: true });
    await bench.page.waitForTimeout(150);
    await bench.brake();
    await settle();
  });

  await bench.step("remontee", async () => {
    await bench.scrollTo(0, 2500, { ease: easeInOut });
    await settle();
  });
});
