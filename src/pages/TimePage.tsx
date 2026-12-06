import { useId, useState } from 'react';
import { useData } from '../components/DataContext';
import { LineChart } from '../components/LineChart';
import { hrefFor } from '../components/router';
import { DataErrorMessage, Notice, PageHeader, SelectField } from '../components/ui';
import { formatPercent } from '../lib/format';
import { sectorPhrase, timeSentence } from '../lib/text';
import { QUIZ_YEAR } from '../lib/quiz';

const COUNTRY = 'FRA';

export function TimePage() {
  const { api, dataset, styles } = useData();
  const [sectorId, setSectorId] = useState('C29');
  const years = dataset.years;
  const [yearIndex, setYearIndex] = useState(Math.max(0, years.indexOf(QUIZ_YEAR)));
  const sliderId = useId();
  const year = years[yearIndex];

  let content;
  try {
    const series = api.getSeries(COUNTRY, sectorId);
    const sector = api.getSector(sectorId);
    const point = series[yearIndex];
    content = (
      <>
        <section className="card" aria-labelledby="time-chart-title">
          <h2 id="time-chart-title">Share of the value of {sectorPhrase(sectorId)} bought in France that was added in France</h2>
          <LineChart
            series={series}
            selectedYear={year}
            colour={styles[COUNTRY].fill}
            label={`Share of the value of ${sectorPhrase(sectorId)} bought in France that was added in France`}
          />
          <div className="chart-key small" aria-hidden="true">
            <span className="chart-key__item">
              <svg width="28" height="12" viewBox="0 0 28 12">
                <line x1="0" y1="6" x2="28" y2="6" stroke={styles[COUNTRY].fill} strokeWidth="3" />
                <circle cx="14" cy="6" r="4" fill={styles[COUNTRY].fill} />
              </svg>
              Published estimate
            </span>
            <span className="chart-key__item">
              <svg width="28" height="12" viewBox="0 0 28 12">
                <line x1="0" y1="6" x2="28" y2="6" stroke={styles[COUNTRY].fill} strokeWidth="3" strokeDasharray="6 5" />
                <circle cx="14" cy="6" r="4" fill="#FFFFFF" stroke={styles[COUNTRY].fill} strokeWidth="2.5" />
              </svg>
              Extrapolated estimate
            </span>
          </div>

          <div className="slider slider--years">
            <label htmlFor={sliderId} className="slider__label">
              Year
            </label>
            <output htmlFor={sliderId} className="slider__output" aria-hidden="true">
              {year}
            </output>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={years.length - 1}
              step={1}
              value={yearIndex}
              aria-valuetext={`${year}: ${formatPercent(point.share)}${point.projection ? ', extrapolated estimate' : ''}`}
              onChange={(e) => setYearIndex(Number(e.target.value))}
              className="slider__input"
              style={{ '--fill': `${(yearIndex / (years.length - 1)) * 100}%` } as React.CSSProperties}
            />
            <div className="slider__scale" aria-hidden="true">
              <span>{years[0]}</span>
              <span>{years[years.length - 1]}</span>
            </div>
          </div>
          <p className="reading" aria-live="polite">
            {timeSentence(dataset, COUNTRY, sectorId, year)}
          </p>
          <p className="small muted">
            The OECD publishes this breakdown for {years.length} years only ({years.join(', ')}). Lines join published years; values
            in between are not published and are not estimated here. Use the arrow keys on the year slider to read each year.
          </p>
        </section>
        {point.projection && (
          <Notice tone="warning" title={`${year} is an extrapolated estimate`}>
            <p>
              Built from extrapolated input-output tables. <a href={hrefFor('/method')}>Read more</a>
            </p>
          </Notice>
        )}
        <div className="table-wrap" role="region" aria-label="Table: share added in France by year" tabIndex={0}>
          <table className="data-table">
            <caption>
              {sector.label}: share of the value added in France, by year
            </caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col" className="num">
                  Share added in France
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p) => (
                <tr key={p.year} className={p.year === year ? 'is-selected' : undefined}>
                  <th scope="row">{p.year}</th>
                  <td className="num">{formatPercent(p.share)}</td>
                  <td>{p.projection ? 'Extrapolated estimate' : 'Published estimate'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="time">
      <PageHeader title="Over time" intro={<p>How the share of value added in France has changed for one sector, from 1995 to 2024.</p>} />
      <form className="controls card" onSubmit={(e) => e.preventDefault()} aria-label="Time settings">
        <SelectField label="Sector" value={sectorId} onChange={setSectorId} options={dataset.sectors.map((s) => ({ value: s.id, label: s.label }))} />
      </form>
      {content}
    </div>
  );
}
