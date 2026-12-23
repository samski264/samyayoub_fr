import type { CDPSession, Page } from "@playwright/test";

/*
 * The gestures of the paths, the same steps on every profile, made as each profile allows, and
 * recorded with the results (Meta.gesture):
 * - wheel: a mouse wheel or a trackpad, one event a frame, the page moving as the pace says; also
 *   the tablet's on WebKit, which Playwright cannot swipe;
 * - touch: a finger, on Chromium (DevTools protocol) or on the iOS Simulator's screen (see
 *   simulator.ts): constant-speed swipes, the pace made of a few of them; after the last one, the
 *   page may run on (fling) until a finger stops it (brake);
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

/** A finger on the screen, as the browser lets the bench lay one. */
export type Finger = {
  /** Moves the page by `dy` CSS px in about `ms` at a constant speed; with `fling`, lifted on the move: the page runs on. */
  swipe(dy: number, ms: number, fling: boolean): Promise<void>;
  /** Laid on the page and lifted, which stops it running on. */
  brake(): Promise<void>;
};

/** Chromium's finger, by the DevTools protocol. */
export const chromiumFinger = (page: Page, cdp: CDPSession): Finger => ({
  async swipe(dy, ms, fling) {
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
  },
  async brake() {
    const { width, height } = page.viewportSize()!;
    const at = [{ x: width / 2, y: height / 2 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  },
});

/**
 * Scrolls the page by `dy` CSS px in about `ms`, at the pace `ease`: by the `finger` in 4 swipes,
 * unless `ease` is linear, the page running on after the last one with `fling`; without a finger,
 * as `gesture` says.
 */
export async function scroll(
  page: Page,
  finger: Finger | null,
  gesture: Gesture,
  dy: number,
  ms: number,
  { ease = linear, fling = false }: { ease?: Ease; fling?: boolean } = {},
) {
  if (!finger) return paced(page, dy, ms, ease, gesture == "script" ? "script" : "wheel");
  const n = ease == linear ? 1 : 4;
  for (let i = 0; i < n; i++) await finger.swipe(Math.round(dy * (ease((i + 1) / n) - ease(i / n))), ms / n, fling && i == n - 1);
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
