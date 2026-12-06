# How French Is It?

How French Is It? is an interactive website that shows what share of the value of goods and services bought in France, the Netherlands and Germany was added in that same country, and where the rest was added. It is built only on the OECD Trade in Value Added database (TiVA 2026, indicator “origin of value added in final demand”), cross-checked with an INSEE publication. You guess first in a quiz, then explore every sector and year with charts, tables and CSV downloads.

**Live site:** https://axpood.github.io/how-french-is-it/

A “made in France” label does not tell you where the value of a product is created. This site measures a statistic for whole sectors and never presents it as the legal label (see the Method page and [`docs/EXPLAIN.md`](docs/EXPLAIN.md)).

## What is on the site

- **Quiz**: 8 sectors, France, 2022. The slider starts empty; you get a score out of 100, your best and worst estimates, a summary and a recap table. “Copy my result” copies plain text; nothing is sent or stored.
- **Findings**: three facts computed from the data with fixed rules (biggest fall since 1995, highest share, largest gap with Germany).
- **Explorer**: for one country, sector and year, where the value was added (stacked bar and table).
- **Overview**: all sectors ranked, with the three totals kept apart; each bar opens the Explorer.
- **Over time**: up to three sectors from 1995 to 2024; extrapolated years shaded and dashed.
- **Compare**: France, the Netherlands and Germany for one sector and year, and over all years.
- **Method**, **Limitations**, **Sources**.

Every chart has an equivalent table. Explorer, Overview, Over time and Compare offer “Download the data (CSV)” with the exact, unrounded values. No cookies, no trackers, no fonts or scripts from a CDN, no network call at run time.

## Screenshots

Real screenshots of the production build, taken in headless Chrome by `npm run qa:browser`.

| Home (1280 px) | Findings (1280 px) |
|---|---|
| ![Home page at 1280 px](docs/screenshots/home-1280.png) | ![Findings page at 1280 px](docs/screenshots/findings-1280.png) |

| Quiz answer (1280 px) | Overview (1280 px) |
|---|---|
| ![Quiz after Reveal at 1280 px](docs/screenshots/quiz-revealed-1280.png) | ![Overview page at 1280 px](docs/screenshots/overview-1280.png) |

| Home (375 px) | Quiz (375 px) | Overview (375 px) | Findings (375 px) |
|---|---|---|---|
| ![Home at 375 px](docs/screenshots/home-375.png) | ![Quiz at 375 px](docs/screenshots/quiz-375.png) | ![Overview at 375 px](docs/screenshots/overview-375.png) | ![Findings at 375 px](docs/screenshots/findings-375.png) |

Every page is also saved at 320, 768 and 1280 px in `docs/screenshots/`.

## Run it locally

Requirements: Node.js 20 or later (22 recommended; see `.nvmrc`).

```bash
npm ci
npm run dev        # development server: http://localhost:5173/how-french-is-it/
npm test           # unit, component and accessibility tests (Vitest)
npm run build      # checks the data, type-checks, builds dist/
npm run preview    # serves the build: http://localhost:4173/how-french-is-it/
```

Browser checks (headless Chrome; set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`):

```bash
npm run build
npm run qa:browser      # axe-core on every page at 320/768/1280 px, keyboard flows, states, layout checks, screenshots
npm run qa:lighthouse   # Lighthouse, mobile and desktop presets, every page
```

## Rebuild the data

The raw files in `data/raw/` are kept exactly as downloaded. `data/raw/SOURCES.md` gives, for each file, the exact URL, the download date, the filters and a SHA-256 checksum.

```bash
npm run build:data   # data/raw/ -> src/data/dataset.json and src/data/benchmarks.json
npm run check:data   # fails if the committed JSON files differ from a fresh rebuild
```

`scripts/build-data.mjs` refuses to run if a raw file has changed (checksum), stops with a clear message if a value is missing, a share is outside 0–100 or the origins of a cell do not add up to 100 (±0.5 point), gives byte-identical output on every run, and never rounds (rounding to one decimal happens only on screen).

Details: [`docs/METHOD_NOTES.md`](docs/METHOD_NOTES.md) (including the fixed rules of the Findings page), [`docs/DATA_AUDIT.md`](docs/DATA_AUDIT.md), [`docs/PUBLISH.md`](docs/PUBLISH.md), [`docs/EXPLAIN.md`](docs/EXPLAIN.md) (study sheet in English and French).

## Tests

`npm test` runs Vitest with Testing Library and axe-core: quiz scoring (including a no-regression check on three answer sets recorded before the redesign), the empty quiz slider and keyboard-only play, “Copy my result”, the Overview ranking and its links, the Findings rules on a synthetic dataset, charts against their tables, CSV files against the tables shown, the data pipeline and the INSEE cross-check.

## Project structure

```
data/raw/                 raw files, unchanged, and SOURCES.md
scripts/build-data.mjs    raw files -> src/data/*.json (validation included)
scripts/qa-*.mjs          browser and Lighthouse checks
src/data/dataset.json     the dataset used by the site (fixed schema)
src/lib/                  pure logic: data access, quiz, findings, ranking, CSV, sentences, colours, formatting
src/components/           layout, charts (hand-made SVG), tables, form fields, quiz slider
src/pages/                the 10 pages and the not-found page
tests/                    Vitest + Testing Library + axe-core
docs/                     method notes, audit, baseline, explainer, publishing guide, QA reports, screenshots
```

Stack: React 19, Vite 8, TypeScript (strict), plain CSS, hand-made SVG charts.

## Sources

- **OECD (2026), Trade in Value Added (TiVA) 2026 edition: Origin of value added in final demand** (dataflow `OECD.STI.PIE:DSD_TIVA_FDVA@DF_FDVA`, version 1.2). https://data-explorer.oecd.org/vis?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TIVA_FDVA%40DF_FDVA&df[ag]=OECD.STI.PIE&df[vs]=1.2 — CC BY 4.0.
- **OECD, Guide to OECD Trade in Value Added (TiVA) Indicators, 2026 edition.** https://webfs-sti.oecd.org/files/STI-PIE/TIVA/2026/TiVA_2026_Indicators_Guide.pdf
- **INSEE, Insee Analyses n° 89 (2023), “Produire en France plutôt qu’à l’étranger, quelles conséquences ?”** https://www.insee.fr/fr/statistiques/7702892 — used for the cross-check.
- **Direction générale des Entreprises, “Le made in France pour les consommateurs”.** https://www.entreprises.gouv.fr/fr/industrie/politique-industrielle/made-france-pour-consommateurs — legal rule of origin.

Pages accessed on 5 December 2026 (the DGCCRF page on 6 December 2026). The full list is on the site’s Sources page and in `data/raw/SOURCES.md`.

## Limitations

- Figures describe **sectors**, never a product, a brand or a company.
- **2023 and 2024 are extrapolated estimates** and are labelled as such everywhere; the quiz and the Findings use 2022 at the latest.
- The OECD publishes this breakdown for **10 years only** (1995, 2000, 2005, 2010, 2015, 2020–2024). Nothing is interpolated.
- The five largest partners are chosen for each sector and year; “Rest of the EU” uses the 27 members of 2020 for every year.
- Shares are in **current prices**, so price changes move them.
- TiVA is a **model** (input-output tables), not a count of products.
- The site describes; it does not explain causes or recommend anything.
- Each page has its own address (`…/how-french-is-it/quiz/`) and is pre-rendered at build time, so its text is in the HTML; settings chosen on Explorer, Over time and Compare go into the query (`?country=…`) and do not create separate pages. See [`docs/SEO_GUIDE.md`](docs/SEO_GUIDE.md).

## Quality checks

Results of the last run are in [`docs/IMPROVEMENTS_RESULTS.md`](docs/IMPROVEMENTS_RESULTS.md), with the raw outputs in `docs/qa-browser-report.json` and `docs/lighthouse-report.json`. The state before the redesign is in [`docs/IMPROVEMENTS_BASELINE.md`](docs/IMPROVEMENTS_BASELINE.md). Lighthouse runs on a local production preview, so its performance score does not include real network latency. SEO checks (real addresses, pre-rendering, tags, sitemap) are in [`docs/SEO_RESULTS.md`](docs/SEO_RESULTS.md); run them with `npm run build && npm run check:seo`.

## AI assistance

This project was built with the help of an AI assistant; I reviewed the data pipeline and can explain the method.

## Not verified

Honest assumptions, and checks that could not be completed:

1. **Which years are extrapolated.** The OECD guide (Annex A, p. 43) warns that the most recent years are built from extrapolated tables but does not list them. 2023 and 2024 are flagged because the previous OECD input-output edition stopped in 2022.
2. **Composition of final demand and valuation.** That final demand includes changes in inventories and is valued at basic prices comes from the OECD ICIO methodology annex, read through an automatic summary rather than page by page.
3. **Licence statement on the dataset itself.** CC BY 4.0 is taken from the OECD’s general open-access policy; no licence line was found on the FDVA dataflow page.
4. **INSEE “industrie” = manufacturing.** INSEE lists energy separately, so “industrie” is treated as manufacturing (OECD code `C`); the exact correspondence of industry lists was not checked.
5. **The TiVA 2026 guide PDF is not stored** in `data/raw/`: it could be read in a browser but not saved. The pages used are cited.
6. **Screen readers.** The quiz slider is a custom ARIA slider (a native range always has a value). It was tested with axe-core, Lighthouse and keyboard scripts, not with a real screen reader (NVDA, VoiceOver, TalkBack), so how each reader announces “No value chosen yet” was not heard.
7. **Browsers and devices.** Tested in headless Chrome only, with small screens simulated. Firefox, Safari and real phones were not tested; touch was tested with simulated pointer events.
8. **Clipboard.** “Copy my result” was tested with a simulated clipboard and with the fallback field, not on a real phone.
9. **Live site.** axe and Lighthouse run on a local production preview; the public address is checked by opening the pages, not with these tools.
10. **Search engines.** Every page answers 200 with its content, title, description and canonical in the HTML, and is listed in `sitemap.xml`. Whether and when Google indexes them, and how it ranks them, cannot be checked from here and is never guaranteed.
11. **Two sentences on protected pages.** The Method page says the 1 to 3 point gap with INSEE comes from the different tables and balancing methods; the Limitations page says a price jump of imported inputs raises the foreign share. These texts were left unchanged on purpose; they are explanations, not figures from a source.
12. **Dev-tool advisories.** `npm audit` reports moderate advisories in dependencies of `exceljs`, a development-only tool used to read the INSEE file at build time. It is not shipped to visitors (`npm audit --omit=dev`: 0 vulnerabilities).

## Licence

Code: MIT (see `LICENSE`). Data: © OECD (CC BY 4.0) and © INSEE (Licence Ouverte 2.0); see `LICENSE` and `data/raw/SOURCES.md`.
