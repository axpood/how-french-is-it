import { useEffect, useId, useRef, useState } from 'react';
import { useData } from '../components/DataContext';
import { HBarChart } from '../components/HBarChart';
import { Swatch, safeId } from '../components/Patterns';
import { hrefFor } from '../components/router';
import { DataErrorMessage } from '../components/ui';
import { formatInteger, formatPercent } from '../lib/format';
import {
  bestAndWorst,
  finalScore,
  gapFeedback,
  questionPoints,
  QUIZ_COUNTRY,
  QUIZ_SECTORS,
  QUIZ_YEAR,
  type QuestionResult,
} from '../lib/quiz';
import { quizExplanation, sectorPhrase } from '../lib/text';

type Phase = 'question' | 'revealed' | 'done';

const START_VALUE = 50;
const GUESS_STYLE = { fill: '#F2B134', pattern: 'solid' as const };

export function QuizPage() {
  const { api, dataset, styles } = useData();
  const [index, setIndex] = useState(0);
  const [estimate, setEstimate] = useState(START_VALUE);
  const [phase, setPhase] = useState<Phase>('question');
  const [results, setResults] = useState<QuestionResult[]>([]);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const scoreHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterRender = useRef<null | 'question' | 'result' | 'score'>(null);
  const sliderId = useId();
  const prefix = safeId(useId());

  useEffect(() => {
    const target = focusAfterRender.current;
    focusAfterRender.current = null;
    if (target === 'question') questionHeading.current?.focus();
    if (target === 'result') resultHeading.current?.focus();
    if (target === 'score') scoreHeading.current?.focus();
  }, [index, phase]);

  const total = QUIZ_SECTORS.length;

  if (phase === 'done') {
    const points = results.map((r) => r.points);
    const score = finalScore(points);
    const { best, worst } = bestAndWorst(results);
    const label = (id: string) => api.getSector(id).label;
    return (
      <div className="quiz">
        <header className="page-header">
          <h1 id="page-title" tabIndex={-1}>
            Guess first
          </h1>
        </header>
        <section className="card result-card" aria-labelledby="score-title">
          <h2 id="score-title" ref={scoreHeading} tabIndex={-1} className="score">
            Your score: <span className="score__value">{formatInteger(Math.round(score))}</span> / 100
          </h2>
          <p>
            Best estimated: <strong>{best.map((r) => label(r.sectorId)).join(', ')}</strong>. Least well estimated:{' '}
            <strong>{worst.map((r) => label(r.sectorId)).join(', ')}</strong>.
          </p>
          <div className="table-wrap" role="region" aria-label="Table: your answers" tabIndex={0}>
            <table className="data-table">
              <caption>Your answers, France, {QUIZ_YEAR}</caption>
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
                    Points
                  </th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.sectorId}>
                    <th scope="row">{label(r.sectorId)}</th>
                    <td className="num">{r.estimate}%</td>
                    <td className="num">{formatPercent(r.actual)}</td>
                    <td className="num">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            Each answer scores max(0, round(100 − 2.5 × gap in points)); the final score is the average. Nothing is saved.{' '}
            <a href={hrefFor('/method')}>How the score works</a>
          </p>
          <div className="actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                setResults([]);
                setIndex(0);
                setEstimate(START_VALUE);
                focusAfterRender.current = 'question';
                setPhase('question');
              }}
            >
              Play again
            </button>
            <a className="button button--secondary" href={hrefFor('/explorer')}>
              Explore the data
            </a>
          </div>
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
  const countryName = api.countryName(QUIZ_COUNTRY);
  const revealed = phase === 'revealed';
  const current = revealed ? results[results.length - 1] : null;
  const feedback = current ? gapFeedback(current.estimate, current.actual) : null;

  const reveal = () => {
    const points = questionPoints(estimate, actual);
    setResults((r) => [...r, { sectorId, estimate, actual, points }]);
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
    setEstimate(START_VALUE);
    setPhase('question');
  };

  return (
    <div className="quiz">
      <header className="page-header">
        <h1 id="page-title" tabIndex={-1}>
          Guess first
        </h1>
        <p className="page-header__intro">
          For each sector, guess what share of the value of what was bought in {countryName} in {QUIZ_YEAR} was added in{' '}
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
        <p className="muted small">OECD sector: {sector.description}</p>
        <p className="question__text">
          Of the value of {sectorPhrase(sectorId)} bought in {countryName} in {QUIZ_YEAR}, what share was added in {countryName}?
        </p>

        <div className="slider">
          <label htmlFor={sliderId} className="slider__label">
            Your guess
          </label>
          <output htmlFor={sliderId} className="slider__output" aria-hidden="true">
            {estimate}%
          </output>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={estimate}
            disabled={revealed}
            aria-valuetext={`${estimate}%`}
            onChange={(e) => setEstimate(Number(e.target.value))}
            className="slider__input"
            style={{ '--fill': `${estimate}%` } as React.CSSProperties}
          />
          <div className="slider__scale" aria-hidden="true">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>

        {!revealed && (
          <div className="actions">
            <button type="button" className="button button--primary" onClick={reveal}>
              Reveal
            </button>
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
          <p className="small muted">
            Largest 5 partner countries. The full breakdown, including the rest of the EU and the rest of the world, is in the{' '}
            <a href={hrefFor('/explorer')}>Explorer</a>.
          </p>
          <div className="actions">
            <button type="button" className="button button--primary" onClick={next}>
              {index + 1 >= total ? 'See my score' : 'Next question'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
