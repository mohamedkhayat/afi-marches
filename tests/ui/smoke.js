// UI smoke test against a running server (uv run uvicorn afi.api:app --port 8000, DB seeded with afi.seed).
// Run: node tests/ui/smoke.js [outdir]   (needs playwright-core; PW env var may point at it)
const { chromium } = require(process.env.PW || 'playwright-core')  // PW=path/to/playwright-core when it is not installed here;
const out = process.argv[2] || '/tmp', base = process.env.BASE || 'http://127.0.0.1:8000/';
const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch();
  const page = async (w, scheme = 'light') => {
    const p = await b.newPage({ viewport: { width: w, height: w < 600 ? 860 : 900 }, colorScheme: scheme });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
    await p.goto(base + '#portefeuille'); await p.waitForSelector('#pfmode');
    await p.waitForTimeout(300); return p;
  };
  const rows = p => p.$$eval('#tbody tr[data-ref]', r => r.map(x => x.dataset.ref));
  let p = await page(1440);
  await p.click('#pfmode [data-m=plan]'); await p.waitForSelector('.lot');  // v3: the list is the default, the plan a view
  assert(await p.$$eval('.lot', l => l.length) === 38, 'plan draws 38 real dossiers');
  assert(await p.$eval('#legend [data-s=late] .ct', e => e.textContent) === '16', 'late = 16');
  await p.screenshot({ path: `${out}/app-plan.png` });
  await p.click('#pfmode [data-m=table]');
  assert((await rows(p)).length === 15, 'table page 1 shows 15 rows');
  assert((await p.$eval('#pager .ct', e => e.textContent)) === '1–15 sur 38', 'pager count');
  await p.click('#pager [data-pg="3"]');
  assert((await rows(p)).length === 8, 'page 3 shows the last 8');
  await p.click('#legend [data-s=late]');
  assert((await p.$eval('#pager .ct', e => e.textContent)) === '1–15 sur 16', 'filter returns to page 1 (16 late)');
  await p.click('#legend [data-s=late]');
  await p.fill('#q', 'ao11/2026');
  assert((await rows(p)).join() === 'AO 11/2026', 'squashed ref search');
  await p.fill('#q', '');
  await p.click('#thead th[data-k=amt] button'); await p.click('#thead th[data-k=amt] button');
  assert((await rows(p))[0] === 'AO 01/2025', 'amount desc: AO 01/2025 first');
  await p.screenshot({ path: `${out}/app-table.png` });
  assert(p.errs.length === 0, 'no console errors: ' + p.errs.join(' | '));
  for (const [name, lang, scheme] of [['app-mobile', 'fr', 'light'], ['app-mobile-ar-dark', 'ar', 'dark']]) {
    p = await page(400, scheme);
    if (lang === 'ar') await p.click('#lang [data-lang=ar]');
    await p.click('#pfmode [data-m=table]'); await p.waitForTimeout(200);
    const [w, sw] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    assert(sw <= w, `${name}: no horizontal overflow (${w}/${sw})`);
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: false });
    assert(p.errs.length === 0, `${name}: no console errors ` + p.errs.join(' | '));
  }
  await b.close();
})();
