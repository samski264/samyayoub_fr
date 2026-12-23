import path from "node:path";
import { defineConfig } from "@playwright/test";
import type { Options } from "./bench";
import { profiles } from "./profiles";
import { appium } from "./simulator";

const port = 3100;
const url = process.env.PERF_URL || `http://localhost:${port}`;
const simulator = process.env.PERF_SIMULATOR;
if (simulator && !simulator.startsWith("iPhone")) throw new Error(`PERF_SIMULATOR names an iPhone, as "iPhone 17": the paths have no profile for ${simulator}.`);

/**
 * The common paths (scenarios/), each defined once, on every profile in Chromium and WebKit: one
 * project per pair, as chromium-mobile; the two paths that wait for the page to go to sleep (repos,
 * arriere-plan: 2 minutes of waiting a screen) on three of them only. Against the production build (npm run build), served here
 * unless PERF_URL names another server. With PERF_SIMULATOR, one project instead, safari-mobile:
 * the mobile profile in Safari on that iPhone of the iOS Simulator, through Appium, started here
 * (see simulator.ts). See README.md.
 */
export default defineConfig<Options>({
  testDir: "scenarios",
  outputDir: "results/.playwright",
  // Every screen at once: side by side they share the machine, which lengthens the times measured
  // (the GPU time 2 to 3 times) and leaves what is counted as it is. --workers=1 for one at a time,
  // to compare times. The simulator is one device: one at a time.
  workers: simulator ? 1 : 8,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  reporter: "list",
  use: { baseURL: url, trace: "off", video: "off", screenshot: "off" },
  projects: simulator
    ? [{ name: "safari-mobile", use: { profile: profiles.mobile } }]
    : (["chromium", "webkit"] as const).flatMap((browserName) =>
        Object.values(profiles).map((profile) => ({
          name: `${browserName}-${profile.name}`,
          grepInvert: ["chromium-mobile", "chromium-desktop", "webkit-mobile"].includes(`${browserName}-${profile.name}`) ? undefined : / (repos|arriere-plan)$/,
          use: {
            browserName,
            // Chromium's new headless mode, which draws with the GPU: its headless shell uses SwiftShader.
            channel: browserName == "chromium" ? "chromium" : undefined,
            profile,
            viewport: profile.viewport,
            deviceScaleFactor: profile.dpr,
            hasTouch: profile.touch,
            isMobile: profile.phone,
          },
        })),
      ),
  webServer: [
    ...(process.env.PERF_URL ? [] : [{ command: `npm run start -- -p ${port}`, cwd: path.join(__dirname, ".."), url: `${url}/`, reuseExistingServer: true, timeout: 60_000 }]),
    ...(simulator ? [{ command: `npx appium --port ${new URL(appium).port}`, url: `${appium}/status`, reuseExistingServer: true, timeout: 60_000 }] : []),
  ],
});
