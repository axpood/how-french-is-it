import { Fragment } from 'react';
import { useData } from '../components/DataContext';
import { PageHeader } from '../components/ui';
import { OECD_ATTRIBUTION, REPO_URL } from '../lib/site';

const ACCESSED = '5 December 2026';

interface SourceItem {
  title: string;
  url: string;
  note: string;
  /** Access date when it differs from ACCESSED. */
  accessed?: string;
}

const DATA_URL =
  'https://sdmx.oecd.org/sti-public/rest/data/OECD.STI.PIE,DSD_TIVA_FDVA@DF_FDVA,1.2/FDVA.._T.FRA+NLD+DEU.C26+C13T15+C29+C21+D+C10T12+I+F+C19+Q+C+GTT+_T.USD.A?dimensionAtObservation=AllDimensions&format=csvfilewithlabels';

const SOURCES: SourceItem[] = [
  {
    title: 'OECD — Trade in Value Added (TiVA) 2026 edition: Origin of value added in final demand (OECD Data Explorer)',
    url: 'https://data-explorer.oecd.org/vis?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TIVA_FDVA%40DF_FDVA&df[ag]=OECD.STI.PIE&df[vs]=1.2',
    note: 'The dataset behind every figure on this site.',
  },
  {
    title: 'OECD — SDMX query used to download the raw file (France, Netherlands, Germany; 13 sectors; all years)',
    url: DATA_URL,
    note: 'Stored unchanged in the project repository as data/raw/oecd_tiva2026_fdva_FRA_NLD_DEU.csv.',
  },
  {
    title: 'OECD — Guide to OECD Trade in Value Added (TiVA) Indicators, 2026 edition',
    url: 'https://webfs-sti.oecd.org/files/STI-PIE/TIVA/2026/TiVA_2026_Indicators_Guide.pdf',
    note: 'Definitions (section 7.3) and the note on the most recent years (Annex A).',
  },
  {
    title: 'OECD — Trade in value-added (topic page)',
    url: 'https://www.oecd.org/en/topics/sub-issues/trade-in-value-added.html',
    note: 'Overview of the TiVA database and its editions.',
  },
  {
    title: 'OECD — Open by default policy (licence of OECD content)',
    url: 'https://oecd.org/en/about/oecd-open-by-default-policy.html',
    note: 'Content published since 1 July 2024 is generally under CC BY 4.0.',
  },
  {
    title: 'INSEE — Insee Analyses n° 89, “Produire en France plutôt qu’à l’étranger, quelles conséquences ?” (2023)',
    url: 'https://www.insee.fr/fr/statistiques/7702892',
    note: 'Used for the cross-check on the Method page (data file IA89.xlsx, figures 1 and 2).',
  },
  {
    title: 'Direction générale des Entreprises — Le made in France pour les consommateurs',
    url: 'https://www.entreprises.gouv.fr/fr/industrie/politique-industrielle/made-france-pour-consommateurs',
    note: 'Official description of the legal “made in France” rule, including the 45% example for cars and bicycles.',
  },
  {
    title: 'DGCCRF (Ministry of the Economy) — Le « Fabriqué en France », la garantie de l’origine des produits',
    url: 'https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/le-fabrique-en-france-la-garantie-de-lorigine-des-produits',
    note: 'Lists the main origin rules (change of customs tariff heading, minimum share of value added in France, maximum share of non-originating materials, specific processing for textiles).',
    accessed: '6 December 2026',
  },
];

/** Lets long addresses wrap after "/", "?", "&" and "=" instead of in the middle of a word. */
function breakableUrl(url: string) {
  return url.split(/(?<=[/?&=])/).map((part, i) => (
    <Fragment key={i}>
      {part}
      <wbr />
    </Fragment>
  ));
}

export function SourcesPage() {
  const { dataset } = useData();
  return (
    <div className="prose-page">
      <PageHeader
        title="Sources"
        intro={
          <p>
            Pages were consulted on {ACCESSED} unless another date is given. The raw data was downloaded on {dataset.meta.downloadedOn}.
          </p>
        }
      />
      <ol className="source-list">
        {SOURCES.map((s) => (
          <li key={s.url} className="card">
            <p className="source-list__title">{s.title}</p>
            <p className="source-list__url">
              <a href={s.url} rel="noopener noreferrer">
                {breakableUrl(s.url)}
              </a>
            </p>
            <p className="small muted">
              {s.note} Accessed {s.accessed ?? ACCESSED}.
            </p>
          </li>
        ))}
      </ol>
      <section className="card prose" aria-labelledby="attr-title">
        <h2 id="attr-title">Attribution</h2>
        <p>{OECD_ATTRIBUTION}</p>
        <p>
          Data licence: CC BY 4.0. Code licence: MIT (file LICENSE in the <a href={REPO_URL} rel="noopener noreferrer">project repository</a>).
        </p>
      </section>
      <section className="card prose" aria-labelledby="rebuild-title">
        <h2 id="rebuild-title">Rebuild the data yourself</h2>
        <p>
          The raw OECD and INSEE files are stored unchanged in the repository (folder <code>data/raw/</code>). After{' '}
          <code>npm ci</code>, the command <code>npm run build:data</code> rebuilds <code>src/data/dataset.json</code> from them, and{' '}
          <code>npm run check:data</code> checks that the published file matches the raw files exactly.
        </p>
      </section>
    </div>
  );
}
