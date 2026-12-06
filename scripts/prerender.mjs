#!/usr/bin/env node
/**
 * Pre-renders every page of the site into its own HTML file, after `vite build` (browser bundle)
 * and `vite build --ssr src/entry-server.tsx --outDir dist-ssr` (server bundle).
 *
 *   dist/index.html, dist/quiz/index.html, … dist/sources/index.html  (one real address per page)
 *   dist/404.html                                                     (unknown addresses, no redirect)
 *   dist/sitemap.xml                                                  (the 10 pages, lastmod = build date)
 *
 * Why a small script and not a plugin: it uses react-dom/server (the official React API) on the very
 * components the browser runs, adds no dependency and no headless browser, and every line is readable.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const SSR_DIR = resolve(ROOT, 'dist-ssr');
const SITE_URL = (process.env.SITE_URL ?? 'https://axpood.github.io/how-french-is-it/').replace(/\/?$/, '/');

const { ROUTES, renderPage, renderHead } = await import(pathToFileURL(resolve(SSR_DIR, 'entry-server.js')).href);

const template = readFileSync(resolve(DIST, 'index.html'), 'utf8');
for (const marker of ['<!--page-head-->', '<!--page-html-->']) {
  if (!template.includes(marker)) throw new Error(`dist/index.html has no ${marker} marker.`);
}

function page(path) {
  const head = renderHead(path, SITE_URL);
  const body = renderPage(path);
  if (!body.includes('<h1')) throw new Error(`Pre-rendered page ${path} has no <h1>.`);
  const html = template.replace('<!--page-head-->', head).replace('<!--page-html-->', body);
  if (/<!--page-(head|html)-->|%SITE_URL%|%BASE_PATH%|undefined/.test(head)) throw new Error(`Unfilled value in the <head> of ${path}.`);
  return html;
}

const written = [];
for (const { path } of ROUTES) {
  const folder = path === '/' ? DIST : resolve(DIST, path.slice(1));
  mkdirSync(folder, { recursive: true });
  const file = resolve(folder, 'index.html');
  writeFileSync(file, page(path));
  written.push(file.slice(ROOT.length + 1));
}

// Unknown addresses: GitHub Pages serves 404.html with status 404. It shows a clear message and a link
// to the home page, and does not redirect.
writeFileSync(resolve(DIST, '404.html'), page('/__page-not-found__'));
written.push('dist/404.html');

const today = new Date().toISOString().slice(0, 10);
const urls = ROUTES.map(({ path }) => `${SITE_URL}${path === '/' ? '' : `${path.slice(1)}/`}`);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`).join('\n')}
</urlset>
`;
writeFileSync(resolve(DIST, 'sitemap.xml'), sitemap);
written.push('dist/sitemap.xml');

rmSync(SSR_DIR, { recursive: true, force: true });
console.log(`Pre-rendered ${ROUTES.length} pages for ${SITE_URL}\n  ${written.join('\n  ')}`);
