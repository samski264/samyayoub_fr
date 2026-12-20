/**
 * Whether the visitor has left the page alone: no pointer, scroll, key or touch for IDLE_AFTER ms.
 * Then the page's motion of its own (the orb's grain and drifts, its orbit, the schemas, the LED
 * buttons) stops where it is, and the loops that draw it stop with it: by then what the visitor set
 * moving has settled. It goes on at their first move (see onWake).
 */
const IDLE_AFTER = 10_000;

const ACTIVITY = ["pointermove", "pointerdown", "wheel", "scroll", "keydown", "touchstart", "resize", "focus"];

let lastActive = 0;
let asleep = false;
let idleTimer = 0;
const wakers = new Set<() => void>();

const checkIdle = () => {
  const left = lastActive + IDLE_AFTER - performance.now();
  if (left > 0) idleTimer = window.setTimeout(checkIdle, left);
  else {
    idleTimer = 0;
    asleep = true;
  }
};

const act = () => {
  lastActive = performance.now();
  if (!idleTimer) idleTimer = window.setTimeout(checkIdle, IDLE_AFTER);
  if (asleep) {
    asleep = false;
    for (const wake of [...wakers]) wake();
  }
};

if (typeof window != "undefined") {
  // Captured, for the scroll of any element too.
  for (const type of ACTIVITY) addEventListener(type, act, { capture: true, passive: true });
  // Back on the page.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) act();
  });
  act();
}

/** Whether the visitor has left the page alone (see IDLE_AFTER). */
export const idle = () => asleep;

/** Calls `wake` each time the visitor comes back after leaving the page alone; returns the unsubscribe. */
export function onWake(wake: () => void): () => void {
  wakers.add(wake);
  return () => void wakers.delete(wake);
}
