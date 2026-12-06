# How French Is It?

An interactive website that shows **what share of the value of goods and services bought in France is actually produced in France**, and in which countries the rest is produced. You guess first, then the site shows the official OECD figure.

A “made in France” label does not tell you where the value of a product is created. This site uses a statistical indicator, the **origin of value added in final demand** (OECD TiVA database, 2026 edition). It never presents that statistic as the legal label.

**Live site:** https://axpood.github.io/how-french-is-it/

- 8-question quiz (“Guess first”), with a score out of 100
- Explorer: origin of value added by country, sector and year (stacked bar + table)
- Over time: French share from 1995 to 2024 for one sector
- Compare: France, the Netherlands and Germany
- Method, Limitations and Sources pages

No cookies, no trackers, no fonts or scripts from a CDN, no network call at run time: everything is static.

## Screenshots

These are real screenshots of the production build, taken automatically in headless Chrome by `npm run qa:browser`.

| Home (1280 px) | Quiz answer (1280 px) |
|---|---|
| ![Home page](docs/screenshots/home-1280.png) | ![Quiz after Reveal](docs/screenshots/quiz-revealed-1280.png) |

| Explorer (1280 px) | Over time (768 px) | Quiz on a phone (320 px) |
|---|---|---|
| ![Explorer](docs/screenshots/explorer-1280.png) | ![Over time](docs/screenshots/time-768.png) | ![Quiz at 320 px](docs/screenshots/quiz-revealed-320.png) |

Every page is also saved at 320, 768 and 1280 px in `docs/screenshots/`.

## Run it locally

Requirements: Node.js 20 or later (22 recommended; see `.nvmrc`).

```bash
npm install
npm run dev        # development server: http://localhost:5173/how-french-is-it/
npm test           # 104 unit, component and accessibility tests (Vitest)
npm run build      # checks the data, type-checks, builds dist/
npm run preview    # serves the build: http://localhost:4173/how-french-is-it/
```

Optional quality checks (headless Chrome needed; set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`):

```bash
npm run build
npm run qa:browser      # axe-core on every page at 320/768/1280 px, keyboard-only quiz, overflow, screenshots
npm run qa:lighthouse   # Lighthouse, mobile and desktop presets, every page
```

## Rebuild the data

The raw files in `data/raw/` are kept exactly as downloaded. `data/raw/SOURCES.md` gives, for each file, the exact URL, the download date, the filters and a SHA-256 checksum.

```bash
npm run build:data   # data/raw/ -> src/data/dataset.json and src/data/benchmarks.json
npm run check:data   # fails if the committed JSON files differ from a fresh rebuild
```

`scripts/build-data.mjs`:

- refuses to run if a raw file has changed (checksum);
- stops with a clear message if a value is missing, if a share is outside 0–100, or if the origins of a cell do not add up to 100 (±0.5 point);
- is deterministic: two runs give byte-identical output;
- never rounds: rounding to one decimal happens only when values are displayed.

To update to a new OECD edition: download the new file with the same filters, record its URL, date and checksum in `SOURCES.md`, update `CONFIG` in the script if the codes changed, and run `npm run build:data`. The tests will tell you what moved.

Method details: [`docs/METHOD_NOTES.md`](docs/METHOD_NOTES.md). Data audit: [`docs/DATA_AUDIT.md`](docs/DATA_AUDIT.md). Publishing guide: [`docs/PUBLISH.md`](docs/PUBLISH.md).

## Project structure

```
data/raw/                 raw files, unchanged, and SOURCES.md
scripts/build-data.mjs    raw files -> src/data/*.json (validation included)
scripts/qa-*.mjs          browser and Lighthouse checks
src/data/dataset.json     the dataset used by the site (fixed schema)
src/lib/                  pure logic: data access, quiz score, sentences, colours, formatting
src/components/           layout, charts (hand-made SVG), tables, form fields
src/pages/                the 8 pages
src/styles/               CSS
tests/                    Vitest + Testing Library + axe-core
docs/                     audit, method notes, publishing guide, QA reports, screenshots
```

Stack: React 19, Vite 8, TypeScript (strict), plain CSS, hand-made SVG charts. No chart library.

## Sources

- **OECD (2026), Trade in Value Added (TiVA) 2026 edition: Origin of value added in final demand** (dataflow `OECD.STI.PIE:DSD_TIVA_FDVA@DF_FDVA`, version 1.2). https://data-explorer.oecd.org/vis?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TIVA_FDVA%40DF_FDVA&df[ag]=OECD.STI.PIE&df[vs]=1.2 — licensed under CC BY 4.0 (OECD content published since 1 July 2024).
- **OECD, Guide to OECD Trade in Value Added (TiVA) Indicators, 2026 edition.** https://webfs-sti.oecd.org/files/STI-PIE/TIVA/2026/TiVA_2026_Indicators_Guide.pdf
- **INSEE, Insee Analyses n° 89 (30 October 2023), “Produire en France plutôt qu’à l’étranger, quelles conséquences ?”** https://www.insee.fr/fr/statistiques/7702892 — used for the cross-check.
- **Direction générale des Entreprises, “Le made in France pour les consommateurs”** (9 Feb 2024). https://www.entreprises.gouv.fr/fr/industrie/politique-industrielle/made-france-pour-consommateurs — legal rule of origin.

All pages accessed on 5 December 2026. The full list is on the site's Sources page and in `data/raw/SOURCES.md`.

## Limitations

- Figures describe **sectors**, never a product, a brand or a company.
- **2023 and 2024 are extrapolated estimates** and are labelled as such.
- The OECD publishes this breakdown for **10 years only** (1995, 2000, 2005, 2010, 2015, 2020–2024). Nothing is interpolated.
- Groupings: the five largest partners are chosen for each sector and year; “Rest of the EU” uses the 27 members of 2020 for every year.
- Shares are in **current prices**: price shocks (energy in 2022, for example) move them.
- TiVA is a **model** (input-output tables), not a count of products.
- The data says nothing about the legal label, company ownership, quality, jobs or environmental impact.

## Quality checks — results of the last run (5 December 2026)

| Check | Result |
|---|---|
| `npm test` (Vitest) | 8 files, **104 tests passed**, 0 failed |
| `npm run build` | data check passed, type-check passed, Vite build with **no warning** |
| axe-core in the browser (8 pages × 3 widths + quiz states) | **0 violations** (WCAG 2.0/2.1/2.2 A and AA, best practices) |
| Keyboard-only quiz, skip link, focus management | 15/15 checks passed |
| Horizontal overflow at 320, 768, 1280 px | none |
| Console errors, external requests | none |
| Lighthouse 13.7 (local preview, mobile and desktop, 8 pages) | accessibility **100**, best practices **100**, SEO **100**, performance 100 (every page) |

The raw outputs are in `docs/qa-browser-report.json` and `docs/lighthouse-report.json`. Lighthouse was run against a local server, so the performance score does not include real network latency.

## AI assistance

This project was built with the help of an AI assistant; I reviewed the data pipeline and can explain the method.

## Not verified

The following points are honest assumptions or checks that could not be completed:

1. **Which years are extrapolated.** The OECD guide (Annex A, p. 43) warns that the most recent years are built from extrapolated tables, but it does not list the years. 2023 and 2024 are flagged because the previous OECD input-output edition stopped in 2022.
2. **Composition of final demand and valuation.** That final demand includes changes in inventories and is valued at basic prices (so retail margins sit in the trade sector) comes from the OECD ICIO 2025 methodology annex, read through an automatic summary rather than page by page.
3. **Licence statement on the dataset itself.** The CC BY 4.0 licence is taken from the OECD's general open-access policy; no licence line was found on the FDVA dataflow page.
4. **INSEE “industrie” = manufacturing.** INSEE lists energy separately, so “industrie” is treated as manufacturing (OECD code `C`); the exact correspondence of industry lists was not checked.
5. **The TiVA 2026 guide PDF is not stored** in `data/raw/`: it could be read in a browser, but not saved with the tools used. The pages used are cited.
6. **The DGCCRF page** on “Fabriqué en France” could not be opened in full; only a search excerpt was read. The legal 45% example on the site relies on the Direction générale des Entreprises page, which was read.
7. **Real deployment.** The site is published on GitHub Pages (6 December 2026) and the GitHub Actions run passed tests, build and deploy. On the live site, all 8 pages and the not-found page were opened in Chrome: correct titles, no horizontal overflow at desktop width, no request to another site, and sitemap.xml, robots.txt, canonical and Open Graph URLs point to the live address. axe and Lighthouse were run on a local server only, not on the live URL. Indexing by Google is never guaranteed.
8. **Screen readers.** Accessibility was tested automatically (axe-core, Lighthouse) and with keyboard-only scripts, not with a real screen reader (NVDA, VoiceOver).
9. **Browsers.** The site was tested in Chrome only (headless). Firefox and Safari were not tested.
10. **Dev-tool advisories.** `npm audit` reports moderate advisories in dependencies of `exceljs`, a development-only tool used to read the INSEE file at build time. It is not shipped to visitors.

## Licence

Code: MIT (see `LICENSE`). Data: © OECD (CC BY 4.0) and © INSEE (Licence Ouverte 2.0); see `LICENSE` and `data/raw/SOURCES.md`.
