import type { Bench } from "./bench";

/** The / page as the paths go through it: its cards, by their variant (see components/card/Card.tsx). */
export const lab = {
  standardPlus: '[data-project-variant="hero"]',
  immatis: '[data-project-variant="full"]',
  medium: '[data-project-variant="medium"]',
};

/** How long the visitor leaves the page alone before its motion stops (IDLE_AFTER in components/webgl/context/idle.ts). */
export const idleAfter = 10_000;

/** Back at the top of the page, left alone past idleAfter: the same state to compare what the page holds. */
export async function rest(bench: Bench) {
  await bench.page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await bench.page.waitForTimeout(idleAfter + 1000);
}

/** The scroll that shows the most of the medium cards: the middle of their rows at the middle of the screen. */
export function gridCenter(bench: Bench) {
  return bench.page.evaluate((selector) => {
    const cards = [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
    const middle = (Math.min(...cards.map((r) => r.top)) + Math.max(...cards.map((r) => r.bottom))) / 2;
    return Math.min(Math.max(scrollY + middle - innerHeight / 2, 0), document.documentElement.scrollHeight - innerHeight);
  }, lab.medium);
}

/**
 * The glass canvas against the page now: whether its CSS box is as wide as the root's, its backing
 * px per CSS px, and the largest gap between a panel and its glass in the last frame drawn (see
 * trace.ts), with that frame's end.
 */
export function glass(bench: Bench) {
  return bench.page.evaluate(() => {
    const root = document.querySelector<HTMLElement>(".glass-root");
    const canvas = root?.querySelector<HTMLCanvasElement>("canvas.glass-canvas");
    const frame = window.__perf?.export().frames.at(-1);
    return {
      on: !!root?.classList.contains("glass-on"),
      wide: !!canvas && canvas.clientWidth == root!.clientWidth,
      ratio: canvas ? canvas.width / canvas.clientWidth : null,
      align: frame?.align ?? null,
      drawn: frame?.end ?? null,
    };
  });
}

/** The middle of the first element matching `selector` on the screen, CSS px. */
export async function middle(bench: Bench, selector: string) {
  const r = (await bench.page.locator(selector).first().boundingBox())!;
  return [r.x + r.width / 2, r.y + r.height / 2];
}
