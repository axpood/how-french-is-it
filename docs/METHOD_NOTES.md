# Method notes

How `scripts/build-data.mjs` turns the raw OECD file into `src/data/dataset.json`. Everything described here is implemented in that script and tested in `tests/`.

## 1. Input

`data/raw/oecd_tiva2026_fdva_FRA_NLD_DEU.csv`: OECD TiVA 2026, indicator **FDVA (Origin of value added in final demand)**, in USD million at current prices. One observation is identified by:

- source area *s*: where the value added was produced;
- final-demand area *c*: the country where the goods and services are bought (FRA, NLD, DEU);
- final-demand activity *i*: the sector of the product bought (13 codes);
- year *t*: 10 published years.

Source activity is always `_T` (all industries of origin together).

Before reading the file, the script checks that its SHA-256 checksum matches the one recorded in `data/raw/SOURCES.md`.

## 2. Validation (the build stops with a clear message if any check fails)

| Check | Rule |
|---|---|
| File structure | Expected columns; `MEASURE = FDVA`, `UNIT_MEASURE = USD`, `UNIT_MULT = 6`, `FREQ = A`, source activity `_T`; no duplicates |
| Missing values | Every observation needed for each country × sector × year must exist and be a number |
| Years | Exactly 1995, 2000, 2005, 2010, 2015, 2020, 2021, 2022, 2023, 2024 |
| Areas | 83 individual economies, the 13 rest-of-world regions, and the 27 EU members must all be present |
| Domestic value | `D` (domestic) must equal the home country as a source (e.g. source FRA for demand FRA) |
| Partition | D + the 82 other economies + the 13 rest-of-world regions must equal World (`W`) within ±0.5 % of W |
| Ranges | Every share must be between 0 and 100 |
| Sum | The shares of each cell must add up to 100 within ±0.5 point |

## 3. Shares

For every country *c*, sector *i*, year *t* and origin *o*:

```
share(c, i, t, o) = 100 × FDVA(o, c, i, t) / FDVA(W, c, i, t)
```

Both values come from the same OECD table, in the same currency and the same year, so exchange rates have no effect. **No rounding is applied in the data.** Rounding (one decimal place) happens only in `src/lib/format.ts`, when values are displayed.

## 4. Grouping rule

Each cell of `shares[c][i][t]` has 8 keys, in this order:

1. **Home country** (`FRA`, `NLD` or `DEU`), from the OECD code `D` (domestic).
2. **The five largest partner economies**: the 5 individual economies (not aggregates, not regions, not the home country) with the largest FDVA for that cell. Ties are broken alphabetically (none occurs in the data). The five are chosen again **for each sector and each year**.
3. **`RoEU` – Rest of the EU**: `EU27_2020 − home country (if an EU member) − EU members among the top 5`. The OECD aggregate `EU27_2020` (EU composition since 1 February 2020) is used for **all years**, including years before some members joined.
4. **`RoW` – Rest of the world**: `World − home country − top 5 − Rest of the EU`. It covers the other non-EU economies and the 13 TiVA 2026 rest-of-world regions (`A2_X, A7_X, A9_X, F4_X, F6_X, S2_X, S3_X, S4_X, S7_X, S8_X, E_O, O_O, WXD`).

Warning: the OECD code `WXD` is labelled "Rest of the world", but in TiVA 2026 it is only **one small residual region**. It is not "World minus home country", and it must never be used as a foreign total.

Tests `tests/data-lib.test.ts` recompute the top 5, Rest of the EU and Rest of the world directly from the raw CSV for several cells. Because the published EU aggregate and the sum of its members differ by tiny rounding amounts (about 0.00001 point), the comparison uses a tolerance of 0.0005 point.

## 5. Extrapolated years ("projection years")

`projectionYears = [2023, 2024]`.

- The *Guide to OECD TiVA Indicators, 2026 edition* (Annex A, p. 43, "Important note concerning TiVA estimates for most recent years") says that estimates for the most recent years must be interpreted with caution. Official supply-use tables are published with a delay of two to five years, so the tables for recent years are extrapolated, using national accounts and balance of payments data.
- The guide does not list which years are extrapolated. We flag 2023 and 2024 because the previous edition of the OECD ICIO tables (2025) covered 1995–2022. This choice is a judgement, recorded in the README under "Not verified".
- The site labels these years "extrapolated estimate" in every selector, chart, table and sentence. The quiz uses 2022.

## 6. Country names and colours

- Names come from the OECD labels in the raw file, except: the three home countries (France, Netherlands, Germany), the two groups, and "China" (instead of "China (People's Republic of)") inside sentences.
- Colours (`src/lib/colours.ts`) are fixed for the three home countries and the two groups. The other countries get a colour and texture according to how often they appear in the dataset, so each country keeps the same style on every page. Each colour-and-texture pair is unique. Every fill has a contrast of at least 4.5:1 with white (this is tested).

## 7. Official benchmarks

`src/data/benchmarks.json` is also generated by the script, from `data/raw/insee_ia89_donnees.xlsx`:

- sheet `Figure 2`, column `France`: made in France, all industries (2015 and 2019);
- sheet `Figure 1`, column `Industrie`: made in France, manufacturing (2015 and 2019).

These values feed the cross-check test and the table on the Method page.

## 8. Reproducibility

`npm run check:data` rebuilds both JSON files in memory and fails if they differ by a single byte from the committed files. Two consecutive builds give the same SHA-256 checksums. Output keys are always written in the same order, and the script uses no clock or random number.
