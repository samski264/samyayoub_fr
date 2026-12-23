import http from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import type { Finger } from "./gestures";

/*
 * Safari on the iOS Simulator, in place of a Playwright browser: set with PERF_SIMULATOR, the name
 * of an iPhone as Xcode lists it ("iPhone 17"). Driven through Appium, which the config starts, and
 * its XCUITest driver: the page by the WebDriver protocol, the finger laid on the simulator's
 * screen as a visitor's, with Safari's own scroll, inertia and bar.
 * The bench and the paths get what they use of Playwright's page, made here of WebDriver commands.
 * Appium cannot run a script before the page's own: the page is reached through a relay, which
 * adds the probe at the top of each document it passes on.
 * A simulator draws with the Mac's GPU: its times qualify no iPhone (see ios.md).
 */

export const appium = "http://127.0.0.1:4723";

type Box = { x: number; y: number; width: number; height: number };

/** A request the relay passed on whole, as Playwright gives one finished. */
type Finished = { resourceType(): string; sizes(): Promise<{ responseBodySize: number }> };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits for `check` to hold, looked at ten times a second, for `timeout` ms at most. */
async function until(check: () => Promise<boolean>, timeout: number, otherwise: string) {
  for (const end = Date.now() + timeout; !(await check()); await sleep(100)) if (Date.now() > end) throw new Error(otherwise);
}

async function command(method: string, path: string, body?: unknown) {
  const response = await fetch(appium + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`Appium, ${method} ${path}: ${value?.message ?? response.status}`);
  return value;
}

/**
 * A relay to the server at `target`, on a port of its own: an address the browser has nothing of
 * in its cache. Each document passed on gets `script` at the top of its head, where it runs before
 * the page's own scripts. Also what Playwright knows of the network and Appium does not: the
 * requests finished, by kind and size as received, and whether any is still open.
 */
async function relay(target: string, script: string) {
  // Playwright's names for what the browser says a request is for (Sec-Fetch-Dest).
  const kinds: Record<string, string> = { style: "stylesheet", video: "media", audio: "media", track: "texttrack", empty: "fetch" };
  const listeners: ((request: Finished) => void)[] = [];
  let [open, last] = [0, Date.now()];

  const server = http.createServer((request, response) => {
    open++;
    response.on("close", () => {
      open--;
      last = Date.now();
    });
    // A page of the relay's own, at the phone's scale, which notes where a finger touches it (see simulate).
    if (request.url == "/perf-blank")
      return void response
        .setHeader("content-type", "text/html")
        .end(
          '<meta name="viewport" content="width=device-width, initial-scale=1">' +
            '<script>addEventListener("touchstart", (e) => (document.title = e.touches[0].clientX + " " + e.touches[0].clientY))</script>',
        );

    const dest = String(request.headers["sec-fetch-dest"] ?? "other");
    const headers = { ...request.headers, host: new URL(target).host };
    if (dest == "document") {
      headers["accept-encoding"] = "gzip";
      // Asked for whole each time: one the browser kept would carry another test's probe.
      delete headers["if-none-match"];
      delete headers["if-modified-since"];
    }
    const up = (target.startsWith("https") ? https : http).request(target + request.url, { method: request.method, headers }, (from) => {
      const html = dest == "document" && String(from.headers["content-type"]).startsWith("text/html");
      const chunks: Buffer[] = [];
      let bytes = 0;
      // Dropped by the browser, or by the server: dropped on the other side too, and not counted.
      response.on("close", () => from.destroy());
      from.on("error", () => response.destroy());
      from.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (html) chunks.push(chunk);
      });
      from.on("end", () => {
        for (const listener of listeners) listener({ resourceType: () => kinds[dest] ?? dest, sizes: async () => ({ responseBodySize: bytes }) });
        if (!html) return;
        const body = Buffer.concat(chunks);
        const page = (from.headers["content-encoding"] == "gzip" ? gunzipSync(body) : body).toString();
        const changed = ["content-encoding", "content-length", "transfer-encoding", "etag", "last-modified"];
        response.writeHead(from.statusCode!, Object.fromEntries(Object.entries(from.headers).filter(([name]) => !changed.includes(name))));
        response.end(page.replace(/<head[^>]*>/, (head) => `${head}<script>${script}</script>`));
      });
      if (html) return;
      response.writeHead(from.statusCode!, from.headers);
      from.pipe(response);
    });
    up.on("error", () => response.destroy());
    request.pipe(up);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    listeners,
    /** No request open for half a second: Playwright's "networkidle". */
    idle: () => until(async () => !open && Date.now() - last > 500, 30_000, "The page's requests did not end."),
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}

/**
 * Safari opened on the simulator named `device`, on a relay to `url` adding `script` to its
 * pages: its page, as the bench and the paths use Playwright's; its finger; what it is; and
 * close(), to end with.
 */
export async function simulate(device: string, url: string, script: string, reducedMotion: boolean) {
  const through = await relay(new URL(url).origin, script);
  const { sessionId, capabilities } = await command("POST", "/session", {
    capabilities: {
      alwaysMatch: {
        platformName: "iOS",
        browserName: "Safari",
        "appium:automationName": "XCUITest",
        "appium:deviceName": device,
        // Past the longest wait of a path without a command: the minute in the background.
        "appium:newCommandTimeout": 300,
        // Under the 5 minutes Node waits for an answer, so that Appium says what went wrong.
        "appium:wdaLaunchTimeout": 240_000,
        // The page never stops moving: a gesture does not wait for it to.
        "appium:waitForIdleTimeout": 0,
        // The simulator keeps both from one session to the next: given each time.
        "appium:reduceMotion": reducedMotion,
        "appium:orientation": "PORTRAIT",
      },
    },
  });
  const session = (method: string, path: string, body?: unknown) => command(method, `/session/${sessionId}${path}`, body);
  const close = async () => {
    try {
      await session("DELETE", "");
    } finally {
      through.close();
    }
  };

  // The page's address and size, as of the last script run in it.
  let [address, viewport] = [through.url, { width: 0, height: 0 }];
  // Where the page's top left corner is on the screen, in points: a finger is given there.
  let [left, top] = [0, 0];

  const evaluate = async (fn: unknown, arg?: unknown) => {
    const [value, href, width, height] = JSON.parse(
      await session("POST", "/execute/sync", {
        script: `const arg = arguments[0]; return (async () => JSON.stringify([(await (${fn})(arg)) ?? null, location.href, innerWidth, innerHeight]))()`,
        args: [arg ?? null],
      }),
    );
    [address, viewport] = [href, { width, height }];
    return value;
  };

  /** One finger's moves on the screen, from first to last (WebDriver's pointer actions), `x` and `y` in the page. */
  const touch = (moves: object[]) => session("POST", "/actions", { actions: [{ type: "pointer", id: "finger", parameters: { pointerType: "touch" }, actions: moves }] });
  const to = (x: number, y: number, duration = 0) => ({ type: "pointerMove", duration, x: Math.round(left + x), y: Math.round(top + y) });
  const hold = (duration: number) => ({ type: "pause", duration });
  const [down, up] = [{ type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }];
  const tap = (x: number, y: number) => touch([to(x, y), down, hold(50), up]);

  const goto = async (path: string) => {
    await session("POST", "/url", { url: new URL(path, through.url).href });
    await evaluate(() => 0);
  };

  const locator = (selector: string) => {
    const boundingBox = (): Promise<Box | null> =>
      evaluate((selector: string) => {
        const el = document.querySelector(selector);
        const r = el?.getBoundingClientRect();
        return r && r.width && r.height && getComputedStyle(el!).visibility != "hidden" ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
      }, selector);
    const self = {
      first: () => self,
      boundingBox,
      isVisible: async () => !!(await boundingBox()),
      count: (): Promise<number> => evaluate((selector: string) => document.querySelectorAll(selector).length, selector),
      waitFor: ({ timeout = 30_000 } = {}) => until(self.isVisible, timeout, `Nothing shown matches ${selector}.`),
    };
    return self;
  };

  const page = {
    async goto(path: string) {
      await goto(path);
      if (!(await evaluate(() => !!window.__probe))) throw new Error("The relay did not add the probe to the page.");
    },
    evaluate,
    locator,
    /** A link, by its label or its text; clicked by script, not by the finger. */
    getByRole: (role: "link", { name }: { name: string }) => ({
      click: () =>
        evaluate((name: string) => {
          const links = [...document.querySelectorAll("a")];
          links.find((a) => (a.ariaLabel ?? a.textContent ?? "").toLowerCase().includes(name.toLowerCase()))!.click();
        }, name),
    }),
    /** `glob` as "**" then the end of the address. */
    waitForURL: (glob: string) =>
      until(async () => (await evaluate(() => location.href)).endsWith(glob.replace("**", "")), 30_000, `The page did not get to ${glob}.`),
    async goBack() {
      const from = address;
      await evaluate(() => history.back());
      await until(async () => (await evaluate(() => location.href)) != from, 30_000, "The page did not go back.");
    },
    waitForLoadState: () => through.idle(),
    waitForTimeout: sleep,
    /** The address as the page would have it without the relay. */
    url: () => address.replace(through.url, new URL(url).origin),
    viewportSize: () => viewport,
    /** No size of its own to a phone's screen: turned to the side the size is the longest on. */
    setViewportSize: ({ width, height }: { width: number; height: number }) =>
      session("POST", "/orientation", { orientation: width > height ? "LANDSCAPE" : "PORTRAIT" }),
    touchscreen: { tap },
    on: (event: "requestfinished", listener: (request: Finished) => void) => void through.listeners.push(listener),
  };

  /** The page's scroll once it has stopped, and the furthest it goes. */
  const rest = (): Promise<[number, number]> =>
    evaluate(async () => {
      let [last, still] = [scrollY, 0];
      for (let i = 0; i < 120 && still < 3; i++) {
        await new Promise(requestAnimationFrame);
        still = scrollY == last ? still + 1 : 0;
        last = scrollY;
      }
      return [scrollY, document.documentElement.scrollHeight - innerHeight];
    });

  const finger: Finger = {
    async swipe(dy, ms, fling) {
      const speed = Math.abs(dy) / ms;
      // Strokes around the screen's middle, over 55 % of its height at most, each from where the
      // last one left the page; two more than the distance asks for, to make up for what they miss.
      const reach = 0.55 * viewport.height;
      let [y, end] = await rest();
      const aim = y + dy;
      for (let i = 0; i < Math.abs(dy) / reach + 2; i++, [y, end] = await rest()) {
        // Never past the page's ends, which move with Safari's bar: pulled down at its top, Safari reloads it.
        const remaining = Math.min(Math.max(aim, 0), end) - y;
        if (Math.abs(remaining) <= 16) return;
        const [x, middle, way] = [viewport.width / 2, viewport.height / 2, Math.sign(remaining)];
        const last = Math.abs(remaining) <= reach;
        // With a fling to come, half a stroke is kept for it.
        const d = last ? Math.abs(remaining) : Math.min(reach, fling ? Math.abs(remaining) - reach / 2 : reach);
        // Safari follows the finger once it has moved 10 points, from where it is a frame later.
        const travel = d + 10 + speed * 16;
        const [a, b] = [middle + (way * travel) / 2, middle - (way * travel) / 2];
        // A finger moving up scrolls the page down. Lifted on the move, the page runs on.
        if (fling && last) return void (await touch([to(x, a), down, to(x, b, Math.round(travel / speed)), up]));
        // Lifted still, the page runs on all the same after a fast stroke: the finger ends it slowly.
        await touch([to(x, a), down, to(x, b + way * 12, Math.round((travel - 12) / speed)), to(x, b, 250), hold(100), up]);
      }
    },
    // On the page's edge, beside its cards: there, a tap opens nothing, were the page already still.
    brake: () => tap(8, viewport.height / 2),
  };

  try {
    await session("POST", "/timeouts", { script: 120_000, pageLoad: 60_000 });
    await session("POST", "/appium/settings", { settings: { animationCoolOffTimeout: 0 } });
    // Where the page is on the screen: a tap given at the screen's (100, 300), as the relay's page gets it.
    await goto("/perf-blank");
    await until(async () => (await tap(100, 300), !!(await evaluate(() => document.title))), 10_000, "The finger did not reach the page.");
    const [x, y] = (await evaluate(() => document.title)).split(" ").map(Number);
    [left, top] = [100 - x, 300 - y];
  } catch (error) {
    await close().catch(() => {});
    throw error;
  }

  return {
    page: page as unknown as Page,
    finger,
    browser: {
      name: "safari",
      version: String(capabilities.platformVersion),
      device: `${device} simulator, iOS ${capabilities.platformVersion}`,
      dpr: (await evaluate(() => devicePixelRatio)) as number,
    },
    close,
  };
}
