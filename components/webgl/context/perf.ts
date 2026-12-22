import { createTrace, type Trace } from "./trace";

/*
 * The optional instrumentation of the page's WebGL, for the test bench (perf/README.md) and for
 * Safari's Web Inspector on a phone: on with `?perf=1` in the address, as the page loads; off,
 * `trace` is null and nothing here changes the page.
 * On, the renderer and the scene keep a timestamped trace in memory (see trace.ts), read from the
 * console or by the bench as `__perf.export()`. The address may then ask for a diagnostic variant,
 * to find where a frame's cost comes from, never to validate a result: `off=` some of orbit, blur,
 * led and preview, comma-separated, and `res=` a factor on the internal resolution.
 */

const query = typeof location == "undefined" ? null : new URLSearchParams(location.search);
const on = query?.get("perf") == "1";
const parts = new Set(on ? (query!.get("off")?.split(",") ?? []) : []);
const scale = (on && Number(query!.get("res"))) || 1;

export const trace: Trace | null = on ? createTrace({ off: [...parts], res: scale }) : null;

declare global {
  interface Window {
    /** The trace, with `?perf=1`. */
    __perf?: Pick<Trace, "mark" | "reset" | "export">;
  }
}

if (trace) window.__perf = { mark: trace.mark, reset: trace.reset, export: trace.export };

/** Whether the diagnostic variant turns `part` off: GlassOrbit, the blur passes, the LEDs or the cards' previews. */
export const off = (part: "orbit" | "blur" | "led" | "preview") => parts.has(part);

/**
 * Settings of the glass or the orb as the diagnostic variant changes them: no blur pass, and the
 * internal resolution scaled. A copy, or `s` itself when the variant changes none of it.
 */
export function vary<T extends { passes?: number; dpr?: number; res?: number }>(s: T): T {
  if (!parts.has("blur") && scale == 1) return s;
  const v = { ...s };
  if (parts.has("blur") && v.passes != null) v.passes = 0;
  if (v.dpr != null) v.dpr *= scale;
  if (v.res != null) v.res *= scale;
  return v;
}
