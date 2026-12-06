import { useData } from '../components/DataContext';
import { MiniBars, MiniLine } from '../components/MiniCharts';
import { explorerHref, hrefFor } from '../components/router';
import { DataErrorMessage, PageHeader, RoundingNote } from '../components/ui';
import { computeFindings, findingText, FINDINGS_COUNTRY, FINDINGS_PARTNER, type Finding } from '../lib/findings';
import { formatPercent } from '../lib/format';
import { isAggregate } from '../lib/overview';

/** Plain-language version of each fixed rule (the full rules are in docs/METHOD_NOTES.md). Counts and names come from the data. */
function ruleText(kind: Finding['kind'], n: number, home: string, partner: string): string {
  const latest = 'the latest year not built from extrapolated tables';
  if (kind === 'fall')
    return `How it was chosen: of the ${n} detailed sectors (totals left out), the one whose share added in ${home} fell the most, in percentage points, between the first year of the data and ${latest}.`;
  if (kind === 'highest') return `How it was chosen: of the ${n} detailed sectors, the one with the highest share added in ${home} in ${latest}.`;
  return `How it was chosen: of the ${n} detailed sectors, the one with the largest difference, in percentage points, between ${home} and ${partner} in ${latest}.`;
}

export function FindingsPage() {
  const { api, dataset, styles } = useData();
  let content;
  try {
    const findings = computeFindings(dataset);
    const detailedCount = dataset.sectors.filter((x) => !isAggregate(x.id)).length;
    content = (
      <ol className="findings">
        {findings.map((f, i) => {
          const text = findingText(dataset, f);
          const label = api.getSector(f.sectorId).label;
          let detail: string;
          let chart;
          let link: { href: string; text: string };
          if (f.kind === 'fall') {
            detail = `${formatPercent(f.from)} in ${f.startYear} → ${formatPercent(f.to)} in ${f.endYear}`;
            chart = <MiniLine points={f.series} colour={styles[FINDINGS_COUNTRY].fill} label={`${label}: share added in ${api.countryName(FINDINGS_COUNTRY)}`} />;
            link = { href: hrefFor(`/time?country=${FINDINGS_COUNTRY}&sectors=${f.sectorId}&year=${f.endYear}`), text: `See ${label.toLowerCase()} over time` };
          } else if (f.kind === 'highest') {
            detail = `of the value bought in ${api.countryName(FINDINGS_COUNTRY)} was added there, ${f.year}`;
            chart = (
              <MiniBars
                label={`${label}, ${f.year}`}
                rows={[{ key: 'share', label: `Added in ${api.countryName(FINDINGS_COUNTRY)}`, value: f.share, colour: styles[FINDINGS_COUNTRY].fill }]}
              />
            );
            link = { href: explorerHref(FINDINGS_COUNTRY, f.sectorId, f.year), text: `See where the rest was added (Explorer)` };
          } else {
            detail = `between ${api.countryName(FINDINGS_COUNTRY)} (${formatPercent(f.home)}) and ${api.countryName(FINDINGS_PARTNER)} (${formatPercent(f.partner)}), ${f.year}`;
            chart = (
              <MiniBars
                label={`${label}, ${f.year}: share added in the country where it was bought`}
                rows={[
                  { key: FINDINGS_COUNTRY, label: api.countryName(FINDINGS_COUNTRY), value: f.home, colour: styles[FINDINGS_COUNTRY].fill },
                  { key: FINDINGS_PARTNER, label: api.countryName(FINDINGS_PARTNER), value: f.partner, colour: styles[FINDINGS_PARTNER].fill },
                ]}
              />
            );
            link = { href: hrefFor(`/compare?sector=${f.sectorId}&year=${f.year}`), text: 'Compare the three countries' };
          }
          return (
            <li key={f.kind} className="card finding">
              <article aria-labelledby={`finding-${f.kind}`}>
                <p className="eyebrow">Finding {i + 1}</p>
                <h2 id={`finding-${f.kind}`}>{text.title}</h2>
                <p className="finding__figure">
                  <span className="finding__number">{text.figure}</span> <span className="finding__detail">{detail}</span>
                </p>
                {f.kind !== 'highest' && <RoundingNote />}
                <p>{text.sentence}</p>
                {chart}
                <p className="finding__rule muted">{ruleText(f.kind, detailedCount, api.countryName(FINDINGS_COUNTRY), api.countryName(FINDINGS_PARTNER))}</p>
                <p>
                  <a href={link.href}>{link.text}</a>
                </p>
                <p className="finding__note">
                  This describes a whole sector, not a product or a brand. <a href={hrefFor('/limitations')}>Limitations</a>
                </p>
              </article>
            </li>
          );
        })}
      </ol>
    );
  } catch (error) {
    content = <DataErrorMessage error={error} />;
  }
  return (
    <div className="findings-page">
      <PageHeader
        title="Findings"
        intro={
          <p>
            Three facts computed from the OECD data with fixed rules, so they change only if the data changes. They describe what the data
            shows, not why. For how the figures are built, see the <a href={hrefFor('/method')}>Method</a> page.
          </p>
        }
      />
      {content}
    </div>
  );
}
