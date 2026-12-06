import { useEffect, useId, useRef, useState } from 'react';
import { useData } from '../components/DataContext';
import { GuessSlider } from '../components/GuessSlider';
import { HBarChart } from '../components/HBarChart';
import { Swatch, safeId } from '../components/Patterns';
import { hrefFor } from '../components/router';
import { DataErrorMessage, RoundingNote, TableWrap } from '../components/ui';
import { formatInteger, formatNumber1, formatPercent } from '../lib/format';
import {
  bestAndWorst,
  estimateSummary,
  finalScore,
  gapFeedback,
  questionPoints,
  QUIZ_COUNTRY,
  QUIZ_SECTORS,
  QUIZ_YEAR,
  resultText,
  summarySentence,
  type QuestionResult,
} from '../lib/quiz';
import { siteUrl } from '../lib/site';
import { quizExplanation, sectorPhrase } from '../lib/text';

type Phase = 'question' | 'revealed' | 'done';
type CopyState = 'idle' | 'copied' | 'manual';

const GUESS_STYLE = { fill: '#F2B134', pattern: 'solid' as const };

/** "12.3 above", "4.0 below", "0.0" */
function gapLabel(estimate: number, actual: number): string {
  const gap = estimate - actual;
  const text = formatNumber1(Math.abs(gap));
  if (text === '0.0') return '0.0';
  return `${text} ${gap > 0 ? 'above' : 'below'}`;
}

export function QuizPage() {
  const { api, dataset, styles } = useData();
  const [index, setIndex] = useState(0);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('question');
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const scoreHeading = useRef<HTMLHeadingElement>(null);
  const manualCopy = useRef<HTMLTextAreaElement>(null);
  const focusAfterRender = useRef<null | 'question' | 'result' | 'score'>(null);
  const labelId = useId();
  const hintId = useId();
  const revealHintId = useId();
  const manualId = useId();
  const prefix = safeId(useId());

  useEffect(() => {
    const target = focusAfterRender.current;
    focusAfterRender.current = null;
    if (target === 'question') questionHeading.current?.focus();
    if (target === 'result') resultHeading.current?.focus();
    if (target === 'score') scoreHeading.current?.focus();
  }, [index, phase]);

  useEffect(() => {
    if (copyState === 'manual') {
      manualCopy.current?.focus();
      manualCopy.current?.select();
    }
  }, [copyState]);

  const total = QUIZ_SECTORS.length;
  const countryName = api.countryName(QUIZ_COUNTRY);

  const restart = () => {
    setResults([]);
    setIndex(0);
    setEstimate(null);
    setAnnouncement('');
    setCopyState('idle');
    focusAfterRender.current = 'question';
    setPhase('question');
  };

  if (phase === 'done') {
    const points = results.map((r) => r.points);
    const score = finalScore(points);
    const { best, worst } = bestAndWorst(results);
    const label = (id: string) => api.getSector(id).label;
    const bestNames = best.map((r) => label(r.sectorId));
    const worstNames = worst.map((r) => label(r.sectorId));
    const summary = summarySentence(estimateSummary(results), countryName);
    const shareText = resultText({ score, best: bestNames, worst: worstNames, url: siteUrl() });

    const copy = async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
        await navigator.clipboard.writeText(shareText);
        setCopyState('copied');
      } catch {
        setCopyState('manual');
      }
    };

    return (
      <div className="quiz">
        <header className="page-header">
          <h1 id="page-title" tabIndex={-1}>
            Quiz
          </h1>
        </header>
        <section className="card result-card" aria-labelledby="score-title">
          <h2 id="score-title" ref={scoreHeading} tabIndex={-1} className="score">
            Your score: <span className="score__value">{formatInteger(Math.round(score))}</span> / 100
          </h2>
          <dl className="score-facts">
            <div>
              <dt>Best estimated</dt>
              <dd>{bestNames.join(', ')}</dd>
            </div>
            <div>
              <dt>Least well estimated</dt>
              <dd>{worstNames.join(', ')}</dd>
            </div>
          </dl>
          <p className="reading">{summary}</p>
          <TableWrap label="Table: your answers">
            <table className="data-table">
              <caption>
                Your answers, {countryName}, {QUIZ_YEAR}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Sector</th>
                  <th scope="col" className="num">
                    Your guess
                  </th>
                  <th scope="col" className="num">
                    Official figure
                  </th>
                  <th scope="col" className="num">
                    Gap (points)
                  </th>
                  <th scope="col" className="num">
                    Score
                  </th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.sectorId}>
                    <th scope="row">{label(r.sectorId)}</th>
                    <td className="num">{r.estimate}%</td>
                    <td className="num">{formatPercent(r.actual)}</td>
                    <td className="num">{gapLabel(r.estimate, r.actual)}</td>
                    <td className="num">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <RoundingNote />
          <p className="small">
            “Above” means your guess was higher than the official figure. Each answer scores max(0, round(100 − 2.5 × gap in
            points)); the final score is the average. <a href={hrefFor('/method')}>How the score works</a>
          </p>

          <div className="actions">
            <button type="button" className="button button--primary" onClick={copy}>
              Copy my result
            </button>
            <button type="button" className="button button--secondary" onClick={restart}>
              Play again
            </button>
            <a className="button button--secondary" href={hrefFor('/explorer')}>
              See the data
            </a>
          </div>
          <p className="small muted" role="status">
            {copyState === 'copied' ? 'Your result was copied. Nothing was sent or saved.' : ''}
          </p>
          {copyState === 'manual' && (
            <div className="manual-copy">
              <label htmlFor={manualId} className="field__label">
                Copying is not available in this browser. Select the text below and copy it yourself.
              </label>
              <textarea id={manualId} ref={manualCopy} className="manual-copy__text" readOnly rows={5} value={shareText} />
            </div>
          )}
        </section>
      </div>
    );
  }

  const sectorId = QUIZ_SECTORS[index];
  let sector;
  let actual: number;
  try {
    sector = api.getSector(sectorId);
    actual = api.getShare(QUIZ_COUNTRY, sectorId, QUIZ_YEAR);
  } catch (error) {
    return <DataErrorMessage error={error} />;
  }
  const revealed = phase === 'revealed';
  const current = revealed ? results[results.length - 1] : null;
  const feedback = current ? gapFeedback(current.estimate, current.actual) : null;
  const canReveal = estimate !== null;

  const reveal = () => {
    if (estimate === null) return;
    const points = questionPoints(estimate, actual);
    setResults((r) => [...r, { sectorId, estimate, actual, points }]);
    setAnnouncement('');
    focusAfterRender.current = 'result';
    setPhase('revealed');
  };

  const next = () => {
    if (index + 1 >= total) {
      focusAfterRender.current = 'score';
      setPhase('done');
      return;
    }
    focusAfterRender.current = 'question';
    setIndex(index + 1);
    setEstimate(null);
    setAnnouncement('');
    setPhase('question');
  };

  return (
    <div className="quiz">
      <header className="page-header">
        <h1 id="page-title" tabIndex={-1}>
          Quiz
        </h1>
        <p className="page-header__intro">
          Guess first. For each sector, guess what share of the value of what was bought in {countryName} in {QUIZ_YEAR} was added in{' '}
          {countryName}. The rest was added in other countries.
        </p>
      </header>

      <div className="progress" aria-hidden="true">
        {QUIZ_SECTORS.map((id, i) => (
          <span key={id} className={`progress__dot${i < index || (i === index && revealed) ? ' is-done' : ''}${i === index ? ' is-current' : ''}`} />
        ))}
      </div>

      <section className="card question" aria-labelledby="question-title">
        <p className="eyebrow">
          Question {index + 1} of {total}
        </p>
        <h2 id="question-title" ref={questionHeading} tabIndex={-1}>
          {sector.label}
        </h2>
        <p className="muted">OECD sector: {sector.description}</p>
        <p className="question__text">
          Of the value of {sectorPhrase(sectorId)} bought in {countryName} in {QUIZ_YEAR}, what share was added in {countryName}?
        </p>

        <div className="guess">
          <div className="guess__head">
            <span id={labelId} className="slider__label">
              Your guess
            </span>
            <span className={`slider__output${canReveal ? '' : ' slider__output--empty'}`} aria-hidden="true">
              {canReveal ? `${estimate}%` : 'Not chosen'}
            </span>
          </div>
          <GuessSlider
            value={estimate}
            disabled={revealed}
            labelId={labelId}
            hintId={hintId}
            onChange={(v) => setEstimate(v)}
            onPointerCommit={(v) => setAnnouncement(`Your guess: ${v}%`)}
          />
          <div className="slider__scale" aria-hidden="true">
            <span>0%</span>
            <span>100%</span>
          </div>
          <p id={hintId} className="guess__hint">
            Press or drag on the bar, or use the arrow keys (Home for 0%, End for 100%).
          </p>
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
        </div>

        {!revealed && (
          <div className="actions actions--reveal">
            <button
              type="button"
              className="button button--primary"
              aria-disabled={canReveal ? undefined : 'true'}
              aria-describedby={canReveal ? undefined : revealHintId}
              onClick={reveal}
            >
              Reveal
            </button>
            {!canReveal && (
              <p id={revealHintId} className="actions__hint">
                Choose a value on the bar first.
              </p>
            )}
          </div>
        )}
      </section>

      {revealed && current && feedback && (
        <section className="card result-card" aria-labelledby="result-title">
          <h2 id="result-title" ref={resultHeading} tabIndex={-1}>
            Official figure: {formatPercent(current.actual)}
          </h2>
          <p className={`feedback ${feedback.close ? 'feedback--close' : 'feedback--off'}`}>
            <strong>{feedback.headline}.</strong> {feedback.detail} You score {current.points} points out of 100.
          </p>
          <RoundingNote />
          <div className="actions actions--next">
            <button type="button" className="button button--primary" onClick={next}>
              {index + 1 >= total ? 'See my score' : 'Next question'}
            </button>
          </div>
          <HBarChart
            label={`Your guess and the official figure for ${sector.label}`}
            rows={[
              { key: 'guess', label: 'Your guess', value: current.estimate, style: GUESS_STYLE, outline: '#17365D' },
              { key: QUIZ_COUNTRY, label: 'Official figure', value: current.actual, style: styles[QUIZ_COUNTRY] },
            ]}
          />
          <p className="explanation">{quizExplanation(dataset, QUIZ_COUNTRY, sectorId, QUIZ_YEAR).join(' ')}</p>
          <h3 id="partners-title">Where the rest of the value was added</h3>
          <ol className="partner-list" aria-labelledby="partners-title">
            {api.getTopPartners(QUIZ_COUNTRY, sectorId, QUIZ_YEAR).map((p) => (
              <li key={p.code}>
                <Swatch code={p.code} style={styles[p.code]} prefix={`${prefix}-${safeId(p.code)}`} />
                <span>{p.name}</span>
                <span className="partner-list__value">{formatPercent(p.share)}</span>
              </li>
            ))}
          </ol>
          <p className="muted">
            Largest 5 partner countries. The full breakdown, including the rest of the EU and the rest of the world, is in the{' '}
            <a href={hrefFor(`/explorer?country=${QUIZ_COUNTRY}&sector=${sectorId}&year=${QUIZ_YEAR}`)}>Explorer</a>.
          </p>
        </section>
      )}
    </div>
  );
}
