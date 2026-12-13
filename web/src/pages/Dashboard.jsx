// Tableau de bord (SPEC module 27, stories 159–166): KPIs, the portfolio's shape, the plan's execution, the next four weeks,
// and one task list. The chargé sees their workload; the DG sees priorities, the meeting simulation and the Word summary.
import Health from '@/components/health.jsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlarmClock, ArrowUpRight, CalendarCheck2, Check, ChevronRight, CircleGauge, FileDown, FileText, Hourglass, ListTodo, RefreshCw,
  ShieldAlert, TriangleAlert, X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Label, Pie, PieChart, XAxis, YAxis } from 'recharts';
import { api, ddmm, dmy, mdt, useApp, useFetch } from '@/lib.jsx';
import { onLive } from '@/live.js';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Empty, ErrorAlert, Loading, PageHeader, Section } from '@/components/page.jsx';
import { CatBadge, PhaseBadge, Pill, RelDays, Swatch } from '@/components/status.jsx';

const STATE = { late: 'late', soon: 'soon', ok: 'ok', done: 'ok' };
const PHASE_COLORS = ['var(--chart-6)', 'var(--chart-2)', 'var(--chart-5)', 'var(--chart-3)', 'var(--chart-1)', 'var(--chart-4)'];
const KINDS = ['j120_expiree', 'j120_45', 'evaluation_retard', 'pv_attendu'];
const monthLabel = (m, lang) => new Date(`${m}-01T00:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR', { month: 'short', year: '2-digit' });

function Kpi({ icon: Icon, label, value, foot, tone, children, href }) {
  const body = (
    <Card className="@container/card h-full gap-3 py-4 shadow-none transition-colors hover:border-primary/30">
      <CardHeader className="px-5">
        <CardDescription className="flex items-center gap-2 text-[12.5px] font-medium">
          <span className={cn('flex size-7 items-center justify-center rounded-md',
            tone === 'late' ? 'bg-late text-late-fg' : tone === 'soon' ? 'bg-soon text-soon-fg' : tone === 'ok' ? 'bg-ok text-ok-fg' : 'bg-accent text-accent-foreground')}>
            <Icon className="size-4" /></span>{label}
          {href && <ArrowUpRight className="ms-auto size-4 opacity-0 transition-opacity group-hover/kpi:opacity-60" />}
        </CardDescription>
        <CardTitle className={cn('num text-3xl font-semibold tracking-tight', tone === 'late' && 'text-late-fg')}>{value}</CardTitle>
      </CardHeader>
      <CardFooter className="flex-col items-stretch gap-2 px-5 text-[12.5px] text-muted-foreground">{children}{foot}</CardFooter>
    </Card>
  );
  return href ? <a href={href} className="group/kpi block rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">{body}</a> : body;
}

function Kpis({ board, pf }) {
  const { t } = useApp();
  const k = board.kpis, p = k.execution_plan;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Kpi icon={TriangleAlert} tone="late" label={t('kpi_late')} value={k.en_retard} href="#echeances" foot={t('kpi_late_f', { n: pf?.kpi?.j120_expired ?? '—' })} />
      <Kpi icon={AlarmClock} tone="soon" label={t('kpi_7')} value={k.sous_7j} href="#echeances" foot={t('kpi_7_f')} />
      <Kpi icon={CalendarCheck2} label={t('kpi_30')} value={k.sous_30j} href="#echeances" foot={t('kpi_30_f')} />
      <Kpi icon={Hourglass} tone="late" label={t('kpi_exp')} value={k.offres_expirant} href="#portefeuille" foot={t('kpi_exp_f')} />
      <Kpi icon={CircleGauge} tone="ok" label={t('kpi_plan')} value={p.taux == null ? '—' : `${p.taux} %`} href="#planification/plan"
        foot={t('kpi_plan_f', { l: p.lancees, p: p.prevues })}>
        <Progress value={p.taux ?? 0} className="h-1.5 bg-ok [&>*]:bg-ok-line" aria-label={t('kpi_plan')} />
      </Kpi>
    </div>
  );
}

/** Dossiers by phase: a donut with the total in its centre and the phases as a legend that filters the portfolio. */
function PhaseChart({ phases }) {
  const { t } = useApp();
  const data = phases.map(p => ({ key: `p${p.phase}`, phase: p.phase, name: t(`ph_${p.phase}`), n: p.n, fill: PHASE_COLORS[p.phase] }));
  const config = Object.fromEntries(data.map(d => [d.key, { label: d.name, color: d.fill }]));
  config.n = { label: t('dossiers') };
  const total = data.reduce((s, d) => s + d.n, 0);
  return (
    <Section title={t('ch_phase')} description={t('ch_phase_d')} className="h-full" contentClassName="flex flex-col gap-3">
      <ChartContainer config={config} className="mx-auto aspect-square h-[200px]">
        <PieChart>
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="key" />} />
          <Pie data={data} dataKey="n" nameKey="key" innerRadius={62} outerRadius={92} strokeWidth={3} stroke="var(--card)" paddingAngle={1}>
            {data.map(d => <Cell key={d.key} fill={d.fill} />)}
            <Label content={({ viewBox }) => viewBox?.cx != null && (
              <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                <tspan x={viewBox.cx} y={viewBox.cy - 6} className="fill-foreground text-3xl font-semibold">{total}</tspan>
                <tspan x={viewBox.cx} y={viewBox.cy + 16} className="fill-muted-foreground text-xs">{t('dossiers')}</tspan>
              </text>)} />
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
        {data.map(d => (
          <li key={d.key}><a href={`#portefeuille`} className="flex items-center gap-2 rounded px-1 hover:bg-muted">
            <span className="size-2.5 rounded-sm" style={{ background: d.fill }} /><span className="truncate">{d.name}</span>
            <span className="num ms-auto font-semibold">{d.n}</span></a></li>))}
      </ul>
    </Section>
  );
}

/** Planned openings against launched procedures per month: the plan's execution. */
function PlanChart({ months }) {
  const { t, lang } = useApp();
  const config = { prevues: { label: t('planned'), color: 'var(--chart-6)' }, lancees: { label: t('launched'), color: 'var(--chart-1)' } };
  const data = [];
  if (months.length) {  // every month between the first and the last, so a quiet month reads as zero, not as a gap
    const by = Object.fromEntries(months.map(m => [m.mois, m]));
    for (let d = new Date(`${months[0].mois}-01T00:00:00`), end = months[months.length - 1].mois; ; d.setMonth(d.getMonth() + 1)) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      data.push({ mois: key, prevues: by[key]?.prevues ?? 0, lancees: by[key]?.lancees ?? 0, label: monthLabel(key, lang) });
      if (key >= end) break;
    }
  }
  return (
    <Section title={t('ch_plan')} description={t('ch_plan_d')} className="h-full"
      action={<Button variant="ghost" size="sm" asChild><a href="#planification/plan">{t('db_plan_open')}<ChevronRight className="rtl:rotate-180" /></a></Button>}>
      {!months.length ? <Empty icon={CalendarCheck2}>{t('db_plan_none')}</Empty> : (
        <ChartContainer config={config} className="aspect-auto h-[250px] w-full">
          <BarChart data={data} margin={{ left: -18, right: 8, top: 8 }} barGap={3}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} reversed={lang === 'ar'} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} orientation={lang === 'ar' ? 'right' : 'left'} />
            <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent />} />
            <Bar dataKey="prevues" fill="var(--color-prevues)" radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Bar dataKey="lancees" fill="var(--color-lancees)" radius={[4, 4, 0, 0]} maxBarSize={26} />
            <ChartLegend content={<ChartLegendContent />} />
          </BarChart>
        </ChartContainer>
      )}
    </Section>
  );
}

/** The next four weeks, stacked by deadline category (regulatory, contractual, internal). */
function WeeksChart({ weeks, late }) {
  const { t } = useApp();
  const cats = ['reglementaire', 'contractuel', 'interne'];
  const config = { reglementaire: { label: t('cat_reglementaire'), color: 'var(--chart-1)' }, contractuel: { label: t('cat_contractuel'), color: 'var(--chart-2)' },
    interne: { label: t('cat_interne'), color: 'var(--chart-3)' } };
  const data = [{ label: t('ech_overdue'), ...Object.fromEntries(cats.map(c => [c, late.filter(x => x.category === c).length])) },
    ...weeks.map(w => ({ label: ddmm(w.semaine), ...Object.fromEntries(cats.map(c => [c, w.items.filter(x => x.category === c).length])) }))];
  return (
    <Section title={t('ch_weeks')} description={t('ch_weeks_d')} className="h-full"
      action={<Button variant="ghost" size="sm" asChild><a href="#echeances">{t('see_all')}<ChevronRight className="rtl:rotate-180" /></a></Button>}>
      <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
        <BarChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
          <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent />} />
          {cats.map((c, i) => <Bar key={c} dataKey={c} stackId="a" fill={`var(--color-${c})`} radius={i === cats.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={44} />)}
          <ChartLegend content={<ChartLegendContent />} />
        </BarChart>
      </ChartContainer>
    </Section>
  );
}

/** Amount and lateness by phase, computed from the portfolio. */
function AmountChart({ items }) {
  const { t } = useApp();
  const data = [0, 1, 2, 3, 4, 5].map(ph => {
    const rows = items.filter(i => i.phase === ph);
    return { label: t(`ph_${ph}`), montant: +(rows.reduce((s, i) => s + (i.amount || 0), 0) / 1e6).toFixed(2),
      retard: rows.filter(i => i.state === 'late').length, ok: rows.filter(i => i.state !== 'late').length };
  });
  const config = { retard: { label: t('lg_late'), color: 'var(--chart-3)' }, ok: { label: t('lg_ok'), color: 'var(--chart-1)' } };
  return (
    <Section title={t('ch_state')} description={t('ch_amount')} className="h-full">
      <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={84} />
          <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent formatter={(v, name, item) => (
            <div className="flex w-full items-center justify-between gap-3"><span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px]" style={{ background: item.color }} />{config[name]?.label}</span>
              <span className="num font-semibold">{v}{name === 'ok' ? ` · ${item.payload.montant} MDT` : ''}</span></div>)} />} />
          <Bar dataKey="retard" stackId="s" fill="var(--color-retard)" maxBarSize={18} />
          <Bar dataKey="ok" stackId="s" fill="var(--color-ok)" radius={[0, 4, 4, 0]} maxBarSize={18} />
          <ChartLegend content={<ChartLegendContent />} />
        </BarChart>
      </ChartContainer>
    </Section>
  );
}

/** The chargé's one task list: critical dossiers, deadlines of the next 30 days, drafts to review (Amine's morning sweep
 * included, with Retenir / Écarter on the row), dossiers outside the plan. */
function Tasks({ board }) {
  const { t, lang } = useApp();
  const [only, setOnly] = useState('all');
  const [sweep, setSweep] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [dismissing, setDismissing] = useState(null);
  const [reason, setReason] = useState('');
  const loadSweep = useCallback(() => api('/api/sweep/latest').then(setSweep).catch(() => setSweep({ run: null, inbox: [] })), []);
  useEffect(() => { loadSweep(); }, [loadSweep]);
  useEffect(() => onLive(loadSweep), [loadSweep]);
  const act = async fn => { setBusy(true); setError(null); try { await fn(); await loadSweep(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const label = x => (lang === 'ar' ? x.label_ar : x.label_fr);
  const draftName = d => (lang === 'ar' ? d.label_ar || d.label : d.label) || d.modele;
  const day0 = new Date(`${board.updated_at.slice(0, 10)}T00:00:00`);

  const items = useMemo(() => {
    const seen = new Set(), out = [];
    const add = x => { const k = x.kind === 'draft' ? `d${x.draftId}` : `${x.ref}|${x.text}`; if (!seen.has(k)) { seen.add(k); out.push(x); } };
    board.a_traiter.critiques.forEach(x => add({ key: `c${x.id}`, kind: 'crit', ref: x.ref, href: `#dossier/${x.id}`, text: x.reasons[0]?.detail,
      days: x.reasons[0]?.days ?? 0, state: 'late', side: t('db_score', { n: x.score }) }));
    board.echeancier.flatMap(w => w.items).forEach(x => add({ key: `e${x.dossier_id}-${x.rule_id}`, kind: 'ech', ref: x.ref, href: `#dossier/${x.dossier_id}`,
      text: label(x), days: x.days, due: x.due, state: STATE[x.state] || '', cat: x.category }));
    (sweep?.inbox || []).forEach(s => add({ key: `s${s.draft_id}`, kind: 'draft', draftId: s.draft_id, sweep: true, ref: s.ref,
      href: `#dossier/${s.dossier_id}/documents`, text: draftName(s), sub: [s.alert, s.left ? t('tk_left', { n: s.left }) : ''].filter(Boolean).join(' · '), due: s.due,
      days: Math.round((new Date(`${s.due}T00:00:00`) - day0) / 864e5), state: 'soon' }));
    board.a_traiter.brouillons.forEach(d => add({ key: `d${d.id}`, kind: 'draft', draftId: d.id, ref: d.ref, href: `#dossier/${d.dossier_id}/documents`,
      text: draftName(d), state: 'soon' }));
    board.non_programmes.forEach(x => add({ key: `n${x.ref}`, kind: 'np', ref: x.ref, href: `#planification/preparer/${encodeURIComponent(x.ref)}`,
      text: x.objet, state: 'wait', side: t('db_np_act') }));
    return out.sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
  }, [board, sweep, lang]);  // eslint-disable-line react-hooks/exhaustive-deps

  const filters = [['all', 'tk_all', () => true], ['late', 'tk_late', x => x.state === 'late' || (x.days ?? 1) < 0],
    ['week', 'tk_week', x => x.kind === 'ech' && x.days >= 0 && x.days <= 7], ['draft', 'tk_drafts', x => x.kind === 'draft'], ['np', 'tk_np', x => x.kind === 'np']];
  const shown = items.filter(filters.find(([k]) => k === only)[2]);
  const last = sweep?.run;
  const kindIcon = { crit: ShieldAlert, ech: AlarmClock, draft: FileText, np: ListTodo };

  return (
    <Section id="db-tasks" title={t('tk_title')} description={t('tasks_d')} flush
      action={<Button variant="outline" size="sm" disabled={busy} onClick={() => act(() => api('/api/sweep/run', {}))}>
        <RefreshCw className={cn(busy && 'animate-spin')} />{busy ? t('tk_running') : t('tk_run')}</Button>}>
      <div className="border-b px-5 py-2.5">
        <Tabs value={only} onValueChange={setOnly}>
          <TabsList className="h-8 flex-wrap">
            {filters.map(([k, lab, fn]) => (
              <TabsTrigger key={k} value={k} className="gap-1.5 px-2.5 text-[13px]">{t(lab)}
                <span className="num rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground group-data-[state=active]:bg-primary/10">{items.filter(fn).length}</span>
              </TabsTrigger>))}
          </TabsList>
        </Tabs>
      </div>
      {error && <ErrorAlert className="m-4">{error}</ErrorAlert>}
      {!shown.length ? <Empty icon={Check} title={t(only === 'all' ? 'db_todo_none' : 'tk_none')} /> : (
        <ul className="divide-y">
          {shown.map(x => {
            const KIcon = kindIcon[x.kind];
            return (
              <li key={x.key} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-muted/50">
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md',
                  x.state === 'late' ? 'bg-late text-late-fg' : x.state === 'soon' ? 'bg-soon text-soon-fg' : x.state === 'ok' ? 'bg-ok text-ok-fg' : 'bg-wait text-wait-fg')}>
                  <KIcon className="size-4" /></span>
                <a href={x.href} className="min-w-0 flex-1 basis-72">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{x.ref}</span>
                    <span className="text-xs text-muted-foreground">{t(`tk_kind_${x.kind}`)}</span>
                    {x.sweep && <Pill tone="info"><SparkDot />{t('tk_prepared')}</Pill>}
                    {x.cat && <CatBadge c={x.cat} />}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground" dir="auto">{x.text}{x.sub ? ` · ${x.sub}` : ''}</div>
                </a>
                {x.sweep && (
                  <div className="flex items-center gap-1.5">
                    {dismissing === x.draftId ? <>
                      <Input className="h-8 w-44" placeholder={t('tk_reason')} aria-label={t('tk_reason')} value={reason} onChange={e => setReason(e.target.value)} autoFocus />
                      <Button size="sm" variant="outline" disabled={busy}
                        onClick={() => act(async () => { await api(`/api/drafts/${x.draftId}/dismiss`, { reason: reason || null }); setDismissing(null); setReason(''); })}>{t('tk_confirm')}</Button>
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => setDismissing(null)} aria-label={t('tk_cancel')}><X /></Button></>
                      : <>
                      <Button size="sm" disabled={busy} onClick={() => act(() => api(`/api/drafts/${x.draftId}/approve`, {}))}><Check />{t('tk_retain')}</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDismissing(x.draftId)}>{t('tk_dismiss')}</Button></>}
                  </div>
                )}
                <div className="w-20 text-end">
                  {x.days != null ? <RelDays days={x.days} state={x.state} /> : <span className="text-xs text-muted-foreground">{x.side}</span>}
                  {x.due && <div className="num text-xs text-muted-foreground">{ddmm(x.due)}</div>}
                  {x.days != null && !x.due && x.side && <div className="text-xs text-muted-foreground">{x.side}</div>}
                </div>
              </li>);
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-5 py-3 text-xs text-muted-foreground">
        <span>{t('human_note')}</span>
        {last && (
          <Collapsible className="ms-auto">
            <CollapsibleTrigger className="underline-offset-2 hover:underline">{t('tk_last_run', { d: dmy(last.today), h: last.started_at.slice(11, 16), n: last.drafts.length })} · {t('trace')}</CollapsibleTrigger>
            <CollapsibleContent>
              <ol className="mt-2 max-h-56 space-y-1 overflow-auto rounded-md border bg-muted/40 p-3">
                {last.steps.map((step, i) => (
                  <li key={i} className="flex gap-2"><Badge variant="outline" className="h-5 shrink-0 text-[10.5px]">{step.kind}</Badge>
                    <span dir="auto">{step.dossier && <b className="text-foreground">{step.dossier} · </b>}{step.detail}</span></li>))}
              </ol>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </Section>
  );
}
const SparkDot = () => <span className="size-1.5 rounded-full bg-info-line" />;

/** The DG's priorities: one row per critical dossier, all its reasons on that row, filterable by reason. */
function Priorities() {
  const { t } = useApp();
  const { data: rows, error } = useFetch('/api/dg/critical');
  const [only, setOnly] = useState('all');
  const count = k => (rows ?? []).filter(x => x.reasons.some(r => r.kind === k)).length;
  const shown = (rows ?? []).filter(x => only === 'all' || x.reasons.some(r => r.kind === only));
  return (
    <Section title={t('dg_title')} description={t('prio_d')} flush
      action={<Button variant="outline" size="sm" asChild><a href="/api/dg/synthese" download><FileDown />{t('dg_docx')}</a></Button>}>
      <div className="border-b px-5 py-2.5">
        <Tabs value={only} onValueChange={setOnly}>
          <TabsList className="h-8 flex-wrap">
            <TabsTrigger value="all" className="gap-1.5 px-2.5 text-[13px]">{t('dg_all')}<span className="num text-[11px] text-muted-foreground">{rows?.length ?? '…'}</span></TabsTrigger>
            {KINDS.map((k, i) => <TabsTrigger key={k} value={k} className="gap-1.5 px-2.5 text-[13px]">{t(`dg_k${i + 1}`)}<span className="num text-[11px] text-muted-foreground">{rows ? count(k) : '…'}</span></TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>
      <ErrorAlert className="m-4">{error}</ErrorAlert>
      {rows && !shown.length && <Empty icon={Check}>{t('dg_none_k')}</Empty>}
      <ul className="divide-y">
        {shown.map(x => {
          const first = [...x.reasons].sort((a, b) => a.days - b.days)[0];
          return (
            <li key={x.ref}><a href={`#dossier/${x.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-muted/50">
              <div className="flex w-16 flex-col items-center rounded-md border border-late-line/40 bg-late py-1 text-late-fg">
                <span className="num text-lg leading-none font-semibold">{x.score}</span><span className="text-[10px]">{t('score')}</span></div>
              <div className="min-w-0 flex-1 basis-80">
                <div className="font-semibold">{x.ref}</div>
                <div className="line-clamp-1 text-[13px] text-muted-foreground" dir="auto">{x.objet}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{x.reasons.map(r => <Pill key={r.kind} tone="late">{t(`r_${r.kind}`)}</Pill>)}</div>
              </div>
              <div className="text-end"><RelDays days={first.days} state="late" /><div className="num text-xs text-muted-foreground">{ddmm(first.echeance)}</div></div>
              <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
            </a></li>);
        })}
      </ul>
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">{t('dg_note')}</p>
    </Section>
  );
}

function Simulation() {
  const { t, todayIso: iso } = useApp();
  const [sim, setSim] = useState(null);
  const [error, setError] = useState(null);
  const submit = e => { e.preventDefault(); setError(null); api('/api/simulate', { meeting: new FormData(e.target).get('meeting') }).then(setSim).catch(x => setError(x.message)); };
  const by = d => (d <= iso ? t('dg_today') : t('dg_by', { d: dmy(d) }));
  return (
    <Section title={t('sim_title')} description={t('sim_tag')}>
      <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <label className="grid flex-1 gap-1.5 text-[13px] font-medium">{t('sim_date')}<Input name="meeting" type="date" min={iso} required /></label>
        <Button type="submit">{t('sim_go')}</Button>
      </form>
      <div aria-live="polite" className="mt-3 space-y-2">
        <ErrorAlert>{error}</ErrorAlert>
        {sim && (!sim.expiring.length ? <p className="text-[13px] text-muted-foreground">{t('sim_none')}</p> : <>
          <p className="text-[13px] font-semibold">{t('sim_n', { n: sim.expiring.length })}</p>
          <ul className="divide-y rounded-md border">{sim.expiring.map(x => (
            <li key={x.ref} className="flex items-center gap-3 px-3 py-2 text-[13px]"><Swatch state="soon" provisional={x.provisional} />
              <span className="font-semibold">{x.ref}</span><span className="text-muted-foreground">{t('sim_j120', { d: dmy(x.j120) })}</span>
              <span className="ms-auto font-medium text-soon-fg">{by(x.prorogation_by)}</span></li>))}</ul>
          <p className="text-xs text-muted-foreground">{sim.assumptions.join(' · ')}</p></>)}
        {sim && <Button variant="outline" size="sm" asChild><a href={`/api/simulate.docx?meeting=${sim.meeting}`} download><FileDown />{t('sim_docx')}</a></Button>}
      </div>
    </Section>
  );
}

export default function Dashboard() {
  const { t, role, pf, lang } = useApp();
  const apiRole = role === 'dg' ? 'dg' : 'charge';
  const { data: board, error } = useFetch(`/api/dashboard?role=${apiRole}`);
  const { data: alertes } = useFetch('/api/alertes');
  if (!board) return error ? <ErrorAlert>{error}</ErrorAlert> : <Loading />;
  const dg = role === 'dg';
  const late = (alertes || []).filter(a => a.days < 0);
  const greeting = lang === 'ar' ? 'صباح الخير' : 'Bonjour';
  return (
    <>
      <PageHeader title={dg ? t('db_title') : `${greeting}, ${t('me')}`}
        description={<>{t(dg ? 'db_sub_dg' : 'db_sub_chg')} · {t('live_upd', { h: board.updated_at.slice(11, 16) })} · {t('kpi_amount')} : <b className="num text-foreground">{mdt(pf?.kpi?.amount)} MDT</b></>}
        actions={<>
          <Button variant="outline" size="sm" asChild><a href="/api/portfolio.xlsx" download><FileDown />{t('pf_xlsx')}</a></Button>
          {dg && <Button size="sm" asChild><a href="/api/dg/synthese" download><FileDown />{t('dg_docx')}</a></Button>}
        </>} />
      <ErrorAlert>{error}</ErrorAlert>
      <Health compact />
      <Kpis board={board} pf={pf} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><PlanChart months={board.plan_execution.mois} /></div>
        <PhaseChart phases={board.kpis.par_phase} />
      </div>
      {dg ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2"><Priorities /></div>
          <div className="space-y-4"><Simulation /><AmountChart items={pf?.items || []} /></div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2"><Tasks board={board} /></div>
          <div className="space-y-4"><WeeksChart weeks={board.echeancier} late={late} /><AmountChart items={pf?.items || []} /></div>
        </div>
      )}
    </>
  );
}
