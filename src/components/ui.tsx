import { Component, useEffect, useId, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { downloadCsv, toCsv, type CsvRow } from '../lib/csv';
import { hrefFor } from './router';

/** Labelled native <select>. */
export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  hint?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      <select
        id={id}
        className="field__control"
        value={String(value)}
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => {
          const raw = e.target.value;
          const match = options.find((o) => String(o.value) === raw);
          if (match) onChange(match.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Callout used for projection years and other notes. */
export function Notice({ children, tone = 'info', title }: { children: ReactNode; tone?: 'info' | 'warning'; title?: string }) {
  return (
    <div className={`notice notice--${tone}`}>
      {title && <p className="notice__title">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

/** Message shown when the data needed by a view cannot be found. */
export function DataErrorMessage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="notice notice--error" role="alert">
      <p className="notice__title">This view cannot be shown</p>
      <p>The data it needs is missing from the dataset: {message}</p>
      <p>
        No figure has been estimated or filled in to replace it. <a href={hrefFor('/sources')}>See the data sources</a>.
      </p>
    </div>
  );
}

/** Catches rendering errors so one broken view never blanks the whole site. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error(error, info.componentStack);
  }

  render() {
    if (this.state.error) return <DataErrorMessage error={this.state.error} />;
    return this.props.children;
  }
}

export function PageHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="page-header">
      <h1 id="page-title" tabIndex={-1}>
        {title}
      </h1>
      {intro && <div className="page-header__intro">{intro}</div>}
    </header>
  );
}

/** "Download the data (CSV)": exports exactly the rows given, generated in the browser. */
export function DownloadCsv({ fileName, rows }: { fileName: string; rows: CsvRow[] }) {
  const hintId = useId();
  return (
    <div className="download">
      <button type="button" className="button button--secondary" aria-describedby={hintId} onClick={() => downloadCsv(fileName, toCsv(rows))}>
        Download the data (CSV)
      </button>
      <p id={hintId} className="muted download__hint">
        {rows.length} {rows.length === 1 ? 'line' : 'lines'}, exact values (not rounded), made in your browser. File: {fileName}
      </p>
    </div>
  );
}

/**
 * Scrollable box for a data table. When the table is wider than the screen, a shadow
 * appears on the side that can still scroll and a hint says so (baseline defect A8).
 */
export function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const hintId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflow(el.scrollWidth > el.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const table = el.querySelector('table');
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="table-box">
      <div
        ref={ref}
        className={`table-wrap${overflow ? ' is-scrollable' : ''}`}
        role="region"
        aria-label={label}
        aria-describedby={overflow ? hintId : undefined}
        tabIndex={0}
      >
        {children}
      </div>
      {overflow && (
        <p id={hintId} className="table-box__hint">
          Scroll sideways to see every column.
        </p>
      )}
    </div>
  );
}

/** Shown wherever a difference is displayed next to two rounded figures. */
export const ROUNDING_NOTE =
  'Differences are computed from unrounded values, so they can differ by 0.1 from the difference of the rounded figures.';

export function RoundingNote() {
  return <p className="rounding-note">{ROUNDING_NOTE}</p>;
}
