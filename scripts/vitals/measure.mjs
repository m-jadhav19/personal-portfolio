/**
 * Loads the live site several times as a throttled phone, uses it, and writes
 * LCP, INP and CLS to a JSON file that the Web Vitals widget reads.
 *
 *   npm run measure -- <output file>
 *
 * These are lab tests, not visitor data. Each run is a fresh first visit.
 * VITALS_URL, VITALS_RUNS and VITALS_CHANNEL override the defaults.
 */

import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { chromium, devices } from "playwright";

const URL_TO_TEST = process.env.VITALS_URL ?? "https://mandar.is-a.dev/";
const RUNS = Number(process.env.VITALS_RUNS ?? 10);
const OUTPUT = process.argv[2] ?? "vitals.json";
const TIMEOUT_MS = 45_000;

/** Lighthouse's mobile preset: slow 4G and a CPU four times slower. */
const NETWORK = {
  offline: false,
  latency: 562.5,
  downloadThroughput: (1474.56 * 1024) / 8,
  uploadThroughput: (675 * 1024) / 8,
};
const CPU_SLOWDOWN = 4;

/** Google's limits: up to `good` is good, above `poor` is poor. */
const LIMITS = {
  LCP: { good: 2500, poor: 4000 },
  INP: { good: 200, poor: 500 },
  CLS: { good: 0.1, poor: 0.25 },
};

const vitalsScript = await readFile(
  path.join(
    path.dirname(createRequire(import.meta.url).resolve("web-vitals")),
    "web-vitals.iife.js",
  ),
  "utf8",
);

const collector = `${vitalsScript}
window.__vitals = {};
for (const name of ["LCP", "INP", "CLS"]) {
  webVitals["on" + name](
    (metric) => { window.__vitals[name] = metric.value; },
    { reportAllChanges: true, durationThreshold: 16 },
  );
}`;

async function measureOnce(browser) {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT_MS);

    // Keep these visits out of Vercel Analytics and Speed Insights. Both load a script.js.
    await page.route(/\/script\.js(\?|$)/, (route) => route.abort());
    await page.addInitScript(collector);

    const client = await context.newCDPSession(page);
    await client.send("Network.enable");
    await client.send("Network.emulateNetworkConditions", NETWORK);
    await client.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });

    const response = await page.goto(URL_TO_TEST, { waitUntil: "load" });
    if (!response?.ok()) throw new Error(`The site answered ${response?.status()}`);

    // Use the page as a visitor would. Taps wait until the intro has left the screen.
    const next = page.getByRole("button", { name: "Next project" });
    for (let tap = 0; tap < 2; tap += 1) {
      // Centered, so that the fixed header does not cover it.
      await next.evaluate((button) => button.scrollIntoView({ block: "center" }));
      await next.tap();
      await page.waitForTimeout(1000);
    }
    await page.getByRole("button", { name: "Menu", exact: true }).tap();
    await page.waitForTimeout(1000);

    const vitals = await page.evaluate(() => window.__vitals);
    for (const name of Object.keys(LIMITS)) {
      if (typeof vitals[name] !== "number") throw new Error(`No ${name} was reported`);
    }
    return vitals;
  } finally {
    await context.close();
  }
}

function summarize(name, values) {
  const { good, poor } = LIMITS[name];
  const sorted = [...values].sort((a, b) => a - b);
  const share = (test) => values.filter(test).length / values.length;
  return {
    p75: Number(sorted[Math.ceil(sorted.length * 0.75) - 1].toFixed(4)),
    good: share((value) => value <= good),
    needsWork: share((value) => value > good && value <= poor),
    poor: share((value) => value > poor),
  };
}

const browser = await chromium.launch({ channel: process.env.VITALS_CHANNEL });
const results = [];
try {
  for (let run = 1; run <= RUNS; run += 1) {
    try {
      const vitals = await measureOnce(browser);
      results.push(vitals);
      console.log(`Run ${run}`, vitals);
    } catch (error) {
      console.error(`Run ${run} failed: ${String(error).split("\n")[0]}`);
    }
  }
} finally {
  await browser.close();
}

// A few good runs out of many failed ones would paint a false picture.
if (results.length < Math.ceil(RUNS * 0.8)) {
  throw new Error(`Only ${results.length} of ${RUNS} runs finished`);
}

const report = {
  url: URL_TO_TEST,
  measuredAt: Date.now(),
  runs: results.length,
  metrics: Object.fromEntries(
    Object.keys(LIMITS).map((name) => [
      name,
      summarize(name, results.map((vitals) => vitals[name])),
    ]),
  ),
};
await writeFile(OUTPUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
