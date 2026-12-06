#!/usr/bin/env node
/** Renders public/og-image.png (1200 × 630) for social previews. Contains no data value. */
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = `<!doctype html><html><head><style>
  body{margin:0;width:1200px;height:630px;background:#F7F8FC;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#17365D;display:flex;align-items:center}
  .wrap{padding:0 90px;width:100%}
  .eyebrow{text-transform:uppercase;letter-spacing:.1em;font-weight:700;font-size:26px;color:#4A5B73;margin:0 0 18px}
  h1{font-size:96px;margin:0 0 22px;letter-spacing:-.02em}
  p{font-size:36px;margin:0 0 54px;max-width:960px;line-height:1.35}
  .bar{display:flex;height:56px;border-radius:12px;overflow:hidden;max-width:1020px}
  .bar span{display:block;height:100%;border-right:4px solid #F7F8FC}
</style></head><body><div class="wrap">
  <p class="eyebrow">Trade in value added · France</p>
  <h1>How French Is It?</h1>
  <p>Guess first, then see where the value of what France buys is really added.</p>
  <div class="bar" aria-hidden="true">
    <span style="flex:4;background:#1D4ED8"></span><span style="flex:2;background:#7E22CE"></span>
    <span style="flex:1.2;background:#047857"></span><span style="flex:1;background:#B91C1C"></span>
    <span style="flex:2;background:#64748B"></span><span style="flex:2;background:#57534E;border:none"></span>
  </div>
</div></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: resolve(ROOT, 'public/og-image.png') });
await browser.close();
console.log('Wrote public/og-image.png');
