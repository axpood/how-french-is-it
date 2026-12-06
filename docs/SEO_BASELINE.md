# SEO – Phase 0 baseline

State of the site **before any SEO change**, measured on 6 December 2026 on branch `seo`, which starts from `main` at commit `6715d77` (the code deployed at https://axpood.github.io/how-french-is-it/). No source file was changed in this phase; this document is the only addition.

Tools: Node 22.23.5, Vite 8.4.1, Vitest 5.1.2, Lighthouse 13.7.0 in headless Google Chrome. The sandbox used for this audit cannot open `axpood.github.io` from the command line (the proxy refuses the connection), so:

- HTTP checks on the **live** site were made with a web fetch tool (it reports success or failure, not the exact status code);
- Lighthouse was run on the **same commit**, built with `npm run build` and served locally with `vite preview`.

## 1. What exists

| Item | Current state | File |
|---|---|---|
| Base path | `/how-french-is-it/` (`base` in Vite config) | `vite.config.ts` |
| Routing | **Hash routing**: `#/`, `#/quiz`, `#/findings`, `#/explorer`, `#/overview`, `#/time`, `#/compare`, `#/method`, `#/limitations`, `#/sources`; anything else shows `NotFoundPage` | `src/components/router.ts`, `src/App.tsx` |
| State in the address | Explorer, Over time and Compare keep their settings in the hash query (`#/explorer?country=FRA&sector=…&year=2022`) with `history.replaceState`. Overview, Findings and Quiz link to the Explorer with these parameters. | `router.ts` (`hashParams`, `replaceHashQuery`, `explorerHref`) |
| Internal links | Real `<a href>` links, but every target is a fragment (`href="#/quiz"`) | `Layout.tsx`, pages |
| `index.html` | Single HTML file for the whole site. `lang="en-GB"`, one title, one description, absolute canonical (`%SITE_URL%` replaced at build), Open Graph and Twitter card with absolute URLs, `theme-color`, SVG favicon | `index.html` |
| HTML body served | `<div id="root"></div>` plus a `<noscript>` sentence. **No page content without JavaScript.** Confirmed on the live home page: the only visible text is the noscript sentence. | `index.html` |
| Per-page title and description | Set **in JavaScript only**, after the page loads (`document.title`, `meta[name=description]` in a `useEffect`). Descriptions contain no figures. | `Layout.tsx`, `router.ts` |
| Headings | One `<h1 id="page-title">` per page (`PageHeader` component, Home and Quiz have their own) | `ui.tsx`, pages |
| Open Graph image | `og-image.png`, 1200 × 630 px | `public/og-image.png` |
| `sitemap.xml` | Generated at build by a Vite plugin, **one URL only** (the home page), `lastmod` = build date. Live file confirmed: one entry, `lastmod` 2026-12-06. | `vite.config.ts` (`seoFiles`) |
| `robots.txt` | Generated at build into `/how-french-is-it/robots.txt`. **Has no effect**: crawlers only read `robots.txt` at the root of the host (`https://axpood.github.io/robots.txt`), which this project does not control. | `vite.config.ts` |
| `404.html` | `noindex`, then a script that **redirects every unknown address to the home page** (`base + '#/'`). GitHub Pages still answers with status 404. | `public/404.html` |
| Structured data (JSON-LD) | None | – |
| Cookies, trackers, external scripts | None | – |
| Deployment | GitHub Actions on push to `main`: `npm ci`, `npm test`, `npm run build` (data check + type check + Vite), upload `dist/` to Pages. `SITE_URL` is set from the repository owner and name. | `.github/workflows/deploy.yml` |
| QA scripts | `qa-browser.mjs` and `qa-lighthouse.mjs` open pages by hash (`BASE#/quiz`) | `scripts/` |

## 2. The core problem: fragment routes are not separate pages

Everything after `#` is never sent to the server and is ignored by Google when it decides what a URL is. For a search engine:

- `https://axpood.github.io/how-french-is-it/#/quiz`, `…/#/method`, `…/#/sources` are **all the same URL** as the home page;
- so the site has **one indexable URL**, and the Quiz, Overview, Method, Limitations, Sources… pages cannot appear separately in results, whatever their titles or descriptions;
- the per-page titles and descriptions only exist after JavaScript runs, on an address Google treats as the home page.

The real addresses do not exist either: the live `https://axpood.github.io/how-french-is-it/quiz/` fails with a client error (GitHub Pages serves `404.html`, which then redirects to the home page by script, with a 404 status that Google does not index).

## 3. What is missing

| Missing | Why it matters | Phase |
|---|---|---|
| One real URL per page (`/how-french-is-it/quiz/`, …) answering **200** | Only real paths can be indexed separately | 1 |
| HTML with the main content already in it (pre-rendered at build) | Google reads the content without depending on JavaScript rendering | 1 |
| A 404 page that does not redirect | The current redirect hides broken links and sends visitors to the home page silently | 1 |
| Redirect of old `#/…` links to the new paths | Links already shared (CV, README, messages) keep working | 1 |
| Canonical per page; selection parameters (country, sector, year) not indexable separately | Avoids duplicate pages for each setting | 1–2 |
| Unique title and description **in the HTML** of each page | Today they exist only in JavaScript and only one pair is in the HTML | 2 |
| JSON-LD (`WebSite`, `Dataset`, `BreadcrumbList`) | Describes the site and the dataset to search engines | 2 |
| Sitemap listing all 10 pages | Today it lists only the home page | 3 |
| Removal of the useless `robots.txt`, with an explanation | Avoids relying on a file crawlers never read | 3 |

## 4. Measurements before any change

### Tests and build (commit `6715d77`)

```
 Test Files  12 passed (12)
      Tests  177 passed (177)
```

```
dist/robots.txt                   0.08 kB │ gzip:   0.10 kB
dist/sitemap.xml                  0.21 kB │ gzip:   0.18 kB
dist/index.html                   2.44 kB │ gzip:   0.86 kB
dist/assets/index-DOAjB6SO.css   20.04 kB │ gzip:   5.19 kB
dist/assets/index-D2RjwGtV.js   385.99 kB │ gzip: 129.27 kB
✓ built in 241ms
```

Files in `dist/`: `404.html`, `assets/…js`, `assets/…css`, `favicon.svg`, `index.html`, `og-image.png`, `robots.txt`, `sitemap.xml`. There is **no** `dist/quiz/index.html` or any other per-page file.

### Lighthouse, home page (local preview of the production build)

```
mobile:  performance 99 · accessibility 100 · best-practices 100 · seo 100
desktop: performance 100 · accessibility 100 · best-practices 100 · seo 100
```

**Read this with care.** The Lighthouse SEO score only checks basic tags on the one address it opens (title, description, `lang`, status code, link text, crawlable links…). It does not notice that the other nine pages share that address. A score of 100 here does not mean the site is indexable page by page.

### Local preview differs from GitHub Pages

`vite preview` answers **200** for any path (it falls back to `index.html`):

```
/              200
/quiz/         200
/sitemap.xml   200
/robots.txt    200
/nope/         200
```

GitHub Pages answers 404 for `/quiz/` and `/nope/` today. From Phase 1, checks of status codes will be made on the built files and with a static server that returns 404 for missing files, as GitHub Pages does, not with `vite preview` alone.

## 5. Notes for Phase 1 (pre-rendering)

- Pages read the address only inside state initialisers, guarded by `typeof window`; charts measure their width in `useEffect` (fallback 640 px); CSV download touches `document` only on click. These are compatible with server rendering, but charts will be rendered at the fallback width and then resized after hydration – to check for hydration warnings.
- The data come from `src/data/dataset.json`, imported at build time, so pre-rendered pages will show exactly the figures the app shows.
- The QA scripts (`qa-browser.mjs`, `qa-lighthouse.mjs`) and a few tests use hash addresses and will need updating with the routing.
