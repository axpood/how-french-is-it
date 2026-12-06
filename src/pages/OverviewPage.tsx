import { useState } from 'react';
import { useData } from '../components/DataContext';
import { RankingChart, type RankingRow } from '../components/RankingChart';
import { explorerHref, hrefFor } from '../components/router';
import { DataErrorMessage, DownloadCsv, Notice, PageHeader, SelectField } from '../components/ui';
import { csvFileName, domesticRows } from '../lib/csv';
import { CONSUMERS, yearOptions } from '../components/options';
import { formatPercent } from '../lib/format';
import { overviewSentence, rankSectors, type RankedSector } from '../lib/overview';
import { QUIZ_YEAR } from '../lib/quiz';
import { inCountry } from '../lib/text';

export function OverviewPage() {
  const { api, dataset, styles } = useData();
  const [country, setCountry] = useState('FRA');
  const [year, setYear] = useState<number>(QUIZ_YEAR);

  let content;
  try {
    const name = api.countryName(country);
    const place = inCountry(name);
    const { detailed, aggregates } = rankSectors(dataset, country, year);
    const toRows = (list: RankedSector[]): RankingRow[] =>
      list.map((r) => ({
        key: r.sectorId,
        label: r.label,
        value: r.share,
        href: explorerHref(country, r.sectorId, year),
        linkLabel: `${r.label}: ${formatPercent(r.share)} added ${place}. Open in the Explorer`,
      }));
    const colour = styles[country].fill;
    const extrapolated = api.isProjectionYear(year);
    content = (
      <>
        {extrapolated && (
          <Notice tone="warning" title={`${year} is an extrapolated estimate`}>
            <p>
              Built from extrapolated input-output tables. <a href={hrefFor('/method')}>Read more</a>
            </p>
          </Notice>
        )}
        <section className="card" aria-labelledby="overview-title">
          <h2 id="overview-title">
            Share of the value added {place}, by sector, {year}
          </h2>
          <p className="reading" aria-live="polite">
            {overviewSentence(dataset, country, year)}
          </p>
          <h3 id="detailed-title">{detailed.length} detailed sectors, ranked</h3>
          <RankingChart rows={toRows(detailed)} colour={colour} label={`${detailed.length} detailed sectors, ranked, ${name}, ${year}`} />
          <div className="ranking-totals">
            <h3 id="totals-title">Totals (not ranked with the sectors above)</h3>
            <p className="muted">These groups add several sectors together, so they overlap the detailed sectors.</p>
            <RankingChart rows={toRows(aggregates)} colour={colour} label={`Totals, ${name}, ${year}`} />
          </div>
          <p className="muted">
            Each bar shows the share of the value of that sector’s goods or services bought {place} that was added {place}. The light
            background shows 100%. Select a bar to open it in the Explorer.
          </p>
        </section>
        <div className="table-wrap" role="region" aria-label="Table: share added in the country, by sector" tabIndex={0}>
          <table className="data-table">
            <caption>
              {name}, {year}: share of the value added {place}, by sector
            </caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Sector</th>
                <th scope="col" className="num">
                  Share added {place}
                </th>
              </tr>
            </thead>
            <tbody>
              {detailed.map((r, i) => (
                <tr key={r.sectorId}>
                  <td>{i + 1}</td>
                  <th scope="row">{r.label}</th>
                  <td className="num">{formatPercent(r.share)}</td>
                </tr>
              ))}
            </tbody>
            <tbody className="data-table__group">
              <tr>
                <th scope="colgroup" colSpan={3} className="data-table__group-title">
                  Totals (not ranked)
                </th>
              </tr>
              {aggregates.map((r) => (
                <tr key={r.sectorId}>
                  <td>–</td>
                  <th scope="row">{r.label}</th>
                  <td className="num">{formatPercent(r.share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DownloadCsv
          fileName={csvFileName('overview', country, year)}
          rows={domesticRows(
            dataset,
            [...detailed, ...aggregates].map((r) => ({ country, sectorId: r.sectorId, year })),
          )}
        />
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="overview">
      <PageHeader
        title="Overview"
        intro={<p>All sectors at once: in which sectors is most of the value of what a country buys added in that same country?</p>}
      />
      <form className="controls card" onSubmit={(e) => e.preventDefault()} aria-label="Overview settings">
        <SelectField
          label="Country where it was bought"
          value={country}
          onChange={setCountry}
          options={CONSUMERS.map((c) => ({ value: c, label: api.countryName(c) }))}
        />
        <SelectField label="Year" value={year} onChange={setYear} options={yearOptions(dataset.years, dataset.projectionYears)} />
      </form>
      {content}
    </div>
  );
}
