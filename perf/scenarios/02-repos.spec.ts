import { latency, test, type Bench, type StepData, type Values } from "../bench";
import { idleAfter, lab } from "../lab";

/*
 * 2. Hero and rest: the animation watched for 3 s, then the page left alone for 12 s, then touched.
 * The renderer's frames past the idle threshold (none expected but the last one), the rAF loops
 * still asked for then, and the wake: from the input to the first frame drawn after it. Again on
 * the cards.
 * Held: at rest, one frame at most and no loop left, as the page stops drawing 10 s after the last
 * input; awake within 100 ms, under which an answer feels immediate.
 */

/** Frames drawn past the threshold, and the wake (see the step `repos`). */
const idle = (data: StepData): Values => {
  const { quiet, touched } = data.values;
  if (quiet == null || touched == null || !data.trace) return {};
  // The last input before the page was left alone: the scroll may run on after the gesture.
  const last = Math.max(quiet, ...data.inputs.map(([, t]) => t).filter((t) => t < touched));
  const frames = data.trace.frames.filter((f) => f.t < touched);
  return {
    framesBeforeIdle: frames.filter((f) => f.t >= last && f.t < last + idleAfter).length,
    framesAfterIdle: frames.filter((f) => f.t >= last + idleAfter).length,
    wake: latency(data, touched, ["pointermove", "pointerdown", "touchstart"]),
  };
};

/** Touches the page at the middle of `selector`'s element: the pointer brought there, or a finger. */
async function touch(bench: Bench, selector: string) {
  const r = await bench.page.locator(selector).first().boundingBox();
  // On the screen, where the element begins above it.
  const [x, y] = [r!.x + r!.width / 2, Math.max(r!.y, 0) + Math.min(r!.height / 2, 40)];
  if (bench.profile.mouse) await bench.page.mouse.move(x, y, { steps: 5 });
  else await bench.page.touchscreen.tap(x, y);
}

test("repos", async ({ bench }) => {
  test.skip(!bench.instrumented, "Counts the renderer's frames: needs the trace.");
  await bench.open();
  await bench.warm();

  for (const [place, selector] of [
    ["hero", "h1"],
    ["cartes", lab.standardPlus],
  ]) {
    if (place != "hero") await bench.scrollTo(await bench.center(selector), 1500);

    await bench.step(`${place}-animation`, async () => {
      await bench.page.waitForTimeout(3000);
    });

    await bench.step(
      `${place}-repos`,
      async (step) => {
        step.value("quiet", await bench.page.evaluate(() => performance.now()));
        await bench.page.waitForTimeout(idleAfter + 2000);
        step.value("loops", (await bench.resources())?.loops ?? null);
        step.value("touched", await bench.page.evaluate(() => performance.now()));
        await touch(bench, selector);
        await bench.page.waitForTimeout(1000);
      },
      // The rAF clock would keep the browser making frames: what is counted here is the renderer's.
      { raf: false, summarize: idle, limits: { framesAfterIdle: { max: 1 }, loops: { max: 0 }, wake: { max: 100 } } },
    );
  }
});
