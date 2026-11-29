import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ctx, Icon, api, translate } from './lib.jsx';
import { LOGO } from './logo.js';
import Portfolio from './pages/Portfolio.jsx';
import Dossier from './pages/Dossier.jsx';
import Execution from './pages/Execution.jsx';
import Passation from './pages/Passation.jsx';
import Dg from './pages/Dg.jsx';
import Import from './pages/Import.jsx';
import Referentiel from './pages/Referentiel.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Plan from './pages/Plan.jsx';
import Veille from './pages/Veille.jsx';
import Bibliotheque from './pages/Bibliotheque.jsx';
import AgentDrawer from './components/AgentDrawer.jsx';
import Chat from './components/Chat.jsx';
import { useLive } from './live.js';
import Bell from './components/Bell.jsx';

const store = (k, v) => { try { v === undefined ? null : localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const route = () => location.hash.slice(1) || 'tableau';
const DEMO_REF = 'AO 11/2026';

export default function App() {
  const [lang, setLang] = useState(store('afi-lang') === 'ar' ? 'ar' : 'fr');
  const [role, setRole] = useState('chg');
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || (mqDark.matches ? 'dark' : 'light'));
  const [hash, setHash] = useState(route());
  const [pf, setPf] = useState(null);
  const [err, setErr] = useState(null);

  const reload = useCallback(() => api('/api/portfolio').then(p => { setPf(p); setErr(null); }).catch(e => setErr(e.message)), []);
  const [toast, setToast] = useState(null);
  // module 29: every write anywhere refetches the portfolio, pages refetch their own data, owners see a toast
  const live = useLive(ev => {
    reload();
    dispatchEvent(new CustomEvent('afi-live', { detail: ev }));
    const text = lang === 'ar' ? ev.summary_ar : ev.summary_fr;
    if (text && text !== 'Mise à jour' && text !== 'تحديث') setToast(text);
  });
  useEffect(() => { if (!toast) return undefined; const h = setTimeout(() => setToast(null), 4000); return () => clearTimeout(h); }, [toast]);
  const hhmm = d => (d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '');
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    const on = () => { setHash(route()); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; store('afi-lang', lang);
  }, [lang]);
  const toggleTheme = () => { const v = theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = v; store('afi-theme', v); setTheme(v); };

  const ctx = useMemo(() => {
    const t = (k, v) => translate(lang, k, v);
    const relD = d => (d < 0 ? `+${-d}${lang === 'ar' ? ' ي' : ' j'}` : d === 0 ? t('today') : t('in_d', { n: d }));
    const today = pf ? new Date(`${pf.today}T00:00:00`) : new Date();
    // the server's date as is: toISOString() would shift a local midnight to the previous day east of UTC
    const todayIso = pf?.today ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const go = h => { location.hash = h; };
    return { lang, t, relD, today, todayIso, role, pf, reload, go };
  }, [lang, role, pf, reload]);
  const { t } = ctx;

  const demoId = pf?.items.find(i => i.ref === DEMO_REF)?.id;
  const [view, arg] = hash.split('/');
  // the AO 11 / M-04 shortcuts were prototype demo tabs: dossiers open from the plan and the DG page
  // v2: the Tableau de bord is the home page; the « plan de lotissement » board stays under Portefeuille (#plan)
  const nav = [['tableau', 'table', t('nav_home')], ['plan', 'plan', t('nav_plan')], ['plan-previsionnel', 'sheet', t('nav_planp')],
    ['passation', 'edit', t('nav_pass')], ['execution', 'scale', t('nav_exec')],
    ['dg', 'shield', t('nav_dg')], ['import', 'sheet', t('nav_import')], ['referentiel', 'file', t('nav_delais')], ['bibliotheque', 'book', t('nav_biblio')], ['veille', 'search', t('nav_veille')]];
  const here = view === 'm04' ? 'execution' : view === 'ao11' ? 'dossier' : view;

  let page;
  if (view === 'dossier' && arg && arg !== 'undefined') page = <Dossier key={arg} id={+arg} />;
  else if (view === 'dossier' || view === 'ao11') page = demoId ? <Dossier key={demoId} id={demoId} /> : null;
  else if (view === 'plan-previsionnel') page = <Plan key={arg || 'plan'} prefillRef={arg ? decodeURIComponent(arg) : ''} />;
  else page = { tableau: <Dashboard />, m04: <Execution />, execution: <Execution />, passation: <Passation />, dg: <Dg />, import: <Import />, referentiel: <Referentiel />, veille: <Veille />, bibliotheque: <Bibliotheque />, assistant: <div className="assistant-page"><Chat full /></div> }[view] ?? <Portfolio />;

  return (
    <Ctx.Provider value={ctx}>
      <header className="top">
        <a className="brand" href="#tableau" aria-label="AFI Marchés, accueil">
          <i className="logo"><img src={LOGO} alt="" width="45" height="42" /></i>
          <span>{t('brand_sub')}</span><em className="demo">{t('demo')}</em>
        </a>
        <nav aria-label="Principal">
          {nav.map(([h, icon, label]) => (
            <a key={h} href={`#${h}`} aria-current={h === here ? 'page' : undefined}><Icon name={icon} /><span>{label}</span></a>))}
        </nav>
        <div className="r">
          <div className="seg" role="group" aria-label="Vue">
            {['chg', 'dg'].map(r => <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}>{t(`role_${r}`)}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Langue" id="lang">
            <button type="button" data-lang="fr" aria-pressed={lang === 'fr'} onClick={() => setLang('fr')}>FR</button>
            <button type="button" data-lang="ar" aria-pressed={lang === 'ar'} lang="ar" onClick={() => setLang('ar')}>ع</button>
          </div>
          <Bell />
          <button type="button" className="tbtn" onClick={toggleTheme} aria-label={t(theme === 'dark' ? 'theme_l' : 'theme_d')} title={t(theme === 'dark' ? 'theme_l' : 'theme_d')}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <span className={`live ${live.live ? 'on' : 'off'}`} title={live.last ? t('live_upd', { h: hhmm(live.last) }) : ''}>
            <i />{t(live.live ? 'live_on' : 'live_off')}
          </span>
          <span className="who"><i>{role === 'dg' ? 'DG' : 'SB'}</i><span>{t(role === 'dg' ? 'user_dg' : 'user_chg')}</span></span>
        </div>
      </header>
      <main>
        {!live.live && live.everConnected && <div className="dz"><div className="disc"><Icon name="info" /><span>{t('live_banner', { h: hhmm(live.last) })}</span></div></div>}
        {err && <div className="dz"><div className="disc"><Icon name="info" /><span>{t('load_err')} ({err})</span></div></div>}
        <section className="on" data-view={view}>{page}</section>
      </main>
      {view !== 'assistant' && <AgentDrawer />}
      <div className={`toast${toast ? ' on' : ''}`} role="status" aria-live="polite">{toast}</div>
    </Ctx.Provider>
  );
}
