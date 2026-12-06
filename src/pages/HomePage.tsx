import { useData } from '../components/DataContext';
import { hrefFor } from '../components/router';
import { QUIZ_COUNTRY } from '../lib/quiz';
import { latestPublishedYear } from '../lib/findings';
import { homeStatistic } from '../lib/text';

export function HomePage() {
  const { dataset } = useData();
  const year = latestPublishedYear(dataset);
  const stat = homeStatistic(dataset, QUIZ_COUNTRY, year);
  return (
    <div className="home">
      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">Trade in value added · France</p>
        <h1 id="page-title" tabIndex={-1}>
          How French Is It?
        </h1>
        <p className="hero__lead">How much of the value of what France buys is French?</p>
        <div className="hero__actions">
          <a className="button button--primary" href={hrefFor('/quiz')}>
            Start the quiz
          </a>
          <a className="button button--secondary" href={hrefFor('/overview')}>
            See the data
          </a>
        </div>
      </section>

      <section className="card stat-card" aria-labelledby="stat-title">
        <h2 id="stat-title" className="stat-card__title">
          One figure to start
        </h2>
        <p className="stat-card__figure">
          <span className="stat-card__value">{stat.value}</span> <span className="stat-card__text">{stat.text}</span>
        </p>
        <p className="muted stat-card__source">
          Source: {dataset.meta.source}, {dataset.meta.edition.split(' (')[0]}. The rest was added in other countries.
        </p>
      </section>

      <section aria-labelledby="how-title" className="section">
        <h2 id="how-title">How it works</h2>
        <ol className="steps">
          <li className="card step">
            <span className="step__num" aria-hidden="true">
              1
            </span>
            <h3>Guess</h3>
            <p>For each sector, choose on a bar the share of value you think is added in France.</p>
          </li>
          <li className="card step">
            <span className="step__num" aria-hidden="true">
              2
            </span>
            <h3>Reveal</h3>
            <p>Compare your guess with the OECD figure and see which countries added the rest.</p>
          </li>
          <li className="card step">
            <span className="step__num" aria-hidden="true">
              3
            </span>
            <h3>Explore</h3>
            <p>See every sector, other years, and the Netherlands and Germany for comparison.</p>
          </li>
        </ol>
      </section>

      <section aria-labelledby="mixup-title" className="section">
        <h2 id="mixup-title">Three things that are easy to mix up</h2>
        <div className="grid-3">
          <article className="card">
            <h3>The legal label</h3>
            <p>“Made in France” is a customs origin rule for a product. It is a yes-or-no answer.</p>
          </article>
          <article className="card card--highlight">
            <h3>The share of value added</h3>
            <p>
              The statistic shown on this site: what percentage of the value of a sector’s goods or services was produced in France,
              across the whole supply chain.
            </p>
          </article>
          <article className="card">
            <h3>Products made in France</h3>
            <p>A count of products assembled in France. A car assembled in France can still contain much foreign value.</p>
          </article>
        </div>
        <p>
          <a href={hrefFor('/method')}>Read how the figures are calculated</a>
        </p>
      </section>
    </div>
  );
}
