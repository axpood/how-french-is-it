import { useState } from 'react';
import { useData } from '../components/DataContext';
import { HBarChart } from '../components/HBarChart';
import { hrefFor } from '../components/router';
import { DataErrorMessage, Notice, PageHeader, SelectField } from '../components/ui';
import { formatPercent } from '../lib/format';
import { compareSentence, sectorPhrase } from '../lib/text';
import { QUIZ_YEAR } from '../lib/quiz';
import { CONSUMERS, yearOptions } from '../components/options';

export function ComparePage() {
  const { api, dataset, styles } = useData();
  const [sectorId, setSectorId] = useState('C29');
  const [year, setYear] = useState<number>(QUIZ_YEAR);

  let content;
  try {
    const rows = api.compareCountries(sectorId, year, CONSUMERS);
    const sentence = compareSentence(dataset, sectorId, year, CONSUMERS);
    const sector = api.getSector(sectorId);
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
          <h2 id="compare-title">
            Share of the value of {sectorPhrase(sectorId)} added at home, {year}
          </h2>
          <p className="reading" aria-live="polite">
            {sentence}
          </p>
          <HBarChart
            label={`Share of the value of ${sectorPhrase(sectorId)} added at home, ${year}`}
            rows={rows.map((r) => ({ key: r.code, label: r.name, value: r.share, style: styles[r.code] }))}
          />
          <p className="small muted">
            For each country: the value of {sectorPhrase(sectorId)} bought there, and the percentage of it added in that same country.
          </p>
        </section>
        <div className="table-wrap" role="region" aria-label="Table: comparison of the three countries" tabIndex={0}>
          <table className="data-table">
            <caption>
              {sector.label}, {year}: share of the value added at home
            </caption>
            <thead>
              <tr>
                <th scope="col">Country where it was bought</th>
                <th scope="col" className="num">
                  Share added at home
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
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="compare">
      <PageHeader title="Compare countries" intro={<p>France, the Netherlands and Germany, for the same sector and the same year.</p>} />
      <form className="controls card" onSubmit={(e) => e.preventDefault()} aria-label="Compare settings">
        <SelectField label="Sector" value={sectorId} onChange={setSectorId} options={dataset.sectors.map((s) => ({ value: s.id, label: s.label }))} />
        <SelectField label="Year" value={year} onChange={setYear} options={yearOptions(dataset.years, dataset.projectionYears)} />
      </form>
      {content}
    </div>
  );
}
