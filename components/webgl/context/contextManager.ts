import { useCallback, useState } from "react";

/**
 * How long a lost context may take to come back, the page shown, before its canvas is given up
 * for a new one (see ContextEvents.dead); also the wait before asking again for a context refused
 * after a loss.
 */
export const RESTORE_WAIT = 3000;

/**
 * How long the page stays hidden before its context is let go, to free the GPU: it is restored
 * when the page shows again, and drawn again from scratch.
 */
const RELEASE_AFTER = 60_000;

/** New canvases made for a context lost for good, at most, while the component stays mounted. */
const RETRIES = 3;

type GL = WebGLRenderingContext | WebGL2RenderingContext;

export type ContextEvents = {
  /** The context is lost: stop drawing. What was made in it is gone. */
  lost(): void;
  /** It is back, blank: make everything again, then draw. */
  restored(): void;
  /** The page is hidden: stop drawing. */
  hidden(): void;
  /** The page shows again: draw, unless the context is lost. */
  shown(): void;
  /**
   * Lost for good: not back RESTORE_WAIT ms after the loss, or after the page shows again. The
   * canvas will not get a context again: only a new one can (see useRetries).
   */
  dead?(): void;
};

/**
 * Keeps `gl` through the losses of its context, and while the page is not shown:
 * - lost, its default is prevented, without which the browser does not restore it;
 * - lost without its event, as WebKit may leave the context of a page sent to the background:
 *   found when the page shows again;
 * - not back in time (an evicted context, or one the browser forgets): `dead`;
 * - the page hidden (another tab, the window minimised, the back-forward cache): `hidden`, and
 *   after RELEASE_AFTER, the context let go, to be restored when the page shows again.
 * Returns the end of the watch, to call before letting the context go.
 */
export function watchContext(gl: GL, on: ContextEvents): () => void {
  const canvas = gl.canvas as HTMLCanvasElement;
  // Kept from before any loss: a lost context gives no extension.
  let ext = gl.getExtension("WEBGL_lose_context");
  let lost = false;
  // Let go while the page was hidden, to restore when it shows.
  let released = false;
  let wait = 0;
  let release = 0;

  const lose = () => {
    if (lost) return;
    lost = true;
    on.lost();
  };
  // Lost, the page shown: given up if not back in time. Hidden, the time does not run.
  const watch = () => {
    clearTimeout(wait);
    if (lost && !document.hidden && on.dead) wait = window.setTimeout(() => on.dead?.(), RESTORE_WAIT);
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    lose();
    watch();
  };
  const onRestored = () => {
    clearTimeout(wait);
    lost = released = false;
    ext = gl.getExtension("WEBGL_lose_context") ?? ext;
    on.restored();
  };
  const hide = () => {
    clearTimeout(wait);
    clearTimeout(release);
    on.hidden();
    release = window.setTimeout(() => {
      if (lost || !ext) return;
      released = true;
      ext.loseContext();
    }, RELEASE_AFTER);
  };
  const show = () => {
    clearTimeout(release);
    if (gl.isContextLost()) lose();
    if (released) {
      released = false;
      ext?.restoreContext();
    }
    watch();
    on.shown();
  };
  const onVisibility = () => (document.hidden ? hide() : show());
  // Back from the back-forward cache, where some browsers send no visibilitychange.
  const onPageShow = (e: PageTransitionEvent) => {
    if (e.persisted) show();
  };

  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  document.addEventListener("visibilitychange", onVisibility);
  addEventListener("pagehide", hide);
  addEventListener("pageshow", onPageShow);
  if (document.hidden) hide();

  return () => {
    clearTimeout(wait);
    clearTimeout(release);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    document.removeEventListener("visibilitychange", onVisibility);
    removeEventListener("pagehide", hide);
    removeEventListener("pageshow", onPageShow);
  };
}

/**
 * Runs `draw`, unless the context is lost. Lost while it runs, its calls given the null objects a
 * lost context makes (a shader, a program) throw: the drawing is dropped, and the lost event follows.
 */
export function guard(gl: GL, draw: () => void) {
  if (gl.isContextLost()) return;
  try {
    draw();
  } catch (e) {
    if (!gl.isContextLost()) throw e;
  }
}

/**
 * For a component that makes its WebGL canvas in an effect: a count to put in that effect's
 * dependencies, and `retry`, which raises it so that the effect makes a new canvas, when the
 * context is lost for good (see ContextEvents.dead). RETRIES times at most.
 */
export function useRetries(): [number, () => void] {
  const [count, setCount] = useState(0);
  const retry = useCallback(() => setCount((n) => Math.min(n + 1, RETRIES)), []);
  return [count, retry];
}
