import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ROUTES, hrefFor } from './router';

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const firstRender = useRef(true);

  // On every route change after the first: close the menu, scroll up and move focus to the page title.
  useEffect(() => {
    const route = ROUTES.find((r) => r.path === path);
    document.title = route && route.path !== '/' ? `${route.title} · How French Is It?` : 'How French Is It? – Where the value of what France buys is made';
    setMenuOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    const heading = document.getElementById('page-title');
    (heading ?? mainRef.current)?.focus();
  }, [path]);

  const skipToContent = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    mainRef.current?.focus();
    mainRef.current?.scrollIntoView?.();
  };

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToContent}>
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <a className="brand" href={hrefFor('/')} aria-label="How French Is It? – home">
            <span className="brand__mark" aria-hidden="true" />
            <span className="brand__name">How French Is It?</span>
          </a>
          <nav aria-label="Main" className="nav">
            <button
              type="button"
              className="nav__toggle"
              aria-expanded={menuOpen}
              aria-controls="nav-list"
              onClick={() => setMenuOpen((o) => !o)}
            >
              Menu
            </button>
            <ul id="nav-list" className={`nav__list${menuOpen ? ' is-open' : ''}`}>
              {ROUTES.map((r) => (
                <li key={r.path}>
                  <a href={hrefFor(r.path)} className="nav__link" aria-current={r.path === path ? 'page' : undefined}>
                    {r.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className="site-main">
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer__inner">
          <p>
            Data: OECD, Trade in Value Added (TiVA) 2026 edition, licensed under CC BY 4.0. Shares are calculated by this site from
            the OECD figures; the OECD does not endorse this site.
          </p>
          <p>
            No cookies, no tracking, no data about you is stored. <a href={hrefFor('/sources')}>Sources</a> ·{' '}
            <a href={hrefFor('/method')}>Method</a> · <a href={hrefFor('/limitations')}>Limitations</a>
          </p>
        </div>
      </footer>
    </>
  );
}
