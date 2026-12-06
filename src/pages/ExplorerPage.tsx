import { useEffect, useState } from 'react';
import { useData } from '../components/DataContext';
import { OriginTable } from '../components/OriginTable';
import { StackedBar } from '../components/StackedBar';
import { hashParams, hrefFor, replaceHashQuery } from '../components/router';
import { DataErrorMessage, DownloadCsv, Notice, PageHeader, SelectField } from '../components/ui';
import { csvFileName, originRows } from '../lib/csv';
import { formatPercent } from '../lib/format';
import { inCountry, sectorPhrase } from '../lib/text';
import { QUIZ_YEAR } from '../lib/quiz';
import { CONSUMERS, yearOptions } from '../components/options';

export function ExplorerPage() {
  const { api, dataset, styles } = useData();
  // Settings can come from the address (links from the Overview page and the quiz); invalid values fall back to the defaults.
  const [initial] = useState(() => {
    const p = hashParams();
    const c = p.get('country') ?? '';
    const s = p.get('sector') ?? '';
    const y = Number(p.get('year'));
    return {
      country: CONSUMERS.includes(c) ? c : 'FRA',
      sectorId: dataset.sectors.some((x) => x.id === s) ? s : 'C29',
      year: dataset.years.includes(y) ? y : QUIZ_YEAR,
    };
  });
  const [country, setCountry] = useState(initial.country);
  const [sectorId, setSectorId] = useState(initial.sectorId);
  const [year, setYear] = useState<number>(initial.year);

  useEffect(() => {
    replaceHashQuery('/explorer', { country, sector: sectorId, year: String(year) });
  }, [country, sectorId, year]);

  let content;
  let announcement = '';
  try {
    const origins = api.getOrigins(country, sectorId, year);
    const sector = api.getSector(sectorId);
    const name = api.countryName(country);
    const domestic = origins.find((o) => o.kind === 'domestic');
    const label = `${sector.label} bought ${inCountry(name)}, ${year}`;
    announcement = `${label}: ${domestic ? formatPercent(domestic.share) : 'no figure'} added ${inCountry(name)}.`;
    content = (
      <>
        {api.isProjectionYear(year) && (
          <Notice tone="warning" title={`${year} is an extrapolated estimate`}>
            <p>
              The OECD builds its most recent years from extrapolated input-output tables and asks users to interpret them with
              caution. <a href={hrefFor('/method')}>Why</a>
            </p>
          </Notice>
        )}
        <section className="card" aria-labelledby="chart-title">
          <h2 id="chart-title">Where the value of {sectorPhrase(sectorId)} bought {inCountry(name)} was added</h2>
          <p className="big-figure">
            <span className="big-figure__value">{domestic ? formatPercent(domestic.share) : '–'}</span>{' '}
            <span className="big-figure__label">
              added {inCountry(name)} in {year}
            </span>
          </p>
          <StackedBar origins={origins} styles={styles} label={label} />
          <p className="small muted">
            Percentages of the value of final demand. The five largest partner countries are shown by name; the other EU members are
            grouped as “Rest of the EU”, and all other economies as “Rest of the world”.
          </p>
        </section>
        <OriginTable origins={origins} styles={styles} caption={`Origin of value added: ${label}`} />
        <DownloadCsv fileName={csvFileName('explorer', country, sectorId, year)} rows={originRows(dataset, country, sectorId, year)} />
      </>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }

  return (
    <div className="explorer">
      <PageHeader
        title="Explorer"
        intro={<p>Choose a country, a sector and a year to see in which countries the value of what was bought there was added.</p>}
      />
      <form className="controls card" onSubmit={(e) => e.preventDefault()} aria-label="Explorer settings">
        <SelectField label="Country where it was bought" value={country} onChange={setCountry} options={CONSUMERS.map((c) => ({ value: c, label: api.countryName(c) }))} />
        <SelectField label="Sector" value={sectorId} onChange={setSectorId} options={dataset.sectors.map((s) => ({ value: s.id, label: s.label }))} />
        <SelectField label="Year" value={year} onChange={setYear} options={yearOptions(dataset.years, dataset.projectionYears)} />
      </form>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {content}
    </div>
  );
}
