import type { CDPSession, Page } from "@playwright/test";

/*
 * The gestures of the paths, the same steps on every profile, made as each profile allows, and
 * recorded with the results (Meta.gesture):
 * - wheel: a mouse wheel or a trackpad, one event a frame, the page moving as the pace says; also
 *   the tablet's on WebKit, which Playwright cannot swipe;
 * - touch: a finger, on Chromium (DevTools protocol): constant-speed swipes, the pace made of a few
 *   of them; after the last one, the page may run on (fling) until a finger stops it (brake);
 * - script: the phone on WebKit, which Playwright can neither swipe nor scroll with a wheel: the
 *   scroll set by script, a step a frame. Neither touch nor inertia: only the page's own work.
 */

export type Gesture = "wheel" | "touch" | "script";

/** A pace over a gesture's time: its share done (0..1) at each share of the time (0..1). */
export type Ease = (k: number) => number;

export const linear: Ease = (k) => k;
export const easeIn: Ease = (k) => k ** 3;
export const easeInOut: Ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);

/** Moves the page by `dy` in `ms` at the pace `ease`, by the wheel, or else by script from where it was. */
async function paced(page: Page, dy: number, ms: number, ease: Ease, by: "wheel" | "script") {
  const [from, start] = [by == "script" ? await page.evaluate(() => scrollY) : 0, Date.now()];
  let sent = 0;
  for (;;) {
    const k = Math.min((Date.now() - start) / ms, 1);
    const d = Math.round(dy * ease(k)) - sent;
    if (d && by == "wheel") await page.mouse.wheel(0, d);
    if (d && by == "script") await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), from + sent + d);
    sent += d;
    if (k == 1) return;
    await page.waitForTimeout(16);
  }
}

async function swipe(page: Page, cdp: CDPSession, dy: number, ms: number, fling: boolean) {
  if (!dy) return;
  const { width, height } = page.viewportSize()!;
  await cdp.send("Input.synthesizeScrollGesture", {
    x: width / 2,
    y: height / 2,
    // A finger moving up scrolls the page down.
    yDistance: -dy,
    speed: Math.max(Math.round(Math.abs(dy) / (ms / 1000)), 1),
    gestureSourceType: "touch",
    preventFling: !fling,
  });
}

/**
 * Scrolls the page by `dy` CSS px in about `ms`, at the pace `ease`: in 4 swipes by touch, unless
 * `ease` is linear; with `fling`, the page runs on after the last one.
 */
export async function scroll(
  page: Page,
  cdp: CDPSession | null,
  gesture: Gesture,
  dy: number,
  ms: number,
  { ease = linear, fling = false }: { ease?: Ease; fling?: boolean } = {},
) {
  if (gesture != "touch" || !cdp) return paced(page, dy, ms, ease, gesture == "touch" ? "wheel" : gesture);
  const n = ease == linear ? 1 : 4;
  for (let i = 0; i < n; i++)
    await swipe(page, cdp, Math.round(dy * (ease((i + 1) / n) - ease(i / n))), ms / n, fling && i == n - 1);
}

/** A finger laid on the page and lifted, which stops it running on; nothing runs on otherwise. */
export async function brake(page: Page, cdp: CDPSession | null, gesture: Gesture) {
  if (gesture != "touch" || !cdp) return;
  const { width, height } = page.viewportSize()!;
  const at = [{ x: width / 2, y: height / 2 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Moves the pointer from `from` to `to` in about `ms`, one move a frame. */
export async function sweep(page: Page, [x0, y0]: number[], [x1, y1]: number[], ms: number) {
  const start = Date.now();
  for (;;) {
    const k = Math.min((Date.now() - start) / ms, 1);
    await page.mouse.move(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
    if (k == 1) return;
    await page.waitForTimeout(16);
  }
}
