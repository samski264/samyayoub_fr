const accent = "#ff8c00";
const accentBlue = "#4e69c2";

/**
 * The colours of the design system (Design system v2 in design/samy.pen), as its variables name
 * them. The page is dark at the top, light at the bottom: `text` and `bg` come in both.
 * Also set on <html> as CSS variables, `--ds-` and the name in kebab case (see app/layout.tsx).
 */
export const DS = {
  accent,
  accentBlue,
  accentBlueLight: "#cfd9ff",
  accentBluePale: "#e8eefc",
  accentBlueDeep: "#04276c",
  ink: "#0a0a0c",
  onInk: "#ffffff",
  ledOff: "#ffffff14",
  signalRed: "#ff3b30",
  signalMint: "#00ff8c",
  signalBlue: "#5b8cff",
  signalBlueDark: "#5c4aff",
  /** White at 18 %. */
  glassTint: "#ffffff2e",
  navFill: "#ffffffa6",
  surfaceHover: "#ededed",
  border: "#00000026",
  bgDark: "#000000",
  bgLight: "#ffffff",
  textDark: "#ffffff",
  textLight: "#000000",
  textBody: "#323232",
  textSubtle: "#bfbfbf",
  textMutedDark: "#ffffff66",
  textMutedLight: "#afafaf",
  /** The orb's window and strip lights. */
  orbBlue: accentBlue,
  orbWarm: accent,
} as const;
