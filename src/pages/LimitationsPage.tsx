import { useData } from '../components/DataContext';
import { hrefFor } from '../components/router';
import { PageHeader } from '../components/ui';

export function LimitationsPage() {
  const { dataset } = useData();
  return (
    <div className="prose-page">
      <PageHeader title="Limitations" intro={<p>What these figures can and cannot tell you.</p>} />

      <section className="card prose" aria-labelledby="l1">
        <h2 id="l1">Sectors, not products or brands</h2>
        <p>
          Every figure describes a whole sector (for example “motor vehicles”). It says nothing about a particular product, model,
          brand or company, and it must not be used to judge one.
        </p>
      </section>

      <section className="card prose" aria-labelledby="l2">
        <h2 id="l2">Extrapolated years</h2>
        <p>
          {dataset.projectionYears.join(' and ')} are built from extrapolated input-output tables and are labelled as such. They may
          change in future OECD editions.
        </p>
      </section>

      <section className="card prose" aria-labelledby="l3">
        <h2 id="l3">Only some years are published</h2>
        <p>
          The OECD publishes this breakdown for {dataset.years.length} years ({dataset.years.join(', ')}). Years in between are not
          shown and are not estimated by this site.
        </p>
      </section>

      <section className="card prose" aria-labelledby="l4">
        <h2 id="l4">Groupings</h2>
        <ul>
          <li>The five largest partners are chosen again for each sector and each year, so the named countries can change between years.</li>
          <li>“Rest of the EU” uses the current 27 members for every year, including years before some of them joined.</li>
          <li>“Rest of the world” mixes many economies and regions; its total is reliable, its content is not detailed here.</li>
        </ul>
      </section>

      <section className="card prose" aria-labelledby="l5">
        <h2 id="l5">Current prices</h2>
        <p>
          Shares are calculated from values in current prices. When the price of an imported input jumps, the foreign share rises
          even if quantities do not change. Example from the data: the share of the value of electricity and gas added in France
          moves sharply between 2020 and 2022 (see <a href={hrefFor('/time')}>Over time</a>, sector “Electricity and gas”).
        </p>
      </section>

      <section className="card prose" aria-labelledby="l6">
        <h2 id="l6">A model, not a count</h2>
        <p>
          TiVA figures are estimates from an input-output model. It assumes that all firms of a sector in a country use the same mix of
          inputs, whichever customer they sell to. Retail and wholesale margins are counted in the trade sector, not in the product’s
          sector.
        </p>
      </section>

      <section className="card prose" aria-labelledby="l7">
        <h2 id="l7">What the data does not say</h2>
        <ul>
          <li>Whether a product may legally be labelled “made in France” (see the three notions on the <a href={hrefFor('/method')}>Method</a> page).</li>
          <li>Who owns the firms: value added is counted where it is produced, not by the nationality of the company.</li>
          <li>The quality, the environmental impact or the number of jobs behind a product.</li>
          <li>Whether buying more “French” goods would be better or worse: the site describes, it does not recommend.</li>
        </ul>
      </section>
    </div>
  );
}
