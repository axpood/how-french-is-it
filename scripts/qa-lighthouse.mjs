#!/usr/bin/env node
/**
 * Runs Lighthouse (mobile and desktop presets) on every page of the production build.
 * Run `npm run build` first. Writes docs/lighthouse-report.json and prints the scores.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4174;
const BASE = `http://localhost:${PORT}/how-french-is-it/`;
const ROUTES = ['/', '/quiz', '/findings', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources'];
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

function startServer() {
  const proc = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('vite preview did not start')), 20000);
    proc.stdout.on('data', (d) => {
      if (String(d).includes(String(PORT))) {
        clearTimeout(t);
        ok(proc);
      }
    });
  });
}

const server = await startServer();
const chrome = await chromeLauncher.launch({
  chromePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  chromeFlags: ['--headless=new', '--no-sandbox'],
});
const results = [];
try {
  for (const preset of ['mobile', 'desktop']) {
    for (const route of ROUTES) {
      const url = `${BASE}#${route}`;
      const options = { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES };
      const run = await lighthouse(url, options, preset === 'desktop' ? desktopConfig : undefined);
      const lhr = run.lhr;
      const scores = Object.fromEntries(CATEGORIES.map((c) => [c, Math.round((lhr.categories[c]?.score ?? 0) * 100)]));
      const failed = Object.values(lhr.audits)
        .filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary')
        .map((a) => a.id);
      results.push({ preset, route, ...scores, failedBinaryAudits: failed });
      console.log(`${preset.padEnd(7)} ${route.padEnd(12)} perf ${scores.performance} · a11y ${scores.accessibility} · best practices ${scores['best-practices']} · SEO ${scores.seo}${failed.length ? `  (failed: ${failed.join(', ')})` : ''}`);
    }
  }
} finally {
  await chrome.kill();
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill();
  }
}
writeFileSync(resolve(ROOT, 'docs/lighthouse-report.json'), `${JSON.stringify({ lighthouseVersion: '13.7.0', date: new Date().toISOString().slice(0, 10), results }, null, 2)}\n`);
const min = (k) => Math.min(...results.map((r) => r[k]));
console.log(`\nMinimum over all pages: accessibility ${min('accessibility')}, best practices ${min('best-practices')}, SEO ${min('seo')}, performance ${min('performance')}`);
