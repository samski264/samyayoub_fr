/**
 * The colours of the design system (Design system v2 in design/samy.pen), as its variables name
 * them. The page is dark at the top, light at the bottom: `text` and `bg` come in both.
 */
export const DS = {
  accent: "#ff8c00",
  accentPeak: "#ffe680",
  accentBlue: "#4e69c2",
  ink: "#0a0a0c",
  onInk: "#ffffff",
  ledOff: "#ffffff14",
  signalRed: "#ff3b30",
  signalMint: "#46f0cf",
  signalOrange: "#ff8c00",
  signalBlue: "#5b8cff",
  /** White at 18 %. */
  glassTint: "#ffffff2e",
  bgDark: "#000000",
  bgLight: "#ffffff",
  textMutedDark: "#ffffff66",
  textMutedLight: "#afafaf",
  /** The orb's window and strip lights. */
  orbBlue: "#4e69c2",
  orbWarm: "#ff8c00",
} as const;
