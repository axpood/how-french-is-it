import { useEffect, useId, useState } from 'react';
import { useData } from '../components/DataContext';
import { HBarChart } from '../components/HBarChart';
import { LineLegend, MultiLineChart, type LineSeries } from '../components/MultiLineChart';
import { hashParams, hrefFor, replaceHashQuery } from '../components/router';
import { DataErrorMessage, DownloadCsv, Notice, PageHeader, SelectField } from '../components/ui';
import { csvFileName, domesticRows } from '../lib/csv';
import { COUNTRY_MARKERS } from '../lib/colours';
import { formatPercent } from '../lib/format';
import { compareSentence, sectorPhrase } from '../lib/text';
import { QUIZ_YEAR } from '../lib/quiz';
import { CONSUMERS, yearOptions } from '../components/options';

export function ComparePage() {
  const { api, dataset, styles } = useData();
  // Settings can come from the address (links from the Findings page); invalid values are ignored.
  const [initial] = useState(() => {
    const p = hashParams();
    const s = p.get('sector') ?? '';
    const y = Number(p.get('year'));
    return {
      sectorId: dataset.sectors.some((x) => x.id === s) ? s : 'C29',
      year: dataset.years.includes(y) ? y : QUIZ_YEAR,
    };
  });
  const [sectorId, setSectorId] = useState(initial.sectorId);
  const [year, setYear] = useState<number>(initial.year);
  const [showYears, setShowYears] = useState(false);
  const panelId = useId();

  useEffect(() => {
    replaceHashQuery('/compare', { sector: sectorId, year: String(year) });
  }, [sectorId, year]);

  let content;
  try {
    const rows = api.compareCountries(sectorId, year, CONSUMERS);
    const sentence = compareSentence(dataset, sectorId, year, CONSUMERS);
    const sector = api.getSector(sectorId);
    const title = `Share of the value of ${sectorPhrase(sectorId)} added in the country where it was bought, ${year}`;
    const series: LineSeries[] = CONSUMERS.map((c) => ({
      key: c,
      label: api.countryName(c),
      colour: styles[c].fill,
      marker: COUNTRY_MARKERS[c] ?? 'circle',
      points: api.getSeries(c, sectorId),
    }));
    const yearsTitle = `Share of the value of ${sectorPhrase(sectorId)} added in the country where it was bought, ${dataset.years[0]} to ${
      dataset.years[dataset.years.length - 1]
    }`;
    content = (
      <>
        {api.isProjectionYear(year) && (
          <Notice tone="warning" title={`${year} is an extrapolated estimate`}>
            <p>
              Built from extrapolated input-output tables. <a href={hrefFor('/method')}>Read more</a>
            </p>
          </Notice>
        )}
        <section className="card" aria-labelledby="compare-title">
          <h2 id="compare-title">{title}</h2>
          <p className="reading" aria-live="polite">
            {sentence}
          </p>
          <HBarChart label={title} rows={rows.map((r) => ({ key: r.code, label: r.name, value: r.share, style: styles[r.code] }))} />
          <p className="muted">
            For each country: the value of {sectorPhrase(sectorId)} bought there, and the percentage of it added in that same country.
          </p>
        </section>
        <div className="table-wrap" role="region" aria-label="Table: comparison of the three countries" tabIndex={0}>
          <table className="data-table">
            <caption>
              {sector.label}, {year}: share of the value added in the country where it was bought
            </caption>
            <thead>
              <tr>
                <th scope="col">Country where it was bought</th>
                <th scope="col" className="num">
                  Share added in that country
                </th>
                <th scope="col">Largest foreign partner</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const top = api.getTopPartners(r.code, sectorId, year)[0];
                return (
                  <tr key={r.code}>
                    <th scope="row">{r.name}</th>
                    <td className="num">{formatPercent(r.share)}</td>
                    <td>
                      {top.name} ({formatPercent(top.share)})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <DownloadCsv
          fileName={csvFileName('compare', sectorId, year)}
          rows={domesticRows(
            dataset,
            CONSUMERS.map((country) => ({ country, sectorId, year })),
          )}
        />

        <section className="card" aria-labelledby="years-title">
          <h2 id="years-title">All years for the three countries</h2>
          <p>The same sector for France, the Netherlands and Germany, for every year the OECD publishes.</p>
          <button type="button" className="button button--secondary" aria-expanded={showYears} aria-controls={panelId} onClick={() => setShowYears((v) => !v)}>
            {showYears ? 'Hide the chart over time' : 'Show the chart over time'}
          </button>
          <div id={panelId} hidden={!showYears} className="years-panel">
            {showYears && (
              <>
                <MultiLineChart series={series} label={yearsTitle} selectedYear={year} />
                <LineLegend series={series} />
                <div className="table-wrap" role="region" aria-label="Table: the three countries by year" tabIndex={0}>
                  <table className="data-table">
                    <caption>{yearsTitle}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Year</th>
                        {series.map((s) => (
                          <th key={s.key} scope="col" className="num">
                            {s.label}
                          </th>
                        ))}
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.years.map((y, i) => (
                        <tr key={y} className={y === year ? 'is-selected' : undefined}>
                          <th scope="row">{y}</th>
                          {series.map((s) => (
                            <td key={s.key} className="num">
                              {formatPercent(s.points[i].share)}
                            </td>
                          ))}
                          <td>{api.isProjectionYear(y) ? 'Extrapolated estimate' : 'Published estimate'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <DownloadCsv
                  fileName={csvFileName('compare-over-time', sectorId)}
                  rows={domesticRows(
                    dataset,
                    dataset.years.flatMap((y) => CONSUMERS.map((country) => ({ country, sectorId, year: y }))),
                  )}
                />
              </>
            )}
          </div>
        </section>
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="compare">
      <PageHeader title="Compare" intro={<p>France, the Netherlands and Germany, for the same sector and the same year.</p>} />
      <form className="controls card" onSubmit={(e) => e.preventDefault()} aria-label="Compare settings">
        <SelectField label="Sector" value={sectorId} onChange={setSectorId} options={dataset.sectors.map((s) => ({ value: s.id, label: s.label }))} />
        <SelectField label="Year" value={year} onChange={setYear} options={yearOptions(dataset.years, dataset.projectionYears)} />
      </form>
      {content}
    </div>
  );
}
