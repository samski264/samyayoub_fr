/** A screen the common paths run on: its CSS size, its device pixel ratio, and how it is used. */
export type Profile = {
  name: "mobile" | "tablet" | "desktop" | "desktop-hidpi";
  viewport: { width: number; height: number };
  dpr: number;
  /** A finger: touch events. */
  touch: boolean;
  /** A phone: the page's meta viewport is taken into account (isMobile). */
  phone: boolean;
  /** A mouse or a trackpad: hover. */
  mouse: boolean;
  /**
   * The network of the cold load, emulated on Chromium only (WebKit records it as not emulated):
   * latency in ms, throughputs in bytes/s. Null: the local server as it is.
   */
  network: { latency: number; download: number; upload: number } | null;
};

/**
 * The profiles of the plan (.cursor/plans): a phone, a hybrid tablet, a computer, and the computer
 * on a high-density screen, tested apart.
 */
export const profiles: Record<Profile["name"], Profile> = {
  mobile: {
    name: "mobile",
    viewport: { width: 393, height: 852 },
    dpr: 3,
    touch: true,
    phone: true,
    mouse: false,
    // Chrome DevTools' "Slow 4G" preset.
    network: { latency: 562.5, download: (1.6e6 / 8) * 0.9, upload: (750e3 / 8) * 0.9 },
  },
  tablet: {
    name: "tablet",
    viewport: { width: 820, height: 1180 },
    dpr: 2,
    touch: true,
    phone: false,
    mouse: true,
    network: null,
  },
  desktop: {
    name: "desktop",
    viewport: { width: 1440, height: 900 },
    dpr: 1,
    touch: false,
    phone: false,
    mouse: true,
    network: null,
  },
  "desktop-hidpi": {
    name: "desktop-hidpi",
    viewport: { width: 1440, height: 900 },
    dpr: 2,
    touch: false,
    phone: false,
    mouse: true,
    network: null,
  },
};
