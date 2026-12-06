import { useId } from 'react';
import type { Origin } from '../lib/types';
import type { OriginStyle } from '../lib/colours';
import { formatPercent } from '../lib/format';
import { Swatch, safeId } from './Patterns';

const KIND_LABEL: Record<Origin['kind'], string> = {
  domestic: 'Home country',
  partner: 'Top-5 partner',
  group: 'Group',
};

/** Accessible table equivalent of the stacked bar. */
export function OriginTable({ origins, styles, caption }: { origins: Origin[]; styles: Record<string, OriginStyle>; caption: string }) {
  const prefix = safeId(useId());
  const total = origins.reduce((s, o) => s + o.share, 0);
  return (
    <div className="table-wrap" role="region" aria-label={`Table: ${caption}`} tabIndex={0}>
      <table className="data-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Where the value was added</th>
            <th scope="col">Type</th>
            <th scope="col" className="num">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {origins.map((o) => (
            <tr key={o.code}>
              <th scope="row">
                <span className="cell-with-swatch">
                  <Swatch code={o.code} style={styles[o.code]} prefix={`${prefix}-${safeId(o.code)}`} />
                  {o.name}
                </span>
              </th>
              <td>{KIND_LABEL[o.kind]}</td>
              <td className="num">{formatPercent(o.share)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td />
            <td className="num">{formatPercent(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
