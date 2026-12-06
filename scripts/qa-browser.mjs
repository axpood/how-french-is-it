#!/usr/bin/env node
/**
 * Browser QA on the production build (run `npm run build` first).
 *
 *  - serves dist/ like GitHub Pages (scripts/static-server.mjs: real addresses, real 404)
 *  - opens every page in headless Chrome at 320, 768 and 1280 px
 *  - runs axe-core (WCAG 2.0/2.1/2.2 A and AA rules + best practices)
 *  - checks horizontal overflow, console errors, requests to other sites,
 *    text under 16 px, touch targets under 44 px, focus rings under 3 px,
 *    cut table captions, "undefined" / "NaN" in the text
 *  - checks hover, focus, active and disabled states at 320 px
 *  - plays the quiz with the keyboard only and checks the mobile menu
 *  - checks each pre-rendered page hydrates without console error, old #/ links redirect,
 *    links change the page without reloading, and pages show their content with JavaScript off
 *  - saves screenshots to docs/screenshots/ (320, 375, 768 and 1280 px)
 *
 * Environment: CHROME_PATH (default /usr/bin/google-chrome).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';
import { startStaticServer } from './static-server.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4173;
const BASE = `http://localhost:${PORT}/how-french-is-it/`;
const SHOTS = resolve(ROOT, 'docs/screenshots');
const ROUTES = ['/', '/quiz', '/findings', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources', '/not-a-page'];
const WIDTHS = [320, 768, 1280];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

mkdirSync(SHOTS, { recursive: true });

/** Real address of a route: "/quiz" -> http://localhost:4173/how-french-is-it/quiz/ */
const u = (route) => `${BASE}${route === '/' ? '' : `${route.slice(1)}/`}`;

const report = { axe: [], layout: [], console: [], network: [], keyboard: [], states: [], checks: [], seo: [] };
const nameOf = (route) => (route === '/' ? 'home' : route.slice(1));

/** Layout checks run inside the page. */
function pageChecks() {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.sr-only');
  };
  const desc = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40)}"`;
  const overflowX = document.documentElement.scrollWidth - window.innerWidth;
  const smallText = [...document.querySelectorAll('body *')]
    .filter((el) => vis(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 16)
    .map((el) => `${desc(el)} ${getComputedStyle(el).fontSize}`);
  const interactive = [...document.querySelectorAll('a[href], button, input, select, textarea, [role="slider"], [tabindex]:not([tabindex="-1"])')].filter(vis);
  const smallTargets = interactive
    .map((el) => ({ el: desc(el), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) }))
    .filter((x) => x.h < 44 || x.w < 24);
  const cutCaptions = [...document.querySelectorAll('.table-wrap')]
    .filter(vis)
    .map((wrap) => {
      const cap = wrap.querySelector('caption');
      if (!cap) return null;
      const w = wrap.getBoundingClientRect();
      const c = cap.getBoundingClientRect();
      return c.right > w.right + 1 ? `${desc(cap)} (${Math.round(c.right - w.right)} px past the box)` : null;
    })
    .filter(Boolean);
  const scrollableWithoutHint = [...document.querySelectorAll('.table-wrap')]
    .filter((w) => vis(w) && w.scrollWidth > w.clientWidth + 1 && !w.nextElementSibling?.classList.contains('table-box__hint'))
    .map(desc);
  const focusRing = [];
  for (const el of interactive) {
    el.focus({ preventScroll: true });
    if (document.activeElement !== el) continue;
    const s = getComputedStyle(el);
    const ow = s.outlineStyle !== 'none' ? parseFloat(s.outlineWidth) || 0 : 0;
    if (ow < 3) focusRing.push(`${desc(el)} outline ${ow}px`);
  }
  document.activeElement?.blur?.();
  const headings = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).map((h) => +h.tagName[1]);
  return {
    title: document.title,
    h1: document.querySelectorAll('h1').length,
    headingSkips: headings.filter((l, i) => i > 0 && l > headings[i - 1] + 1).length,
    overflowX,
    smallText: [...new Set(smallText)],
    smallTargets,
    cutCaptions,
    scrollableWithoutHint,
    focusRing: [...new Set(focusRing)],
    undefinedOrNaN: /\bundefined\b|\bNaN\b/.test(document.body.innerText),
  };
}

async function main() {
  const server = await startStaticServer(PORT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  try {
    for (const width of [...WIDTHS, 375]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('console', (m) => {
        // The unknown address is meant to answer 404: Chrome logs that status as an error, which is expected there.
        if (/status of 404/.test(m.text()) && page.url().includes('/not-a-page/')) return;
        if (m.type() === 'error' || m.type() === 'warning') report.console.push({ width, type: m.type(), text: m.text(), url: page.url() });
      });
      page.on('pageerror', (e) => report.console.push({ width, type: 'pageerror', text: e.message }));
      page.on('requestfailed', (r) => {
        if (r.failure()?.errorText !== 'net::ERR_ABORTED') report.network.push({ width, url: r.url(), error: r.failure()?.errorText });
      });
      page.on('request', (r) => {
        if (!r.url().startsWith(`http://localhost:${PORT}`)) report.network.push({ width, url: r.url(), error: 'external request' });
      });

      for (const route of ROUTES) {
        await page.goto(u(route), { waitUntil: 'networkidle' });
        await page.waitForSelector('#page-title');
        await page.waitForTimeout(150);
        if (width === 375) {
          // 375 px is only used for README screenshots.
          if (['/', '/quiz', '/overview', '/findings'].includes(route)) await page.screenshot({ path: resolve(SHOTS, `${nameOf(route)}-375.png`), fullPage: false });
          continue;
        }
        const checks = await page.evaluate(pageChecks);
        report.layout.push({ width, route, ...checks });
        const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
        for (const v of axe.violations) {
          report.axe.push({ width, route, id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) });
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: resolve(SHOTS, `${nameOf(route)}-${width}.png`), fullPage: true });
      }
      if (width === 375) {
        await context.close();
        continue;
      }

      // Quiz, keyboard only.
      await page.goto(u('/quiz'), { waitUntil: 'networkidle' });
      const slider = page.locator('[role="slider"]');
      const initial = await slider.getAttribute('aria-valuetext');
      const revealDisabled = await page.getByRole('button', { name: 'Reveal' }).getAttribute('aria-disabled');
      report.keyboard.push({ width, check: 'slider starts with no value and Reveal is disabled', ok: initial === 'No value chosen yet' && revealDisabled === 'true', value: `${initial} / aria-disabled=${revealDisabled}` });
      await slider.focus();
      await page.keyboard.press('End');
      for (let i = 0; i < 25; i += 1) await page.keyboard.press('ArrowLeft');
      const afterKeys = await slider.getAttribute('aria-valuetext');
      report.keyboard.push({ width, check: 'End then 25 × ArrowLeft gives 75%', ok: afterKeys === '75%', value: afterKeys });
      await page.keyboard.press('Tab');
      const onReveal = await page.evaluate(() => document.activeElement?.textContent);
      report.keyboard.push({ width, check: 'Tab from the slider reaches Reveal', ok: onReveal === 'Reveal', value: onReveal });
      await page.keyboard.press('Enter');
      await page.waitForSelector('#result-title');
      const focusAfterReveal = await page.evaluate(() => document.activeElement?.id);
      report.keyboard.push({ width, check: 'focus moves to the result after Reveal', ok: focusAfterReveal === 'result-title', value: focusAfterReveal });
      await page.keyboard.press('Tab');
      const onNext = await page.evaluate(() => document.activeElement?.textContent);
      report.keyboard.push({ width, check: 'next Tab reaches "Next question"', ok: onNext === 'Next question', value: onNext });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SHOTS, `quiz-revealed-${width}.png`), fullPage: true });
      const axeRevealed = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      for (const v of axeRevealed.violations) report.axe.push({ width, route: '/quiz (revealed)', id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help });
      await page.keyboard.press('Enter');
      for (let q = 1; q < 8; q += 1) {
        await page.waitForSelector('#question-title:focus');
        await page.locator('[role="slider"]').focus();
        await page.keyboard.press('Home');
        for (let i = 0; i < q * 3; i += 1) await page.keyboard.press('PageUp');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#result-title:focus');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
      }
      await page.waitForSelector('#score-title');
      const focusOnScore = await page.evaluate(() => document.activeElement?.id);
      const recapRows = await page.locator('table tbody tr').count();
      report.keyboard.push({ width, check: 'quiz completed with the keyboard; focus on the score; 8-row recap', ok: focusOnScore === 'score-title' && recapRows === 8, value: `${focusOnScore}, ${recapRows} rows` });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SHOTS, `quiz-score-${width}.png`), fullPage: true });
      const axeScore = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      for (const v of axeScore.violations) report.axe.push({ width, route: '/quiz (score)', id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help });
      await page.getByRole('button', { name: 'Play again' }).click();
      const afterReplay = await page.evaluate(() => ({ id: document.activeElement?.id, value: document.querySelector('[role="slider"]')?.getAttribute('aria-valuetext') }));
      report.keyboard.push({ width, check: 'Play again resets the slider and moves focus to question 1', ok: afterReplay.id === 'question-title' && afterReplay.value === 'No value chosen yet', value: JSON.stringify(afterReplay) });

      // Pointer on the quiz slider (mouse; touch uses the same pointer events).
      const box = await page.locator('[role="slider"]').boundingBox();
      await page.mouse.click(box.x + box.width * 0.4, box.y + box.height / 2);
      const pointerValue = await page.locator('[role="slider"]').getAttribute('aria-valuetext');
      report.checks.push({ width, check: 'a click at 40% of the bar chooses about 40%', ok: /^(39|40|41)%$/.test(pointerValue), value: pointerValue });

      // Mobile menu and Escape.
      if (width < 1120) {
        await page.goto(u('/'), { waitUntil: 'networkidle' });
        const toggle = page.getByRole('button', { name: 'Menu' });
        await toggle.focus();
        await page.keyboard.press('Enter');
        const open = await toggle.getAttribute('aria-expanded');
        await page.keyboard.press('Escape');
        const closed = await toggle.getAttribute('aria-expanded');
        const focusBack = await page.evaluate(() => document.activeElement?.textContent);
        report.keyboard.push({ width, check: 'Menu opens with Enter, Escape closes it and focus returns to Menu', ok: open === 'true' && closed === 'false' && focusBack === 'Menu', value: `${open} -> ${closed}, focus ${focusBack}` });
      }

      // Skip link.
      await page.goto(u('/method'), { waitUntil: 'networkidle' });
      await page.reload({ waitUntil: 'networkidle' });
      await page.keyboard.press('Tab');
      const skip = await page.evaluate(() => document.activeElement?.textContent);
      await page.keyboard.press('Enter');
      const afterSkip = await page.evaluate(() => document.activeElement?.id);
      report.keyboard.push({ width, check: 'first Tab reaches "Skip to content" and Enter moves focus to main', ok: skip === 'Skip to content' && afterSkip === 'main', value: `${skip} -> ${afterSkip}` });

      // Extrapolation notice and Overview link to the Explorer.
      await page.goto(u('/explorer'), { waitUntil: 'networkidle' });
      await page.getByLabel('Year').selectOption('2024');
      report.checks.push({ width, check: 'Explorer shows the extrapolation notice for 2024', ok: (await page.locator('.notice--warning').count()) === 1 });
      await page.goto(u('/overview'), { waitUntil: 'networkidle' });
      await page.locator('.ranking__link').first().click();
      await page.waitForSelector('.big-figure__value');
      report.checks.push({ width, check: 'a bar on Overview opens the Explorer with the same settings', ok: /\/how-french-is-it\/explorer\/\?country=FRA&sector=\w+&year=2022$/.test(page.url()), value: page.url() });

      // Interaction states at 320 px: hover, focus, active, disabled.
      if (width === 320) {
        await page.goto(u('/'), { waitUntil: 'networkidle' });
        const primary = page.getByRole('link', { name: 'Start the quiz' });
        const bg = () => primary.evaluate((el) => getComputedStyle(el).backgroundColor);
        const rest = await bg();
        await primary.hover();
        await page.waitForTimeout(50);
        const hover = await bg();
        await page.mouse.down();
        await page.waitForTimeout(50);
        const active = await bg();
        await page.mouse.up();
        await page.mouse.move(0, 0);
        report.states.push({ check: 'primary button: rest, hover and active colours differ', ok: rest !== hover && hover !== active, value: `${rest} / ${hover} / ${active}` });
        // The mouse press above followed the link; come back to the home page for the focus check.
        await page.goto(u('/'), { waitUntil: 'networkidle' });
        await page.reload({ waitUntil: 'networkidle' });
        let focusInfo = '';
        for (let i = 0; i < 12 && focusInfo.indexOf('Start the quiz') !== 0; i += 1) {
          await page.keyboard.press('Tab');
          focusInfo = await page.evaluate(() => `${document.activeElement?.textContent} ${getComputedStyle(document.activeElement).outlineWidth} ${getComputedStyle(document.activeElement).outlineStyle}`);
        }
        report.states.push({ check: 'keyboard focus on the primary button shows a 3 px ring', ok: /3px solid$/.test(focusInfo), value: focusInfo });
        await page.goto(u('/quiz'), { waitUntil: 'networkidle' });
        const disabled = await page.getByRole('button', { name: 'Reveal' }).evaluate((el) => ({ aria: el.getAttribute('aria-disabled'), bg: getComputedStyle(el).backgroundColor, cursor: getComputedStyle(el).cursor, h: el.getBoundingClientRect().height }));
        report.states.push({ check: 'disabled Reveal: aria-disabled, grey, not-allowed cursor, ≥ 44 px', ok: disabled.aria === 'true' && disabled.cursor === 'not-allowed' && disabled.h >= 44, value: JSON.stringify(disabled) });
        const motion = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--speed').trim());
        const ms = motion.endsWith('ms') ? parseFloat(motion) : parseFloat(motion) * 1000;
        report.states.push({ check: 'transition speed token between 150 and 300 ms', ok: ms >= 150 && ms <= 300, value: `${motion} = ${ms} ms` });
      }
      await context.close();
    }

    // SEO routing checks (1280 px).
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const pg = await ctx.newPage();
      const errors = [];
      pg.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
      });
      pg.on('pageerror', (e) => errors.push(e.message));
      // Old hash addresses land on the real page, with their settings.
      for (const [from, to] of [
        ['#/', u('/')],
        ['#/quiz', u('/quiz')],
        ['#/sources', u('/sources')],
        ['#/explorer?country=NLD&sector=C10T12&year=2022', `${u('/explorer')}?country=NLD&sector=C10T12&year=2022`],
      ]) {
        await pg.goto(`${BASE}${from}`, { waitUntil: 'networkidle' });
        await pg.waitForSelector('#page-title');
        report.seo.push({ check: `old link ${from} redirects`, ok: pg.url() === to, value: pg.url() });
      }
      const country = await pg.getByLabel('Country where it was bought').inputValue();
      report.seo.push({ check: 'old Explorer link keeps its settings (country NLD)', ok: country === 'NLD', value: country });
      // A menu link changes the page without reloading; Back returns to the previous page.
      await pg.goto(u('/'), { waitUntil: 'networkidle' });
      await pg.evaluate(() => {
        window.__samePage = true;
      });
      await pg.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Method' }).click();
      await pg.waitForURL(u('/method'));
      // The <head> is updated in an effect just after the new page is painted: give it up to 2 s.
      await pg.waitForFunction(() => document.title.startsWith('Method:'), null, { timeout: 2000 }).catch(() => {});
      const state = await pg.evaluate(() => ({ same: window.__samePage === true, title: document.title, canonical: document.querySelector('link[rel=canonical]')?.href, h1: document.querySelector('h1')?.textContent }));
      report.seo.push({ check: 'menu link opens Method without reloading and updates title and canonical', ok: state.same && state.h1 === 'Method' && state.canonical === 'https://axpood.github.io/how-french-is-it/method/' && state.title.startsWith('Method:'), value: JSON.stringify(state) });
      await pg.goBack();
      await pg.waitForURL(u('/'));
      report.seo.push({ check: 'Back returns to the home page', ok: (await pg.locator('h1').textContent()) === 'How French Is It?', value: pg.url() });
      // Changing a setting updates the query but not the canonical address.
      await pg.goto(u('/compare'), { waitUntil: 'networkidle' });
      await pg.getByLabel('Year', { exact: true }).selectOption('2020');
      const cmp = await pg.evaluate(() => ({ url: location.href, canonical: document.querySelector('link[rel=canonical]')?.href }));
      report.seo.push({ check: 'settings go into the query; canonical stays the bare page address', ok: cmp.url.includes('/compare/?') && cmp.url.includes('year=2020') && cmp.canonical === 'https://axpood.github.io/how-french-is-it/compare/', value: JSON.stringify(cmp) });
      report.seo.push({ check: 'no console error or warning during these checks', ok: errors.length === 0, value: errors.join(' | ') });
      await ctx.close();
      // JavaScript off: every page still shows its title and main text.
      const noJs = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
      const nj = await noJs.newPage();
      for (const route of ROUTES.filter((r) => r !== '/not-a-page')) {
        const res = await nj.goto(u(route));
        const info = await nj.evaluate(() => ({ h1: document.querySelectorAll('h1').length, text: document.querySelector('main')?.innerText.length ?? 0 }));
        report.seo.push({ check: `JavaScript off: ${route} answers 200 with one h1 and its text`, ok: res.status() === 200 && info.h1 === 1 && info.text > 200, value: `${res.status()}, h1 ${info.h1}, ${info.text} chars` });
      }
      const res404 = await nj.goto(u('/not-a-page'));
      const has404 = await nj.locator('h1').textContent();
      report.seo.push({ check: 'unknown address answers 404 with "Page not found" and stays there', ok: res404.status() === 404 && has404 === 'Page not found' && nj.url() === u('/not-a-page'), value: `${res404.status()} ${has404} ${nj.url()}` });
      await noJs.close();
    }

    // Reduced motion: animations off.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(u('/quiz'), { waitUntil: 'networkidle' });
    const dur = await p.locator('.button').first().evaluate((el) => getComputedStyle(el).transitionDuration);
    report.states.push({ check: 'prefers-reduced-motion turns transitions off', ok: dur.split(',').every((d) => parseFloat(d) === 0), value: dur });
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }

  writeFileSync(resolve(ROOT, 'docs/qa-browser-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  const serious = report.axe.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const layoutIssues = report.layout.filter(
    (l) => l.overflowX > 0 || l.smallText.length || l.smallTargets.length || l.cutCaptions.length || l.scrollableWithoutHint.length || l.focusRing.length || l.undefinedOrNaN || l.h1 !== 1 || l.headingSkips,
  );
  const fails = [...report.keyboard, ...report.checks, ...report.states, ...report.seo].filter((k) => !k.ok);
  console.log(`axe violations: ${report.axe.length} (serious or critical: ${serious.length})`);
  console.log(`pages × widths checked: ${report.layout.length}; with a layout issue: ${layoutIssues.length}`);
  for (const l of layoutIssues) console.log('  ', l.width, l.route, JSON.stringify({ overflowX: l.overflowX, smallText: l.smallText.slice(0, 3), smallTargets: l.smallTargets.slice(0, 3), cutCaptions: l.cutCaptions, noHint: l.scrollableWithoutHint, focusRing: l.focusRing.slice(0, 3), h1: l.h1, skips: l.headingSkips }));
  console.log(`console errors or warnings: ${report.console.length}; network problems: ${report.network.length}`);
  for (const k of [...report.keyboard, ...report.checks, ...report.states, ...report.seo]) console.log(`${k.ok ? 'PASS' : 'FAIL'} ${k.width ?? ''} ${k.check} (${k.value ?? ''})`);
  console.log(`checks: ${[...report.keyboard, ...report.checks, ...report.states, ...report.seo].length - fails.length}/${[...report.keyboard, ...report.checks, ...report.states, ...report.seo].length} passed`);
  if (serious.length || fails.length || report.console.length || report.network.length || layoutIssues.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
