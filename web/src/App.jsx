import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ctx, Icon, api, translate } from './lib.jsx';
import { LOGO } from './logo.js';
import Portfolio from './pages/Portfolio.jsx';
import Dossier from './pages/Dossier.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Planification from './pages/Planification.jsx';
import Ressources from './pages/Ressources.jsx';
import AgentDrawer, { openAgent } from './components/AgentDrawer.jsx';
import { useLive } from './live.js';
import Bell from './components/Bell.jsx';

const store = (k, v) => { try { v === undefined ? null : localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const DEMO_REF = 'AO 11/2026';

// v3: four pages. Every older link still lands where its content now lives.
const MOVED = {
  plan: 'portefeuille', passation: 'planification/preparer', 'plan-previsionnel': 'planification/plan',
  referentiel: 'ressources/delais', bibliotheque: 'ressources/bibliotheque', veille: 'ressources/veille', import: 'ressources/import',
};
function canonical(raw, items) {
  const [view, ...rest] = raw.split('/');
  if (!raw) return { to: 'tableau' };
  if (view === 'dg') return { to: 'tableau', role: 'dg' };
  if (view === 'assistant') return { to: 'tableau', agent: true };
  if (view === 'plan-previsionnel' && rest[0]) return { to: `planification/preparer/${rest.join('/')}` };
  if (MOVED[view]) return { to: MOVED[view] };
  if (view === 'ao11' || (view === 'dossier' && (!rest[0] || rest[0] === 'undefined'))) {
    const id = items?.find(i => i.ref === DEMO_REF)?.id;
    return items ? { to: id ? `dossier/${id}` : 'portefeuille' } : null;
  }
  if (view === 'execution' || view === 'm04') {  // the old hardcoded M-04 example: a dossier in execution, else the list
    const x = items?.find(i => i.phase === 5);
    return items ? { to: x ? `dossier/${x.id}/execution` : 'portefeuille' } : null;
  }
  return { to: raw };
}

export default function App() {
  const [lang, setLang] = useState(store('afi-lang') === 'ar' ? 'ar' : 'fr');
  const [role, setRole] = useState('chg');
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || (mqDark.matches ? 'dark' : 'light'));
  const [raw, setRaw] = useState(location.hash.slice(1));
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
    // a new page starts at the top; switching tabs inside the same page or dossier keeps the scroll position
    const page = h => h.split('/').slice(0, 2).join('/');
    let last = location.hash.slice(1);
    const on = () => { const next = location.hash.slice(1); if (page(next) !== page(last)) window.scrollTo(0, 0); last = next; setRaw(next); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  // old links: rewrite the address in place (no extra history entry), then render the new page
  const resolved = canonical(raw, pf?.items);
  useEffect(() => {
    if (!resolved) return;
    if (resolved.role) setRole(resolved.role);
    if (resolved.agent) setTimeout(() => openAgent());
    if (resolved.to !== raw) { history.replaceState(null, '', `#${resolved.to}`); setRaw(resolved.to); }
  }, [resolved?.to, raw]);  // eslint-disable-line react-hooks/exhaustive-deps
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
    return { lang, t, relD, today, todayIso, role, setRole, pf, reload, go };
  }, [lang, role, pf, reload]);
  const { t } = ctx;

  const [view, arg, sub] = (resolved?.to ?? raw).split('/');
  const nav = [['tableau', 'home', t('nav_home'), t('nav_home_s')], ['planification', 'calendar', t('nav_planif'), t('nav_planif_s')],
    ['portefeuille', 'folder', t('nav_plan'), t('nav_plan_s')], ['ressources', 'book', t('nav_res'), t('nav_res')]];
  const here = view === 'dossier' ? 'portefeuille' : view;

  let page = null;
  if (!resolved) page = <div className="dz"><p className="muted">{t('loading')}</p></div>;
  else if (view === 'dossier' && arg) page = <Dossier key={arg} id={+arg} tab={sub || 'suivi'} />;
  else if (view === 'planification') page = <Planification tab={arg || 'plan'} prefillRef={sub ? decodeURIComponent(sub) : ''} />;
  else if (view === 'ressources') page = <Ressources tab={arg || 'bibliotheque'} />;
  else if (view === 'portefeuille') page = <Portfolio />;
  else page = <Dashboard />;

  return (
    <Ctx.Provider value={ctx}>
      <div className="shell">
      <a className="skip" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>{t('skip')}</a>
      <aside className="sidenav" aria-label={t('nav_aria')}>
        <a className="sn-brand" href="#tableau" aria-label="AFI Marchés, accueil" title={t('demo')}>
          <i className="logo"><img src={LOGO} alt="" width="45" height="42" /></i>
          <span className="sn-name"><b>AFI Marchés</b><small>{t('brand_sub')}</small></span>
        </a>
        <nav className="sn-nav" aria-label="Principal">
          {nav.map(([h, icon, label, short]) => (
            <a key={h} href={`#${h}`} aria-label={label} title={label} aria-current={h === here ? 'page' : undefined}>
              <Icon name={icon} /><span className="nl">{label}</span><span className="ns" aria-hidden="true">{short}</span></a>))}
        </nav>
        <button type="button" className="sn-amine" onClick={openAgent} aria-haspopup="true" title={t('ask_amine')}>
          <span className="sn-amine-av" aria-hidden="true"><Icon name="spark" /></span>
          <span className="sn-amine-t"><b>{lang === 'ar' ? 'أمين' : 'Amine'}</b><small>{t('amine_sub')}</small></span>
        </button>
        <div className="sn-foot">
          <div className="sn-tools">
            <Bell />
            <button type="button" className="tbtn" onClick={toggleTheme} aria-label={t(theme === 'dark' ? 'theme_l' : 'theme_d')} title={t(theme === 'dark' ? 'theme_l' : 'theme_d')}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <div className="seg" role="group" aria-label="Langue" id="lang">
              <button type="button" data-lang="fr" aria-pressed={lang === 'fr'} onClick={() => setLang('fr')}>FR</button>
              <button type="button" data-lang="ar" aria-pressed={lang === 'ar'} lang="ar" onClick={() => setLang('ar')}>ع</button>
            </div>
          </div>
          <div className="sn-user">
            <span className="who"><i>{role === 'dg' ? 'DG' : 'SB'}</i><span><b>{t(role === 'dg' ? 'user_dg' : 'user_chg')}</b>
              <small className={`live ${live.live ? 'on' : 'off'}`} role="status" title={live.last ? t('live_upd', { h: hhmm(live.last) }) : ''}>
                <i /><span className="lt">{t(live.live ? 'live_on' : 'live_off')}</span></small></span></span>
            <div className="seg" role="group" aria-label={t('view_aria')}>
              {['chg', 'dg'].map(r => <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}>{t(`role_${r}`)}</button>)}
            </div>
          </div>
        </div>
      </aside>
      <main id="main-content" tabIndex="-1">
        {!live.live && live.everConnected && <div className="dz"><div className="disc"><Icon name="info" /><span>{t('live_banner', { h: hhmm(live.last) })}</span></div></div>}
        {err && <div className="dz"><div className="disc"><Icon name="info" /><span>{t('load_err')} ({err})</span></div></div>}
        <section className="on" data-view={view}>{page}</section>
      </main>
      <AgentDrawer dossierRef={view === 'dossier' ? pf?.items.find(i => i.id === +arg)?.ref ?? null : null} />
      </div>
      <div className={`toast${toast ? ' on' : ''}`} role="status" aria-live="polite">{toast}</div>
    </Ctx.Provider>
  );
}
