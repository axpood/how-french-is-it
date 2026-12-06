import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ROUTES, hrefFor } from './router';
import { OECD_ATTRIBUTION, REPO_URL } from '../lib/site';

export const HOME_TITLE = 'How French Is It? – Where the value of what France buys is made';

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Escape closes the mobile menu and returns focus to the Menu button.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const firstRender = useRef(true);

  // On every route change after the first: close the menu, scroll up and move focus to the page title.
  useEffect(() => {
    const route = ROUTES.find((r) => r.path === path);
    if (!route) document.title = 'Page not found · How French Is It?';
    else document.title = route.path === '/' ? HOME_TITLE : `${route.title} · How French Is It?`;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const home = ROUTES[0].description;
    if (meta) meta.content = route ? route.description : home;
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
              ref={toggleRef}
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
            {OECD_ATTRIBUTION} Data licence:{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            .
          </p>
          <p>Code licence: MIT. No cookies, no tracking, no data about you is stored.</p>
          <ul className="footer-links">
            <li>
              <a href={REPO_URL} rel="noopener noreferrer">
                Source code on GitHub
              </a>
            </li>
            <li>
              <a href={hrefFor('/sources')}>Sources</a>
            </li>
            <li>
              <a href={hrefFor('/method')}>Method</a>
            </li>
            <li>
              <a href={hrefFor('/limitations')}>Limitations</a>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}
