import path from "node:path";
import { defineConfig } from "@playwright/test";
import type { Options } from "./bench";
import { profiles } from "./profiles";

const port = 3100;
const url = process.env.PERF_URL || `http://localhost:${port}`;

/**
 * The common paths (scenarios/), each defined once, on every profile in Chromium and WebKit: one
 * project per pair, as chromium-mobile. Against the production build (npm run build), served here
 * unless PERF_URL names another server. See README.md.
 */
export default defineConfig<Options>({
  testDir: "scenarios",
  outputDir: "results/.playwright",
  // One at a time: two measures side by side would share the machine.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  reporter: "list",
  use: { baseURL: url, trace: "off", video: "off", screenshot: "off" },
  projects: (["chromium", "webkit"] as const).flatMap((browserName) =>
    Object.values(profiles).map((profile) => ({
      name: `${browserName}-${profile.name}`,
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
  webServer: process.env.PERF_URL
    ? undefined
    : {
        command: `npm run start -- -p ${port}`,
        cwd: path.join(__dirname, ".."),
        url: `${url}/`,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
