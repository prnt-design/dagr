/**
 * Opens `label-throughput.html` in a headless Chromium, runs a plan of
 * measurements in it, and prints the results as JSON.
 *
 * Usage and the numbers this produced are in `README.md` beside it. Not part of
 * `pnpm bench:ci`: a browser frame time has no automated way to be re-measured
 * against a committed baseline, which is the same reason M4.10's GPU numbers
 * stay local.
 *
 * DAGR_BROWSER_DEPS points to a directory with playwright-core installed in
 * node_modules (default: this directory), and DAGR_CHROMIUM can override
 * Playwright's own Chromium. It rasterises in software either way, so the
 * numbers are not comparable across machines.
 */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const deps = createRequire(join(process.env.DAGR_BROWSER_DEPS ?? fileURLToPath(new URL('.', import.meta.url)), 'package.json'));
const { chromium } = deps('playwright-core');
const browser = await chromium.launch({
  ...(process.env.DAGR_CHROMIUM ? { executablePath: process.env.DAGR_CHROMIUM } : {}),
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', String(e)));
await page.goto('http://127.0.0.1:8733/bench/browser/label-throughput.html', { waitUntil: 'load' });
const plan = JSON.parse(process.argv[2]);
const results = await page.evaluate((p) => window.runBench(p), plan);
console.log(JSON.stringify(results, null, 1));
await browser.close();
