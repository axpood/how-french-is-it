# SEO – results (phases 1 to 5)

Measured on 6 December 2026 on branch `seo` (starting point: `main` at `6715d77`, see [`SEO_BASELINE.md`](SEO_BASELINE.md)). Same tools as the baseline: Node 22.23.5, Vite 8.4.1, Vitest 5.1.2, Playwright 1.65.2 with headless Google Chrome, axe-core 4.14.1, Lighthouse 13.7.0. All local checks use the production build served by `scripts/static-server.mjs`, which answers like GitHub Pages (real 404s), not `vite preview` (200 for every address).

The guide for Search Console, Bing and what to expect is in [`SEO_GUIDE.md`](SEO_GUIDE.md) (French).

## What changed

| Before | After |
|---|---|
| Hash routes (`#/quiz`): one indexable URL | Real addresses, one per page, answering 200: `/how-french-is-it/`, `quiz/`, `findings/`, `explorer/`, `overview/`, `time/`, `compare/`, `method/`, `limitations/`, `sources/` |
| Empty `<div id="root">` until JavaScript runs | Every page pre-rendered at build with `react-dom/server` (`scripts/prerender.mjs`), then hydrated |
| One title and description in the HTML; others set by JavaScript | Unique `<title>` (50–60 characters) and description (120–155) in the HTML of each page, canonical, Open Graph, Twitter card |
| No structured data | JSON-LD: `WebSite` (home), `Dataset` (Sources; coverage and countries from `dataset.json`), `BreadcrumbList` (sub-pages) |
| `sitemap.xml` with 1 URL | 10 URLs, `lastmod` = build date |
| `robots.txt` in the project folder (ignored by crawlers) | Removed; reason documented |
| `404.html` redirecting everything to the home page | Real 404 page: message and link home, no redirect |
| Footer links to 3 pages | Footer links to all 10 pages |
| – | Old `#/…` links redirect to the real page, keeping their settings (also when only the fragment changes) |
| – | Settings (`?country=…`) stay in the query; canonical is always the bare page address |
| – | Optional Search Console meta tag through the `GOOGLE_SITE_VERIFICATION` repository variable |

Not touched: `data/raw/`, `src/data/dataset.json`, `scripts/build-data.mjs`, the quiz formula, the Method and Limitations texts, every figure shown.

## Tests

```
 Test Files  13 passed (13)
      Tests  208 passed (208)
```

177 tests before (all still pass, 7 updated for the new addresses), plus `tests/seo.test.tsx`: routing, title and description lengths and uniqueness, no figure in them, canonical, JSON-LD parse and content, the old-link redirect script (including no loop and odd values), navigation without reloading, and server rendering + hydration of every page with no error.

## Build

```
Data check passed: dataset.json and benchmarks.json match the raw files.
✓ built in 273ms
✓ built in 65ms
Pre-rendered 10 pages for https://axpood.github.io/how-french-is-it/
```

## Pages read without JavaScript (`npm run check:seo`)

```
┌─────────┬─────────────────┬────────┬───────┬──────┬────┬──────┬────────┬──────────────────────────┐
│ (index) │ page            │ status │ title │ desc │ h1 │ text │ tables │ jsonld                   │
├─────────┼─────────────────┼────────┼───────┼──────┼────┼──────┼────────┼──────────────────────────┤
│ 0       │ '/'             │ 200    │ 56    │ 147  │ 1  │ 1108 │ 0      │ 'WebSite'                │
│ 1       │ '/quiz/'        │ 200    │ 57    │ 138  │ 1  │ 523  │ 0      │ 'BreadcrumbList'         │
│ 2       │ '/findings/'    │ 200    │ 59    │ 134  │ 1  │ 2374 │ 0      │ 'BreadcrumbList'         │
│ 3       │ '/explorer/'    │ 200    │ 55    │ 136  │ 1  │ 1523 │ 1      │ 'BreadcrumbList'         │
│ 4       │ '/overview/'    │ 200    │ 58    │ 128  │ 1  │ 2325 │ 1      │ 'BreadcrumbList'         │
│ 5       │ '/time/'        │ 200    │ 59    │ 132  │ 1  │ 2153 │ 1      │ 'BreadcrumbList'         │
│ 6       │ '/compare/'     │ 200    │ 54    │ 128  │ 1  │ 1461 │ 1      │ 'BreadcrumbList'         │
│ 7       │ '/method/'      │ 200    │ 57    │ 132  │ 1  │ 5202 │ 1      │ 'BreadcrumbList'         │
│ 8       │ '/limitations/' │ 200    │ 58    │ 137  │ 1  │ 2002 │ 0      │ 'BreadcrumbList'         │
│ 9       │ '/sources/'     │ 200    │ 56    │ 142  │ 1  │ 3201 │ 0      │ 'BreadcrumbList+Dataset' │
└─────────┴─────────────────┴────────┴───────┴──────┴────┴──────┴────────┴──────────────────────────┘
Internal links and assets checked: 43
Unknown address: 404

SEO check passed: 10 pages, sitemap, internal links, 404.
```

`title` and `desc` are lengths in characters; `text` is the number of characters of main content in the HTML file.

## Browser (`npm run qa:browser`)

```
axe violations: 0 (serious or critical: 0)
pages × widths checked: 33; with a layout issue: 0
console errors or warnings: 0; network problems: 0
checks: 60/60 passed
```

The 60 checks include the existing quiz, keyboard, menu and state checks, plus: old links `#/`, `#/quiz`, `#/sources`, `#/explorer?country=NLD&sector=C10T12&year=2022` land on the real page with their settings; a menu link changes the page without reloading and updates title and canonical; Back works; a setting changes the query but not the canonical; every page answers 200 with one `<h1>` and its text **with JavaScript turned off**; an unknown address answers 404 and stays on “Page not found”. No hydration error is logged on any page.

One run of this suite failed the “title and canonical updated” check because it read the title a few milliseconds before React's effect ran; the check now waits up to 2 s for it, and three consecutive runs passed 60/60.

## Lighthouse, every page (mobile and desktop)

Before (`6715d77`, hash addresses `…/#/quiz`):

```
Minimum over all pages: accessibility 100, best practices 100, SEO 100, performance 99
```

After (real addresses `…/quiz/`):

```
mobile  /            perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /quiz        perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /findings    perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /explorer    perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /overview    perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /time        perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /compare     perf 99 · a11y 100 · best practices 100 · SEO 100
mobile  /method      perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /limitations perf 100 · a11y 100 · best practices 100 · SEO 100
mobile  /sources     perf 100 · a11y 100 · best practices 100 · SEO 100
desktop (all 10 pages) perf 100 · a11y 100 · best practices 100 · SEO 100

Minimum over all pages: accessibility 100, best practices 100, SEO 100, performance 99
```

The scores did not move, and that is expected: Lighthouse's SEO category checks basic tags on the one address it opens. **Before**, the ten “pages” were in fact the same URL as far as search engines are concerned, and Lighthouse could not see it; **after**, the ten addresses really exist and each has its own content and tags. The measurable difference is in the `check:seo` table above, not in Lighthouse.

Performance varies a little between runs (one earlier run gave the Quiz 89 on mobile; two reruns gave 100 with CLS 0 and TBT 10–80 ms). Performance was not one of the targets; it is reported for completeness.

## After deployment (6 December 2026, evening)

Checked on the public address in a real browser:

- the 10 pages answer 200 with their own title, description, canonical, one `<h1>` and their text in the HTML; `sitemap.xml` lists the 10 addresses; JSON-LD parses on every page; an unknown address answers 404 with “Page not found”; no `robots.txt`;
- the old link `…/#/explorer?country=NLD&sector=C10T12&year=2022` lands on `…/explorer/?country=NLD…` with the Netherlands selected;
- the quiz plays through its 8 questions to the score screen.

Done in the owner's accounts:

- **Google Search Console**: URL-prefix property `https://axpood.github.io/how-french-is-it/` verified with the HTML file `public/google23546ad406564218.html` (keep it); `sitemap.xml` submitted; indexing requested for the home page, Quiz, Overview, Findings, Method and Sources.
- **Rich Results Test**: `/sources/` first showed a critical issue (the OECD dataset in `isBasedOn` had no description); fixed, then 3 valid items (Breadcrumb, 2 Datasets) with one optional warning (`creator`). The home page shows “no items detected”, which is expected: `WebSite` is not a rich-result type.
- **Bing Webmaster Tools**: site imported from Search Console; sitemap read with status Success, 10 URLs discovered.
- **GitHub**: repository Website field set to the site address.

## Not verified here

- Whether and when Google or Bing index the pages, and how they rank them.
- Lighthouse and axe on the live site (they were run on the same build locally).
