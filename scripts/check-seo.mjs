#!/usr/bin/env node
/**
 * Checks that every page of the sitemap can be indexed, WITHOUT running JavaScript (plain HTTP fetches):
 * status 200, main content in the HTML, one <h1>, title (50–60 chars) and description (120–155 chars)
 * unique, canonical = sitemap address, no noindex, valid JSON-LD, no dead internal link, a real 404.
 *
 *   npm run build && npm run check:seo                       (local build, GitHub-Pages-like server)
 *   node scripts/check-seo.mjs --url https://axpood.github.io/how-french-is-it/   (live site)
 *
 * The local server (scripts/static-server.mjs) answers like GitHub Pages, with real 404s.
 */
import { startStaticServer, BASE_PATH } from './static-server.mjs';

const urlArg = process.argv.indexOf('--url');
const LIVE = urlArg !== -1 ? process.argv[urlArg + 1].replace(/\/?$/, '/') : null;
const SITE_URL = (process.env.SITE_URL ?? 'https://axpood.github.io/how-french-is-it/').replace(/\/?$/, '/');

const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
  return ok;
};

const server = LIVE ? null : await startStaticServer();
const origin = LIVE ? new URL(LIVE).origin : `http://127.0.0.1:${server.address().port}`;
const siteRoot = LIVE ?? `${origin}${BASE_PATH}`;
/** Sitemap address (always https://…github.io/…) -> address actually fetched. */
const local = (u) => (LIVE ? u : u.replace(SITE_URL, siteRoot));

async function get(url) {
  const res = await fetch(url, { redirect: 'manual' });
  const body = res.status === 200 || res.status === 404 ? await res.text() : '';
  return { status: res.status, body, type: res.headers.get('content-type') ?? '' };
}

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const all = (re, s) => [...s.matchAll(re)];
const one = (re, s) => s.match(re)?.[1];

try {
  // 1. Sitemap
  const sm = await get(`${siteRoot}sitemap.xml`);
  check(sm.status === 200, `sitemap.xml answered ${sm.status}`);
  const locs = all(/<loc>([^<]+)<\/loc>/g, sm.body).map((m) => m[1]);
  const lastmods = all(/<lastmod>([^<]+)<\/lastmod>/g, sm.body).map((m) => m[1]);
  check(locs.length === 10, `sitemap.xml lists ${locs.length} addresses instead of 10`);
  check(lastmods.length === locs.length && lastmods.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)), 'every sitemap entry needs a lastmod date');
  check(locs.every((u) => u.startsWith(SITE_URL) && u.endsWith('/')), 'sitemap addresses must be absolute, under the site URL, with a final slash');

  // 2. Every page, read as plain HTML (no JavaScript)
  const rows = [];
  const titles = new Map();
  const descriptions = new Map();
  const internal = new Set();
  for (const loc of locs) {
    const page = await get(local(loc));
    const h = page.body;
    const name = loc.slice(SITE_URL.length - 1) || '/';
    check(page.status === 200, `${name}: status ${page.status}`);
    check(page.type.startsWith('text/html'), `${name}: content type ${page.type}`);
    const titleTags = all(/<title>([^<]*)<\/title>/g, h);
    const descTags = all(/<meta name="description" content="([^"]*)"/g, h);
    const canonTags = all(/<link rel="canonical" href="([^"]*)"/g, h);
    check(titleTags.length === 1, `${name}: ${titleTags.length} <title> tags`);
    check(descTags.length === 1, `${name}: ${descTags.length} description tags`);
    check(canonTags.length === 1, `${name}: ${canonTags.length} canonical tags`);
    const title = decode(titleTags[0]?.[1] ?? '');
    const desc = decode(descTags[0]?.[1] ?? '');
    const canonical = canonTags[0]?.[1] ?? '';
    check(title.length >= 50 && title.length <= 60, `${name}: title is ${title.length} characters`);
    check(title.endsWith(' · How French Is It?'), `${name}: title does not end with the site name`);
    check(desc.length >= 120 && desc.length <= 155, `${name}: description is ${desc.length} characters`);
    check(!/undefined|%SITE_URL%|%BASE_PATH%|<!--page-/.test(h), `${name}: unfilled value in the HTML`);
    check(canonical === loc, `${name}: canonical ${canonical} is not ${loc}`);
    check(one(/<meta property="og:url" content="([^"]*)"/, h) === loc, `${name}: og:url differs from the canonical`);
    check(/<html lang="en-GB">/.test(h), `${name}: missing lang="en-GB"`);
    check(!/noindex/i.test(h), `${name}: contains noindex`);
    check(!/http-equiv="refresh"/i.test(h), `${name}: contains a meta refresh`);
    if (titles.has(title)) failures.push(`${name}: same title as ${titles.get(title)}`);
    if (descriptions.has(desc)) failures.push(`${name}: same description as ${descriptions.get(desc)}`);
    titles.set(title, name);
    descriptions.set(desc, name);
    for (const m of all(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g, h)) {
      try {
        JSON.parse(m[1]);
      } catch (e) {
        failures.push(`${name}: JSON-LD does not parse (${e.message})`);
      }
    }
    const ldTypes = all(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g, h).map((m) => {
      try {
        return JSON.parse(m[1])['@type'];
      } catch {
        return '?';
      }
    });
    const root = one(/<div id="root">([\s\S]*)<\/div>\s*<noscript>/, h) ?? '';
    const main = one(/<main[^>]*>([\s\S]*?)<\/main>/, root) ?? '';
    const text = main.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const h1s = all(/<h1[\s>]/g, root).length;
    check(h1s === 1, `${name}: ${h1s} <h1> in the HTML`);
    check(text.length > 200, `${name}: only ${text.length} characters of main content without JavaScript`);
    for (const m of all(/href="([^"]+)"/g, root)) {
      const href = decode(m[1]);
      if (href.startsWith(BASE_PATH)) internal.add(href.split('#')[0]);
    }
    for (const m of all(/(?:src|href)="(\/how-french-is-it\/[^"]+)"/g, h)) internal.add(m[1]);
    rows.push({ page: name, status: page.status, title: title.length, desc: desc.length, h1: h1s, text: text.length, tables: all(/<table/g, main).length, jsonld: ldTypes.join('+') || '–' });
  }
  console.table(rows);

  // 3. Every internal link and asset of every page answers 200
  for (const href of [...internal].sort()) {
    const res = await fetch(`${origin}${href}`, { redirect: 'manual' });
    check(res.status === 200, `internal link ${href} answered ${res.status}`);
  }
  console.log(`Internal links and assets checked: ${internal.size}`);

  // 4. Every page is linked from the menu (no orphan page)
  const home = (await get(local(SITE_URL))).body;
  const nav = one(/<nav aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/, home) ?? '';
  for (const loc of locs) {
    const path = new URL(loc).pathname;
    check(nav.includes(`href="${path}"`), `menu has no link to ${path}`);
  }

  // 5. Unknown address: real 404, clear message, link home, no redirect
  const missing = await get(`${siteRoot}this-page-does-not-exist/`);
  check(missing.status === 404, `unknown address answered ${missing.status}`);
  check(missing.body.includes('Page not found') && missing.body.includes(`href="${BASE_PATH}"`), '404 page needs a message and a link to the home page');
  // The old 404.html sent every address to the home page with `location.replace(base + '#/')`.
  // The only script left in the <head> acts on old "#/…" addresses only (tested in tests/seo.test.tsx).
  check(!/replace\(base \+ '#\/'\)/.test(missing.body), '404 page must not redirect to the home page');
  console.log(`Unknown address: ${missing.status}`);

  // 6. No robots.txt in the project folder (it would be ignored there; see docs/SEO_GUIDE.md)
  const robots = await fetch(`${siteRoot}robots.txt`, { redirect: 'manual' });
  check(robots.status === 404, `robots.txt answered ${robots.status}; it should not be published in the project folder`);
} finally {
  server?.close();
}

if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log('\nSEO check passed: 10 pages, sitemap, internal links, 404.');
