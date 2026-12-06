# Improvements – results (phases 1 to 7)

Measured on 6 December 2026 on branch `improvements`, after a clean install (`rm -rf node_modules dist && npm ci`). The state before the changes is in [`IMPROVEMENTS_BASELINE.md`](IMPROVEMENTS_BASELINE.md). All outputs below are copied from real runs.

## Protected files (rule 1)

`git diff --stat 821c042 -- data/raw scripts/build-data.mjs src/data/dataset.json src/data/benchmarks.json` prints nothing: the raw data, the data script and the dataset are unchanged. The quiz formula (`questionPoints`, `finalScore`, `gapFeedback` in `src/lib/quiz.ts`) is unchanged. The Method and Limitations pages keep their texts; the only change on Method is the table wrapper (`<TableWrap>`), which adds the scroll hint.

## Install, tests, build

```
added 362 packages, and audited 363 packages in 4s
7 moderate severity vulnerabilities          (dev-only dependencies of exceljs)
npm audit --omit=dev -> found 0 vulnerabilities

 Test Files  11 passed (11)
      Tests  164 passed (164)

Data check passed: dataset.json and benchmarks.json match the raw files.
> tsc --noEmit -p tsconfig.json
vite v8.4.1 building client environment for production...
✓ 56 modules transformed.
dist/index.html                   2.44 kB │ gzip:   0.86 kB
dist/assets/index-CP3sw5Ce.css   19.98 kB │ gzip:   5.18 kB
dist/assets/index-B-Q7Ck8V.js   385.70 kB │ gzip: 129.19 kB
✓ built in 135ms
```

Production preview: `vite preview` answered `200` on `/how-french-is-it/`; `sitemap.xml` and the canonical link point to `https://axpood.github.io/how-french-is-it/`.

## Browser checks (`npm run qa:browser`, headless Chrome)

```
axe violations: 0 (serious or critical: 0)
pages × widths checked: 33; with a layout issue: 0
console errors or warnings: 0; network problems: 0
checks: 40/40 passed
```

33 = 11 pages (10 pages and the not-found page) × 320, 768 and 1280 px, plus the quiz answer and score screens at each width. “Layout issue” covers horizontal overflow, text under 16 px, touch targets under 44 px, focus rings under 3 px, cut table captions, tables that scroll without a hint, `undefined` or `NaN`, and heading order. The 40 checks include the keyboard-only quiz, Play again, the pointer on the quiz bar, the mobile menu and Escape, the skip link, the Overview → Explorer link, hover/active/focus/disabled states at 320 px, the speed of transitions and reduced motion. Full output: `qa-browser-report.json`.

## Lighthouse 13.7 (`npm run qa:lighthouse`, local production preview)

| | Before (Home, Quiz, Explorer) | After (all 10 pages) |
|---|---|---|
| Performance | 100 | 100 (minimum) |
| Accessibility | 100 | 100 (minimum) |
| Best practices | 100 | 100 (minimum) |
| SEO | 100 | 100 (minimum) |

Mobile and desktop presets. A local server has no real network latency, so performance is an upper bound. Full output: `lighthouse-report.json`.

## Bundle

| | Before | After |
|---|---|---|
| JavaScript (one file) | 356.28 kB, 120.71 kB gzipped | 385.70 kB, 129.19 kB gzipped |
| CSS | 13.38 kB, 3.84 kB gzipped | 19.98 kB, 5.18 kB gzipped |

Split measured with a temporary build (not kept): React 218.25 kB (68.13 kB gzipped) and the dataset 83.11 kB (35.35 kB gzipped) are the same before and after; the site’s own code grew from 53.08 kB (15.92 kB gzipped) to 80.87 kB (23.59 kB gzipped) for two new pages, the CSV export, the new quiz screens and the multi-line chart. Charts are SVG; the only image is `og-image.png`, used for link previews. The code is not split into several files on purpose: loading a second file later would be a network request at run time.

## Links

Internal: every `#/…` link of every page was collected and points to an existing route. External (checked on 6 December 2026): the 8 links of the Sources page, the CC BY 4.0 deed and the GitHub repository all open. The DGCCRF address now redirects to a new address, which the Sources page uses; its content was read and matches the note on the page.

## Text review

Every text shown on the 11 pages and in the quiz, Over time (3 sectors, 2024), Compare (chart over time open) and Overview (Germany, 2024) states was extracted and read. No `undefined`, `NaN` or cut text; British spelling (“colour”, “licence”); every figure comes from `dataset.json` or `benchmarks.json` through code. Two fixes came out of this review: the totals on Overview no longer show a rank number, and the Over time description no longer says “at home”.
