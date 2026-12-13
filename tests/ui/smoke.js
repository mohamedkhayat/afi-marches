// UI smoke test against a running server (uv run uvicorn afi.api:app --port 8000, DB seeded with afi.seed).
// Run: node tests/ui/smoke.js [outdir]   (needs playwright-core; PW may point at it, CHROME at a Chromium executable)
const { chromium } = require(process.env.PW || 'playwright-core');
const out = process.argv[2] || '/tmp', base = process.env.BASE || 'http://127.0.0.1:8000/';
const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const page = async (w, scheme = 'light', lang = 'fr', hash = 'portefeuille') => {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 600 ? 860 : 900 }, colorScheme: scheme });
    await ctx.addInitScript(([l, s]) => { localStorage.setItem('afi-lang', l); localStorage.setItem('afi-theme', s); }, [lang, scheme]);
    const p = await ctx.newPage();
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && p.errs.push(m.text()));
    await p.goto(`${base}#${hash}`); await p.waitForSelector('#pfmode, main h1');
    await p.waitForTimeout(400); return p;
  };
  const rows = p => p.$$eval('#tbody tr[data-ref]', r => r.map(x => x.dataset.ref));
  const pager = p => p.$eval('#pager .ct', e => e.textContent);
  let p = await page(1440);
  await p.click('#pfmode [data-m=plan]'); await p.waitForSelector('.lot');
  assert(await p.$$eval('.lot', l => l.length) === 38, 'plan draws 38 real dossiers');
  await p.screenshot({ path: `${out}/app-plan.png` });
  await p.click('#pfmode [data-m=table]'); await p.waitForSelector('#tbody tr[data-ref]');
  assert((await rows(p)).length === 15, 'table page 1 shows 15 rows');
  assert(await pager(p) === '1–15 sur 38', 'pager count');
  await p.click('#pager [data-pg="3"]');
  assert((await rows(p)).length === 8, 'page 3 shows the last 8');
  const late = +(await p.$eval('#legend [data-s=late] .ct', e => e.textContent));
  await p.click('#legend [data-s=late]');
  assert(await pager(p) === `1–${Math.min(15, late)} sur ${late}`, `state filter returns to page 1 (${late} late)`);
  await p.click('#legend [data-s=late]');
  await p.fill('#q', 'ao11/2026');
  assert((await rows(p)).join() === 'AO 11/2026', 'squashed ref search');
  await p.fill('#q', '');
  await p.click('#thead th[data-k=amt] button');
  if ((await rows(p))[0] !== 'AO 01/2025') await p.click('#thead th[data-k=amt] button');
  assert((await rows(p))[0] === 'AO 01/2025', 'amount desc: AO 01/2025 first');
  await p.screenshot({ path: `${out}/app-table.png` });
  await p.goto(`${base}#dossier/11`); await p.waitForSelector('main h1'); await p.waitForTimeout(400);
  assert((await p.$eval('main h1', e => e.textContent)).includes('AO 11/2026'), 'dossier page opens');
  await p.goto(`${base}#tableau`); await p.waitForSelector('main h1'); await p.waitForTimeout(600);
  assert(await p.$$eval('.recharts-surface', s => s.length) >= 3, 'dashboard draws its charts');
  assert(p.errs.length === 0, 'no console errors: ' + p.errs.join(' | '));
  for (const [name, lang, scheme, hash] of [['app-mobile', 'fr', 'light', 'portefeuille'], ['app-mobile-ar-dark', 'ar', 'dark', 'portefeuille'], ['app-mobile-dossier', 'fr', 'light', 'dossier/11']]) {
    p = await page(400, scheme, lang, hash); await p.waitForTimeout(300);
    const [w, sw] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    assert(sw <= w, `${name}: no horizontal overflow (${w}/${sw})`);
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: false });
    assert(p.errs.length === 0, `${name}: no console errors ` + p.errs.join(' | '));
  }
  await b.close();
})();
