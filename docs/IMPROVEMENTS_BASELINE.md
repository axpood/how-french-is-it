# Improvements – Phase 0 baseline

State of the site **before any change**, measured on 6 December 2026 on branch `improvements`, which starts from `main` at commit `821c042` (the version deployed at https://axpood.github.io/how-french-is-it/). No source file was changed in this phase; this document is the only addition.

All measurements below were run on the production build (`npm run build`), served locally with `vite preview`, in headless Google Chrome (Playwright 1.65.2, axe-core 4.14.1, Lighthouse 13.7.0). The audit scripts were kept outside the repository so they would not overwrite the existing reports in `docs/`.

## 1. Repository

| Item | State |
|---|---|
| Stack | React 19.3.1, Vite 8.4.1, TypeScript 5.9.3 (strict), Vitest 5.1.2, plain CSS, hand-made SVG charts |
| Routing | Hash routing (`#/quiz`, …), base path `/how-french-is-it/` |
| Pages | Home, Quiz, Explorer, Time, Compare, Method, Limitations, Sources, Not found |
| Data | `data/raw/` (OECD CSV, INSEE files) → `scripts/build-data.mjs` → `src/data/dataset.json` (130 kB) and `benchmarks.json` |
| Tests | 8 files in `tests/` (quiz logic, dataset, data library, build script, INSEE cross-check, texts and colours, quiz UI, pages UI) |
| Deployment | `.github/workflows/deploy.yml`: `npm ci` → `npm test` → `npm run build` → GitHub Pages, on every push to `main` |
| Docs | README (with “AI assistance” and “Not verified”), `docs/DATA_AUDIT.md`, `METHOD_NOTES.md`, `PUBLISH.md` |

## 2. Install, tests, build (real output, before any change)

`rm -rf node_modules dist && npm ci`

```
added 362 packages, and audited 363 packages in 4s
7 moderate severity vulnerabilities
```

`npm audit --omit=dev` → `found 0 vulnerabilities` (the 7 moderate advisories are in development-only dependencies of `exceljs`, which only reads the INSEE file at build time).

`npm test`

```
 Test Files  8 passed (8)
      Tests  104 passed (104)
   Duration  21.30s
```

(jsdom prints “Not implemented: HTMLCanvasElement's getContext()” three times; this comes from axe-core probing canvas support in the UI tests and does not fail any test.)

`npm run build`

```
Data check passed: dataset.json and benchmarks.json match the raw files.
> tsc --noEmit -p tsconfig.json
vite v8.4.1 building client environment for production...
✓ 47 modules transformed.
dist/robots.txt                   0.10 kB │ gzip:   0.11 kB
dist/sitemap.xml                  0.23 kB │ gzip:   0.20 kB
dist/index.html                   1.90 kB │ gzip:   0.83 kB
dist/assets/index-BSKG1oEQ.css   13.38 kB │ gzip:   3.84 kB
dist/assets/index-kSR7laq9.js   356.28 kB │ gzip: 120.71 kB
✓ built in 125ms
```

Nothing fails before any change.

## 3. Automated measurements

### axe-core (WCAG 2.0/2.1/2.2 A and AA + best practices), 8 pages × 320, 768, 1280 px

| Result | Value |
|---|---|
| Violations (any impact) | **0** on all 24 page × width combinations |
| “Incomplete” (axe could not decide) | `color-contrast` on Explorer (10 nodes), Time (14), Compare (13): text drawn inside SVG charts. Checked by hand: see A1 and A5. |
| Console errors or warnings | none |
| Requests to other sites | none |
| Horizontal page overflow | none at any width |
| `undefined` or `NaN` in page text | none |
| One `<h1>` per page, no skipped heading level | yes, on all pages |
| Charts without an accessible name | none (each SVG has a label and an equivalent table) |
| Visible focus indicator | present on every focusable element tested (outline ≥ 3 px or box-shadow) |

### Lighthouse 13.7.0 (local production preview)

| Preset | Page | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|---|
| mobile | Home | 100 | 100 | 100 | 100 | 0.8 s | 0.8 s | 10 ms | 0 |
| mobile | Quiz | 100 | 100 | 100 | 100 | 0.8 s | 0.8 s | 0 ms | 0 |
| mobile | Explorer | 100 | 100 | 100 | 100 | 0.8 s | 0.8 s | 10 ms | 0 |
| desktop | Home | 100 | 100 | 100 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |
| desktop | Quiz | 100 | 100 | 100 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |
| desktop | Explorer | 100 | 100 | 100 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |

Audits scored below 0.9 (informational, they do not lower the category score here): `unused-javascript`, `render-blocking-insight`, `network-dependency-tree-insight` on every page; `mainthread-work-breakdown` and `bootup-time` on mobile Quiz. A local server has no real network latency, so these scores are an upper bound.

### Bundle

- JavaScript: 356.28 kB (120.71 kB gzipped), a single chunk. `dataset.json` is bundled inside it: 130.2 kB raw, about 38 kB gzipped.
- CSS: 13.38 kB (3.84 kB gzipped). No web fonts, no images apart from `og-image.png` (40.9 kB, only used for link previews) and `favicon.svg`.

## 4. Defects found (pages opened at 320, 768 and 1280 px)

### A. Accessibility

| # | Where | Defect | Evidence |
|---|---|---|---|
| A1 | Explorer (stacked bar) | **Correction after reading the code: not a defect.** axe could not compute the contrast of the white labels on the textured “Rest of the EU” and “Rest of the world” segments. `StackedBar.tsx` draws a solid pill of the base colour under each label on a textured segment, so the label never sits on a dot or a stripe: contrast is 4.76:1 (`#64748B`) and 7.63:1 (`#57534E`). A first version of this table wrongly reported 1.58:1 and 2.12:1. | Code review of `src/components/StackedBar.tsx`; computed ratios. |
| A2 | Header, 320 and 768 px | The “Menu” button opens the menu but **Escape does not close it** (`aria-expanded` stays `true`). | Keyboard test: Enter → `true`; Escape → still `true`. |
| A3 | Footer, all pages | Footer links (Sources, Method, Limitations) are **43.2 px** high, just under the 44 px target. The source links on the Sources page are 43 px high too. | Measured bounding boxes. |
| A4 | Text in paragraphs | Inline links inside sentences (for example “Read how the figures are calculated”, “Exact URLs”, “Over time”, “Method”) are 20 px high. WCAG 2.5.8 exempts inline links, but the brief asks for 44 px touch targets. | Measured bounding boxes. |
| A5 | Several pages | Text below the 16 px minimum: the small capitals line above titles (`.eyebrow`, 14 px, Home and Quiz); chart labels: stacked bar values 14 px, axis labels 13 px, bar labels and values 15 px (Time, Compare, Explorer). | Computed `font-size`. |
| A6 | `#/does-not-exist` | The “Page not found” page keeps the generic home page title instead of a “Page not found” title. | `document.title` on that route. |
| A7 | Quiz | The slider starts at 50 % and “Reveal” is active straight away: a player can reveal without choosing, and 50 % is suggested as a starting point. | Initial state: value `50`, `aria-valuetext` “50%”, button enabled, no `aria-disabled`. (Planned for phase 1.) |
| A8 | Time, Compare, Method tables at 320 px | The tables are wider than the screen (370 to 443 px for 244 to 286 px available). They sit in a focusable scrolling box, which is acceptable, but the table caption scrolls with the table and is cut (“Motor vehicles: share of the value a…”), the last column is hidden (“Pul…”, “Ext…” in Time; the OECD column in the Method cross-check), and nothing shows that the box scrolls. | Screenshots at 320 px; measured widths. |

### B. Visual

| # | Where | Defect |
|---|---|---|
| B1 | Footer at 320 px | The “·” separators break badly: “· Limitations” ends up alone on its own line, and the gap between the two footer lines is uneven. |
| B2 | Time chart | Years are placed on a true time scale, so 2020, 2021, 2022, 2023 and 2024 are squeezed at the right. The value label of the selected year (“23.8%”) and its ring overlap the neighbouring points. At 320 px the chart is small. |
| B3 | Compare chart at 320 px | The bars use only about three quarters of the card width; the right part of the card stays empty. |
| B4 | Sources at 320 px | Long URLs are broken in the middle of words over 5 to 8 lines, which is hard to read. |
| B5 | Explorer at 768 px | The label “Country where it was bought” wraps onto two lines while “Sector” and “Year” take one, so the three labels are not aligned. |

### C. Content and labels

| # | Where | Defect |
|---|---|---|
| C1 | Navigation vs page titles | Menu labels and page titles differ: “Quiz” / “Guess first”, “Time” / “Over time”, “Compare” / “Compare countries”. |
| C2 | Wording across pages | Compare says “share added at home”, other pages say “share added in France” or “share added in the country”. |
| C3 | Home | The opening sentence has 22 words (the brief asks for 12 at most). The home button says “Explore the data” (the brief asks for “See the data”). There is no figure computed from the data on the home page, only “8 sectors · year 2022 · source …”. |
| C4 | Time | Only France can be shown, while Explorer and Compare offer all three countries. The page subtitle says so, so this is a limitation, not an error. |
| C5 | `404.html` | A direct address such as `/how-french-is-it/method` sends the visitor to the home page, not to `#/method`. This is the expected behaviour of the current fallback, noted for completeness. |
| C6 | Method and Limitations (protected texts) | Two existing sentences explain a cause: Method says the 1 to 3 point gap with INSEE “comes from the different tables and balancing methods”; Limitations says that when an imported input’s price jumps, the foreign share rises. Rule 1 forbids editing these pages and rule 3 is about new text, so they are **left unchanged**. They are listed here only so that you can decide whether they should stay. |

## 5. What this baseline does not cover

- No real screen reader (NVDA, VoiceOver) and no browser other than Chrome.
- No real phone: small widths were simulated in Chrome.
- Lighthouse and axe were run locally, not on the public address (the workspace cannot reach `github.io`).
- Hover and active states were only checked to exist in the CSS (8 `:hover`, 2 `:active`, 4 `:focus-visible`, 2 disabled rules, 1 `prefers-reduced-motion` block); they were not tested one by one at 320 px. That is planned for phase 5.

## 6. Points to watch in the next phases

- **Phase 1:** a native `<input type="range">` always has a value, so a slider “without a value” needs a custom ARIA slider (or an equivalent technique). The score formula and gap messages stay as they are.
- **Phase 2:** Explorer does not read parameters from the URL today; links from Overview will need the router to accept `#/explorer?country=…&sector=…&year=…`.
- **Phase 5:** fixing A5 means enlarging chart labels to 16 px, which will change chart layouts at 320 px.
