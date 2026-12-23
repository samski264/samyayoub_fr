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
 * Held at every step: each panel's glass placed within a px of its box in the frame drawn; 1 frame
 * in 20 at most slower than 30 a second, a floor on this machine, which says nothing of a phone;
 * and, by a finger, a new position of the scroll within 58 ms: at 60 frames a second, two positions
 * missed in a row are let through, three are not.
 */

test("scroll", async ({ bench }) => {
  await bench.open();
  await bench.warm();
  const vh = await bench.page.evaluate(() => innerHeight);
  const card = await bench.box(lab.standardPlus);
  const settle = () => bench.page.waitForTimeout(1000);
  const limits = {
    "frames.align.max": { max: 1 },
    "raf.over33": { max: 0.05 },
    ...(bench.gesture == "touch" && { "scroll.gap.max": { max: 58 } }),
  };

  await bench.step(
    "descente",
    async () => {
      await bench.scrollTo(await bench.center(lab.standardPlus), 3000);
      await settle();
    },
    { limits },
  );

  // The card's top at the bottom of the screen: where its glass starts being drawn. Crossed by
  // 15 % of the screen each way, in 0.5 s.
  const threshold = Math.max(card.top - vh, 0);
  await bench.step(
    "seuil",
    async () => {
      for (let i = 0; i < 3; i++) {
        await bench.scrollTo(Math.max(threshold - 0.15 * vh, 0), 500);
        await bench.scrollTo(threshold + 0.15 * vh, 500);
      }
      await settle();
    },
    { limits },
  );

  await bench.step(
    "acceleration",
    async () => {
      await bench.scrollTo(await bench.center(lab.immatis), 2000, { ease: easeIn, fling: true });
      await bench.page.waitForTimeout(150);
      await bench.brake();
      await settle();
    },
    { limits },
  );

  await bench.step(
    "remontee",
    async () => {
      await bench.scrollTo(0, 2500, { ease: easeInOut });
      await settle();
    },
    { limits },
  );
});
