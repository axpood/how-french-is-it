import { useEffect, useId, useState } from 'react';
import { useData } from '../components/DataContext';
import { LineLegend, MultiLineChart, type LineSeries } from '../components/MultiLineChart';
import { hashParams, hrefFor, replaceHashQuery } from '../components/router';
import { DataErrorMessage, DownloadCsv, Notice, PageHeader, SelectField } from '../components/ui';
import { csvFileName, domesticRows } from '../lib/csv';
import { CONSUMERS } from '../components/options';
import { SECTOR_SERIES_STYLES } from '../lib/colours';
import { formatPercent } from '../lib/format';
import { multiTimeSentence } from '../lib/text';
import { inCountry } from '../lib/text';
import { QUIZ_YEAR } from '../lib/quiz';

const MAX_SECTORS = 3;
const NONE = '';

export function TimePage() {
  const { api, dataset } = useData();
  const years = dataset.years;
  const sectorIds = dataset.sectors.map((s) => s.id);

  // Settings can come from the address (links from the Findings page); invalid values are ignored.
  const [initial] = useState(() => {
    const p = hashParams();
    const c = p.get('country') ?? '';
    const fromUrl = (p.get('sectors') ?? '').split(',').filter((id, i, all) => sectorIds.includes(id) && all.indexOf(id) === i);
    const y = Number(p.get('year'));
    const slots = [...fromUrl.slice(0, MAX_SECTORS)];
    if (slots.length === 0) slots.push('C29');
    while (slots.length < MAX_SECTORS) slots.push(NONE);
    return {
      country: CONSUMERS.includes(c) ? c : 'FRA',
      slots,
      yearIndex: years.includes(y) ? years.indexOf(y) : Math.max(0, years.indexOf(QUIZ_YEAR)),
    };
  });
  const [country, setCountry] = useState(initial.country);
  const [slots, setSlots] = useState<string[]>(initial.slots);
  const [yearIndex, setYearIndex] = useState(initial.yearIndex);
  const sliderId = useId();
  const year = years[yearIndex];
  const chosen = slots.filter((s) => s !== NONE);

  useEffect(() => {
    replaceHashQuery('/time', { country, sectors: chosen.join(','), year: String(year) });
  }, [country, chosen.join(','), year]);

  const setSlot = (i: number, value: string) => {
    setSlots((prev) => {
      const next = [...prev];
      next[i] = value;
      // Slot 1 can never be empty: if it is cleared, the next chosen sector moves up.
      const kept = next.filter((s) => s !== NONE);
      if (kept.length === 0) return prev;
      while (kept.length < MAX_SECTORS) kept.push(NONE);
      return kept;
    });
  };

  const sectorOptions = (slot: number) => {
    const taken = slots.filter((s, i) => i !== slot && s !== NONE);
    const opts = dataset.sectors.filter((s) => !taken.includes(s.id)).map((s) => ({ value: s.id, label: s.label }));
    return slot === 0 ? opts : [{ value: NONE, label: 'None' }, ...opts];
  };

  let content;
  try {
    const name = api.countryName(country);
    const place = inCountry(name);
    const series: LineSeries[] = chosen.map((id, i) => ({
      key: id,
      label: api.getSector(id).label,
      colour: SECTOR_SERIES_STYLES[i].colour,
      marker: SECTOR_SERIES_STYLES[i].marker,
      points: api.getSeries(country, id),
    }));
    const projection = api.isProjectionYear(year);
    const chartTitle = `Share of the value bought ${place} that was added ${place}, ${years[0]} to ${years[years.length - 1]}`;
    const values = series.map((s) => `${s.label} ${formatPercent(s.points[yearIndex].share)}`).join(', ');
    content = (
      <>
        <section className="card" aria-labelledby="time-chart-title">
          <h2 id="time-chart-title">{chartTitle}</h2>
          <MultiLineChart series={series} selectedYear={year} label={chartTitle} />
          <LineLegend series={series} />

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
              aria-valuetext={`${year}: ${values}${projection ? ', extrapolated estimate' : ''}`}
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
            {multiTimeSentence(dataset, country, chosen, year)}
          </p>
          <p className="muted">
            The OECD publishes this breakdown for {years.length} years only ({years.join(', ')}). Lines join published years; values in
            between are not published and are not estimated here. Use the arrow keys on the year slider to read each year.
          </p>
        </section>
        {projection && (
          <Notice tone="warning" title={`${year} is an extrapolated estimate`}>
            <p>
              Built from extrapolated input-output tables. <a href={hrefFor('/method')}>Read more</a>
            </p>
          </Notice>
        )}
        <div className="table-wrap" role="region" aria-label="Table: share added in the country, by year" tabIndex={0}>
          <table className="data-table">
            <caption>
              {name}: share of the value added {place}, by year
            </caption>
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
              {years.map((y, i) => (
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
          fileName={csvFileName('over-time', country, ...chosen)}
          rows={domesticRows(
            dataset,
            years.flatMap((y) => chosen.map((sectorId) => ({ country, sectorId, year: y }))),
          )}
        />
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="time">
      <PageHeader
        title="Over time"
        intro={
          <p>
            How the share of value added in the country where it was bought has changed, from {years[0]} to {years[years.length - 1]}. Compare
            up to {MAX_SECTORS} sectors.
          </p>
        }
      />
      <form className="controls card controls--time" onSubmit={(e) => e.preventDefault()} aria-label="Over time settings">
        <SelectField
          label="Country where it was bought"
          value={country}
          onChange={setCountry}
          options={CONSUMERS.map((c) => ({ value: c, label: api.countryName(c) }))}
        />
        {slots.map((s, i) => (
          <SelectField key={i} label={i === 0 ? 'Sector 1' : `Sector ${i + 1} (optional)`} value={s} onChange={(v) => setSlot(i, v)} options={sectorOptions(i)} />
        ))}
      </form>
      {content}
    </div>
  );
}
