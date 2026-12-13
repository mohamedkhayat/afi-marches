// AFI Marchés (v5, shadcn): sidebar shell, ⌘K palette, live refresh, Amine docked on demand.
// Hash routes: tableau · portefeuille · dossier/{id}/{tab} · echeances · planification/{plan|preparer} ·
// ressources/{bibliotheque|delais|veille|import} · administration. Older links land where their content now lives.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Direction } from 'radix-ui';
import { toast } from 'sonner';
import { Ctx, api, translate } from '@/lib.jsx';
import { useLive } from '@/live.js';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { AppSidebar, NAV } from '@/components/app-sidebar.jsx';
import { CommandMenu } from '@/components/command-menu.jsx';
import { SiteHeader, ErrorAlert } from '@/components/page.jsx';
import { Amine, openAgent } from '@/components/amine.jsx';
import Dashboard from '@/pages/Dashboard.jsx';
import Portefeuille from '@/pages/Portefeuille.jsx';
import Dossier from '@/pages/Dossier.jsx';
import Echeances from '@/pages/Echeances.jsx';
import Planification from '@/pages/Planification.jsx';
import Ressources from '@/pages/Ressources.jsx';
import Modeles from './pages/Modeles.jsx';
import Administration from '@/pages/Administration.jsx';

const store = (k, v) => { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const DEMO_REF = 'AO 11/2026';

const MOVED = {
  plan: 'portefeuille', passation: 'planification/preparer', 'plan-previsionnel': 'planification/plan',
  referentiel: 'ressources/delais', bibliotheque: 'ressources/bibliotheque', veille: 'ressources/veille', import: 'ressources/import',
  alarmes: 'administration',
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
  if (view === 'execution' || view === 'm04') {
    const x = items?.find(i => i.phase === 5);
    return items ? { to: x ? `dossier/${x.id}/execution` : 'portefeuille' } : null;
  }
  return { to: raw };
}

export default function App() {
  const [lang, setLang] = useState(store('afi-lang') === 'ar' ? 'ar' : 'fr');
  const [role, setRole] = useState('chg');
  const [theme, setTheme] = useState(store('afi-theme') || (mqDark.matches ? 'dark' : 'light'));
  const [raw, setRaw] = useState(location.hash.slice(1));
  const [pf, setPf] = useState(null);
  const [err, setErr] = useState(null);
  const [cmd, setCmd] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);

  const reload = useCallback(() => api('/api/portfolio').then(p => { setPf(p); setErr(null); }).catch(e => setErr(e.message)), []);
  const live = useLive(ev => {
    reload();
    dispatchEvent(new CustomEvent('afi-live', { detail: ev }));
    const text = lang === 'ar' ? ev.summary_ar : ev.summary_fr;
    if (text && text !== 'Mise à jour' && text !== 'تحديث') toast(text);
  });
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    const page = h => h.split('/').slice(0, 2).join('/');
    let last = location.hash.slice(1);
    const on = () => { const next = location.hash.slice(1); if (page(next) !== page(last)) document.getElementById('main-content')?.scrollTo?.(0, 0); window.scrollTo(0, 0); last = next; setRaw(next); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const resolved = canonical(raw, pf?.items);
  useEffect(() => {
    if (!resolved) return;
    if (resolved.role) setRole(resolved.role);
    if (resolved.agent) setTimeout(openAgent);
    if (resolved.to !== raw) { history.replaceState(null, '', `#${resolved.to}`); setRaw(resolved.to); }
  }, [resolved?.to, raw]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; store('afi-lang', lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggleTheme = useCallback(() => setTheme(v => { const n = v === 'dark' ? 'light' : 'dark'; store('afi-theme', n); return n; }), []);

  const ctx = useMemo(() => {
    const t = (k, v) => translate(lang, k, v);
    const relD = d => (d < 0 ? `+${-d}${lang === 'ar' ? ' ي' : ' j'}` : d === 0 ? t('today') : t('in_d', { n: d }));
    const today = pf ? new Date(`${pf.today}T00:00:00`) : new Date();
    const todayIso = pf?.today ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const go = h => { location.hash = h; };
    return { lang, t, relD, today, todayIso, role, setRole, pf, reload, go };
  }, [lang, role, pf, reload]);
  const { t } = ctx;

  const to = resolved?.to ?? raw;
  const [view, arg, sub] = to.split('/');
  const dossier = view === 'dossier' ? pf?.items.find(i => i.id === +arg) : null;
  const crumbs = [{ label: 'AFI Marchés', href: 'tableau' }];
  const navItems = NAV.flatMap(g => g.items.map(i => ({ ...i, group: g.group })));
  const navItem = navItems.find(i => i.href === to.split('/').slice(0, 2).join('/')) || navItems.find(i => i.href === view);
  if (view === 'dossier') crumbs.push({ label: t('nav_plan'), href: 'portefeuille' }, { label: dossier?.ref ?? '…' });
  else if (navItem) crumbs.push({ label: t(navItem.group) }, { label: t(navItem.label) });

  let page = null;
  if (!resolved) page = null;
  else if (view === 'dossier' && arg) page = <Dossier key={arg} id={+arg} tab={sub || 'suivi'} />;
  else if (view === 'portefeuille') page = <Portefeuille mode={arg} />;
  else if (view === 'echeances') page = <Echeances />;
  else if (view === 'planification') page = <Planification tab={arg || 'plan'} prefillRef={sub ? decodeURIComponent(sub) : ''} />;
  else if (view === 'ressources') page = <Ressources tab={arg || 'bibliotheque'} q={sub ? decodeURIComponent(sub) : ''} />;
  else if (view === 'administration' && arg === 'modeles') page = <Modeles />;
  else if (view === 'administration') page = <Administration />;
  else page = <Dashboard />;

  const rtl = lang === 'ar';
  return (
    <Ctx.Provider value={ctx}>
      <Direction.Provider dir={rtl ? 'rtl' : 'ltr'}>
        <TooltipProvider delayDuration={200}>
          <SidebarProvider className="min-h-svh" style={{ '--sidebar-width': '15.5rem' }}>
            <a href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}
              className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">{t('skip')}</a>
            <AppSidebar here={to} side={rtl ? 'right' : 'left'} theme={theme} toggleTheme={toggleTheme} setLang={setLang} />
            <SidebarInset className={`min-w-0 transition-[margin] duration-200 ${agentOpen ? 'xl:me-[440px]' : ''}`}>
              <SiteHeader crumbs={crumbs} live={live} onSearch={() => setCmd(true)} />
              <main id="main-content" tabIndex="-1" className="flex-1 px-4 py-5 outline-none sm:px-6 lg:px-8 lg:py-7">
                <div className="mx-auto w-full max-w-[1480px] space-y-4">
                  {!live.live && live.everConnected && <ErrorAlert title={t('offline')}>{t('live_banner', { h: live.last?.toTimeString().slice(0, 5) })}</ErrorAlert>}
                  {err && <ErrorAlert>{t('load_err')} ({err})</ErrorAlert>}
                  {page}
                </div>
              </main>
            </SidebarInset>
          </SidebarProvider>
          <Amine dossierRef={dossier?.ref ?? null} onOpenChange={setAgentOpen} />
          <CommandMenu open={cmd} setOpen={setCmd} toggleTheme={toggleTheme} setLang={setLang} />
          <Toaster theme={theme} position={rtl ? 'bottom-left' : 'bottom-right'} dir={rtl ? 'rtl' : 'ltr'} />
        </TooltipProvider>
      </Direction.Provider>
    </Ctx.Provider>
  );
}
