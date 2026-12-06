import { useData } from '../components/DataContext';
import { hrefFor } from '../components/router';
import { PageHeader } from '../components/ui';
import { formatPercent } from '../lib/format';
import { CLOSE_THRESHOLD, POINTS_PER_PERCENTAGE_POINT, QUIZ_YEAR } from '../lib/quiz';

export function MethodPage() {
  const { api, dataset, benchmarks } = useData();
  const compared = benchmarks.items.filter((b) => b.compare);
  const context2019 = benchmarks.items.filter((b) => b.year === 2019);

  return (
    <div className="prose-page">
      <PageHeader title="Method" intro={<p>What the figures measure, where they come from, and how this site uses them.</p>} />

      <section className="card prose" aria-labelledby="va-title">
        <h2 id="va-title">What is value added?</h2>
        <p>
          The <strong>value added</strong> of a firm is the value of what it sells minus the value of the goods and services it buys
          from other firms to make it. It pays for the work (wages), the machines and buildings, and the profit of the firm, plus taxes
          on production.
        </p>
        <div className="example" role="note" aria-labelledby="example-title">
          <p className="example__title" id="example-title">
            Hypothetical example (made-up round numbers, not data)
          </p>
          <ol>
            <li>A workshop in France buys imported parts for €300.</li>
            <li>It assembles a bicycle and sells it for €500.</li>
            <li>
              Its value added is €500 − €300 = <strong>€200</strong>, that is 40% of the price. The other 60% was added abroad, by the
              makers of the parts.
            </li>
          </ol>
          <p>
            The OECD does this calculation for whole supply chains (the suppliers of the suppliers, and so on) and for every country at
            the same time, using inter-country input-output tables.
          </p>
        </div>
      </section>

      <section className="card prose" aria-labelledby="three-title">
        <h2 id="three-title">Three different notions</h2>
        <dl className="defs">
          <dt>(a) The legal “made in France” label</dt>
          <dd>
            A customs rule of origin for one product. A product can be marked “made in France” if it was wholly obtained in France or
            underwent its last substantial transformation there. For many industrial products, this means a minimum share of value
            added in France, measured against the ex-works price: the French Directorate-General for Enterprise gives 45% as the
            example for cars and bicycles. Other products follow other rules (for example a change of customs tariff heading). The
            answer is yes or no. <strong>This site does not measure it.</strong>
          </dd>
          <dt>(b) The share of value added in final demand</dt>
          <dd>
            A statistic for a whole sector: the percentage of the value of the goods or services bought in a country that was produced
            in that country, all along the supply chain. <strong>This is what every figure on this site shows.</strong> It is not a
            label and it is never applied to a single product or brand.
          </dd>
          <dt>(c) The share of products made in France</dt>
          <dd>
            A count of products assembled or manufactured in France. A car assembled in France counts fully in (c), even if much of
            its value comes from imported parts. <strong>This site does not measure it either.</strong>
          </dd>
        </dl>
        <p>A sector can have a low share in (b) even if many of its products legally carry the label (a), and the reverse.</p>
      </section>

      <section className="card prose" aria-labelledby="indicator-title">
        <h2 id="indicator-title">The indicator used</h2>
        <ul>
          <li>
            <strong>Source:</strong> {dataset.meta.source}, {dataset.meta.edition}.
          </li>
          <li>
            <strong>Indicator:</strong> {dataset.meta.indicator}. For final demand in one country for the products of one sector, it
            gives the value added coming from each source country. The OECD publishes it in US dollars (millions, current prices).
          </li>
          <li>
            <strong>“Bought in a country”</strong> means final demand: purchases by households and government (consumption) and by
            businesses (investment). Goods used up to make other goods are not counted twice.
          </li>
          <li>
            <strong>Share shown on this site</strong> = value added coming from a country ÷ total value added from all countries ×
            100. Both numbers come from the same OECD table, so exchange rates do not affect the share. Data are stored without
            rounding; figures are rounded to one decimal only when displayed.
          </li>
          <li>
            <strong>Years:</strong> the OECD publishes this breakdown for {dataset.years.join(', ')}.
          </li>
          <li>
            <strong>Data downloaded on:</strong> {dataset.meta.downloadedOn}. <a href={hrefFor('/sources')}>Exact URLs</a>
          </li>
        </ul>
      </section>

      <section className="card prose" aria-labelledby="groups-title">
        <h2 id="groups-title">How countries are grouped</h2>
        <p>For each country, sector and year, the value added is split into:</p>
        <ol>
          <li>the home country (France, the Netherlands or Germany);</li>
          <li>the five largest partner countries for that sector and that year;</li>
          <li>“Rest of the EU”: the other members of the European Union (27 countries, as composed since 1 February 2020, for all years);</li>
          <li>“Rest of the world”: every other economy and region.</li>
        </ol>
        <p>The groups always add up to 100% (within rounding).</p>
      </section>

      <section className="card prose" aria-labelledby="projection-title">
        <h2 id="projection-title">Extrapolated years: {dataset.projectionYears.join(' and ')}</h2>
        <p>
          The OECD guide to TiVA indicators (2026 edition, Annex A) warns that estimates for the most recent years should be
          interpreted with caution: official supply-use tables are published with a delay of two to five years, so the most recent
          tables are extrapolated. The previous edition of the OECD input-output tables stopped in 2022. This site therefore labels{' '}
          {dataset.projectionYears.join(' and ')} as “extrapolated estimates” everywhere, and the quiz uses {QUIZ_YEAR}.
        </p>
      </section>

      <section className="card prose" aria-labelledby="score-title">
        <h2 id="score-title">How the quiz is scored</h2>
        <p className="formula">
          points = max(0, round(100 − {POINTS_PER_PERCENTAGE_POINT} × |guess − official figure|))
        </p>
        <p className="formula">score = average of the points of the 8 questions (out of 100)</p>
        <p>
          The gap is measured in percentage points. A gap of {CLOSE_THRESHOLD} points or less is shown as “Close”; otherwise the site
          shows “Off by X points” and says whether you over- or underestimated. A gap of 40 points or more gives 0 points.
        </p>
      </section>

      <section className="card prose" aria-labelledby="check-title">
        <h2 id="check-title">Cross-check with an official INSEE publication</h2>
        <p>
          INSEE published the same concept (domestic value added in French final demand) using different input-output tables (
          {benchmarks.tables}). Comparison for the same year:
        </p>
        <div className="table-wrap" role="region" aria-label="Table: cross-check with INSEE" tabIndex={0}>
          <table className="data-table">
            <caption>France, {compared[0]?.year}: share of value added in France</caption>
            <thead>
              <tr>
                <th scope="col">Scope</th>
                <th scope="col" className="num">
                  INSEE
                </th>
                <th scope="col" className="num">
                  OECD TiVA (this site)
                </th>
                <th scope="col" className="num">
                  Gap
                </th>
              </tr>
            </thead>
            <tbody>
              {compared.map((b) => {
                const c = b.compare!;
                const tiva = api.getShare(c.country, c.sector, c.year);
                return (
                  <tr key={b.id}>
                    <th scope="row">{b.label}</th>
                    <td className="num">{formatPercent(b.value)}</td>
                    <td className="num">{formatPercent(tiva)}</td>
                    <td className="num">
                      {tiva - b.value > 0 ? '+' : '−'}
                      {Math.abs(tiva - b.value).toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          For 2019, INSEE gives {context2019.map((b) => `${formatPercent(b.value)} (${b.label.toLowerCase()})`).join(' and ')}; 2019 is
          not among the years published by the OECD for this breakdown. The gaps of one to three points come from the different tables
          and balancing methods. Source:{' '}
          <a href={benchmarks.url} rel="noopener noreferrer">
            {benchmarks.source}
          </a>
          .
        </p>
      </section>
    </div>
  );
}
