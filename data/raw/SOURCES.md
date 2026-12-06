# Raw data sources

The files in this folder are kept **exactly as downloaded**. They are never edited by hand. `scripts/build-data.mjs` checks each file's SHA-256 checksum against the table below and stops if a file has changed.

All files were downloaded on **5 December 2026** (Europe/Paris), through a web browser.

| File | SHA-256 |
|---|---|
| `oecd_tiva2026_fdva_FRA_NLD_DEU.csv` | `3b18c61d3c4b7b1e81d0d206290ddad71472c15a8683005e931d8aa591a94e91` |
| `insee_ia89_donnees.xlsx` | `b5fccf12453433e965854a54fa698e81854b732b4fa558874be02ea114cba3e8` |
| `insee_ia89.pdf` | `bfa20aeda8f4a7bf96995771c334643c5ecade4b4656c542bae16a50a22021d9` |
| `TiVA_2026_structure_coverage.xlsx` | `510a70d588151e9fb39960460f5d48600e7194de184386236a137e10f7bbaf38` |

---

## 1. `oecd_tiva2026_fdva_FRA_NLD_DEU.csv`

- **Publisher:** OECD, Directorate for Science, Technology and Innovation.
- **Dataset:** Trade in Value Added (TiVA) 2026 edition: Origin of value added in final demand. Dataflow `OECD.STI.PIE:DSD_TIVA_FDVA@DF_FDVA(1.2)`.
- **Downloaded:** 5 December 2026, 21:43 UTC (HTTP `Date` header of the response).
- **Exact URL** (OECD SDMX REST API; HTTP header `Accept-Language: en` so that the label columns are in English):

  ```
  https://sdmx.oecd.org/sti-public/rest/data/OECD.STI.PIE,DSD_TIVA_FDVA@DF_FDVA,1.2/FDVA.._T.FRA+NLD+DEU.C26+C13T15+C29+C21+D+C10T12+I+F+C19+Q+C+GTT+_T.USD.A?dimensionAtObservation=AllDimensions&format=csvfilewithlabels
  ```

- **Filters applied (in the URL):**
  - `MEASURE` = `FDVA` (Origin of value added in final demand)
  - `VALUE_ADDED_SOURCE_AREA` = all (empty key position)
  - `VALUE_ADDED_SOURCE_ACTIVITY` = `_T` (all source activities)
  - `FINAL_DEMAND_AREA` = `FRA`, `NLD`, `DEU`
  - `FINAL_DEMAND_ACTIVITY` = `C26`, `C13T15`, `C29`, `C21`, `D`, `C10T12`, `I`, `F`, `C19`, `Q`, `C`, `GTT`, `_T`
  - `UNIT_MEASURE` = `USD`, `FREQ` = `A` (annual)
  - Years: all published (1995, 2000, 2005, 2010, 2015, 2020, 2021, 2022, 2023, 2024)
- **Content:** 48,360 observations (13 sectors × 3 demand countries × 124 source areas × 10 years). Values in US dollars, millions, current prices (`UNIT_MULT` = 6).
- **Licence:** OECD content published since 1 July 2024 is generally available under Creative Commons Attribution 4.0 (CC BY 4.0). Source: https://www.oecd.org/en/about/oecd-open-by-default-policy.html
- **Human-readable page:** https://data-explorer.oecd.org/vis?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TIVA_FDVA%40DF_FDVA&df[ag]=OECD.STI.PIE&df[vs]=1.2

## 2. `insee_ia89_donnees.xlsx` and `insee_ia89.pdf`

- **Publisher:** INSEE (French national statistics institute).
- **Publication:** Bourgeois A. (Insee), Montornes J. (Banque de France), « Produire en France plutôt qu'à l'étranger, quelles conséquences ? », *Insee Analyses* n° 89, 30 October 2023.
- **Page:** https://www.insee.fr/fr/statistiques/7702892
- **Exact URLs:**
  - Data (`DONNÉES`, xlsx): https://www.insee.fr/fr/statistiques/fichier/7702892/IA89.xlsx
  - Printable version (pdf): https://www.insee.fr/fr/statistiques/fichier/7702892/IA89.pdf
- **Used for:** the cross-check in `tests/crosscheck.test.ts` and on the Method page. Sheets used: `Figure 1` (made in France by industry, 1965–2019) and `Figure 2` (made in, main European countries, 1965–2019).
- **Filters applied:** none (full files).
- **Licence:** unless stated otherwise, public information on insee.fr is made available under the Licence Ouverte / Open Licence 2.0 (Etalab). Attribution required ("Source : Insee"). Source: INSEE legal notice, https://insee.fr/fr/information/2008466

## 3. `TiVA_2026_structure_coverage.xlsx`

- **Publisher:** OECD.
- **Exact URL:** https://webfs-sti.oecd.org/files/STI-PIE/TIVA/2026/TiVA_2026_structure_coverage.xlsx (linked from the FDVA dataflow description; server `Last-Modified`: 13 Nov 2026).
- **Used for:** documentation only (list of areas, regions and activities). No figure on the site is read from it.

## Documentation consulted but not stored here

- *Guide to OECD Trade in Value Added (TiVA) Indicators, 2026 edition*, https://webfs-sti.oecd.org/files/STI-PIE/TIVA/2026/TiVA_2026_Indicators_Guide.pdf (server `Last-Modified`: 12 Nov 2026). It was read in a browser on 5 December 2026. The file could not be saved through the tools used to build this project, so it is not in this folder. Pages used: p. 5 (coverage, 1995–2024), p. 40 (section 7.3, FDVA definition), p. 43 (Annex A, "Important note concerning TiVA estimates for most recent years").
