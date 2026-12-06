#!/usr/bin/env node
/**
 * Browser QA on the production build (run `npm run build` first).
 *
 *  - serves dist/ with `vite preview`
 *  - opens every page in headless Chrome at 320, 768 and 1280 px
 *  - runs axe-core (WCAG 2.0/2.1/2.2 A and AA rules, colour contrast included)
 *  - checks for horizontal overflow, console errors and failed network requests
 *  - plays the quiz with the keyboard only
 *  - saves screenshots to docs/screenshots/
 *
 * Environment: CHROME_PATH (default /usr/bin/google-chrome).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4173;
const BASE = `http://localhost:${PORT}/how-french-is-it/`;
const SHOTS = resolve(ROOT, 'docs/screenshots');
const ROUTES = ['/', '/quiz', '/explorer', '/time', '/compare', '/method', '/limitations', '/sources'];
const WIDTHS = [320, 768, 1280];

mkdirSync(SHOTS, { recursive: true });

function startServer() {
  const proc = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  return new Promise((resolveP, reject) => {
    const timer = setTimeout(() => reject(new Error('vite preview did not start')), 20000);
    proc.stdout.on('data', (d) => {
      if (String(d).includes(String(PORT))) {
        clearTimeout(timer);
        resolveP(proc);
      }
    });
    proc.stderr.on('data', (d) => process.stderr.write(d));
  });
}

const report = { axe: [], overflow: [], console: [], network: [], keyboard: [], checks: [] };

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  try {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') report.console.push({ width, type: m.type(), text: m.text() });
      });
      page.on('pageerror', (e) => report.console.push({ width, type: 'pageerror', text: e.message }));
      page.on('requestfailed', (r) => {
        // ERR_ABORTED = the request was cancelled because the test navigated away (not a failure).
        if (r.failure()?.errorText !== 'net::ERR_ABORTED') report.network.push({ width, url: r.url(), error: r.failure()?.errorText });
      });
      page.on('request', (r) => {
        if (!r.url().startsWith(`http://localhost:${PORT}`)) report.network.push({ width, url: r.url(), error: 'external request' });
      });

      for (const route of ROUTES) {
        await page.goto(`${BASE}#${route}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('#page-title');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 0) report.overflow.push({ width, route, overflow });
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
        for (const v of axe.violations) {
          report.axe.push({ width, route, id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) });
        }
        const name = route === '/' ? 'home' : route.slice(1);
        await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SHOTS, `${name}-${width}.png`), fullPage: true });
      }

      // Quiz states for screenshots (mouse-free: keyboard only).
      await page.goto(`${BASE}#/quiz`, { waitUntil: 'networkidle' });
      await page.focus('input[type="range"]');
      for (let i = 0; i < 25; i += 1) await page.keyboard.press('ArrowLeft');
      const valueAfterKeys = await page.$eval('input[type="range"]', (el) => el.value);
      report.keyboard.push({ width, check: 'slider moves by 1 per arrow key (50 − 25 = 25)', ok: valueAfterKeys === '25', value: valueAfterKeys });
      await page.keyboard.press('Tab');
      const focusedText = await page.evaluate(() => document.activeElement?.textContent);
      report.keyboard.push({ width, check: 'Tab from slider reaches the Reveal button', ok: focusedText === 'Reveal', value: focusedText });
      await page.keyboard.press('Enter');
      await page.waitForSelector('#result-title');
      const focusAfterReveal = await page.evaluate(() => document.activeElement?.id);
      report.keyboard.push({ width, check: 'focus moves to the result after Reveal', ok: focusAfterReveal === 'result-title', value: focusAfterReveal });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SHOTS, `quiz-revealed-${width}.png`), fullPage: true });
      const axeRevealed = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of axeRevealed.violations) report.axe.push({ width, route: '/quiz (revealed)', id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help });

      for (let q = 0; q < 8; q += 1) {
        if (q > 0) {
          await page.focus('input[type="range"]');
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          await page.waitForSelector('#result-title');
        }
        // Tab to the "Next question" / "See my score" button.
        let label = '';
        for (let t = 0; t < 30 && !/Next question|See my score/.test(label); t += 1) {
          await page.keyboard.press('Tab');
          label = (await page.evaluate(() => document.activeElement?.textContent)) ?? '';
        }
        await page.keyboard.press('Enter');
      }
      await page.waitForSelector('#score-title');
      const focusOnScore = await page.evaluate(() => document.activeElement?.id);
      report.keyboard.push({ width, check: 'quiz completed with the keyboard; focus on the score', ok: focusOnScore === 'score-title', value: focusOnScore });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SHOTS, `quiz-score-${width}.png`), fullPage: true });
      const axeScore = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of axeScore.violations) report.axe.push({ width, route: '/quiz (score)', id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help });

      // Projection year notice in the Explorer.
      await page.goto(`${BASE}#/explorer`, { waitUntil: 'networkidle' });
      await page.selectOption('select >> nth=2', '2024');
      const notice = await page.locator('.notice--warning').count();
      report.checks.push({ width, check: 'Explorer shows the extrapolation notice for 2024', ok: notice === 1 });

      // Skip link.
      await page.goto(`${BASE}#/method`, { waitUntil: 'networkidle' });
      await page.reload({ waitUntil: 'networkidle' });
      await page.keyboard.press('Tab');
      const skip = await page.evaluate(() => document.activeElement?.textContent);
      await page.keyboard.press('Enter');
      const afterSkip = await page.evaluate(() => document.activeElement?.id);
      report.keyboard.push({ width, check: 'first Tab reaches "Skip to content" and Enter moves focus to main', ok: skip === 'Skip to content' && afterSkip === 'main', value: `${skip} -> ${afterSkip}` });

      await context.close();
    }
  } finally {
    await browser.close();
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill();
    }
  }

  writeFileSync(resolve(ROOT, 'docs/qa-browser-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  const serious = report.axe.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const keyboardFails = report.keyboard.filter((k) => !k.ok);
  const checkFails = report.checks.filter((k) => !k.ok);
  console.log(`axe violations: ${report.axe.length} (serious or critical: ${serious.length})`);
  for (const v of report.axe) console.log(`  [${v.impact}] ${v.id} @ ${v.route} ${v.width}px – ${v.help} (${v.nodes} nodes) ${v.targets ? v.targets.join(' | ') : ''}`);
  console.log(`horizontal overflow: ${report.overflow.length}`, report.overflow);
  console.log(`console errors/warnings: ${report.console.length}`, report.console.slice(0, 5));
  console.log(`external or failed requests: ${report.network.length}`, report.network.slice(0, 5));
  console.log(`keyboard checks: ${report.keyboard.length - keyboardFails.length}/${report.keyboard.length} passed`);
  for (const k of keyboardFails) console.log('  FAIL', k);
  console.log(`other checks: ${report.checks.length - checkFails.length}/${report.checks.length} passed`);
  console.log(`screenshots: ${SHOTS}`);
  if (serious.length || keyboardFails.length || checkFails.length || report.overflow.length || report.console.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
