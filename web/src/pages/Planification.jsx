// Planification des marchés: the annual plan (SPEC module 28: versions, draft révision and its diff, validation, publication,
// export, import of the adopted plan, art. 8 / 11 / 12 checks) and « Préparer un marché », from a need to its plan line and
// dossier (POST /api/passation/prepare + /api/plan/propose). Nothing is written until a person clicks.
import { useCallback, useEffect, useState } from 'react';
import {
  BookMarked, CalendarRange, Check, ChevronDown, FileDown, FilePlus2, FileUp, GitCompareArrows, Info, ListChecks, Pencil, Plus, Scale, TriangleAlert,
} from 'lucide-react';
import { Bar, BarChart, Cell, XAxis, YAxis } from 'recharts';
import { api, dmy, nf, useApp } from '@/lib.jsx';
import { onLive } from '@/live.js';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Empty, ErrorAlert, Fact, Loading, PageHeader, Section } from '@/components/page.jsx';
import { CatBadge, Pill, Swatch } from '@/components/status.jsx';

export const MILESTONES = ['cdc_pret', 'avis_commission_cdc', 'publication', 'ouverture', 'evaluation', 'avis_commission_eval', 'attribution', 'signature', 'commencement'];
const CATS = ['etudes_tic', 'fournitures_services', 'travaux', 'etudes_autres'];
const kdt = n => (n == null ? '—' : `${String(n).replace('.', ',')} mDT`);
const stateOf = r => (r.slippage_days > 30 ? 'late' : r.slippage_days > 0 ? 'soon' : r.launched ? 'ok' : 'wait');
const ALL = '__all';

/** Story 178: each line's planned jalons against the dossier's real dates on one month axis. A hollow square is a planned
 * jalon, a dot its real date; the segment between them is the slip. The orange line is today. */
function Timeline({ rows }) {
  const { t, todayIso, lang } = useApp();
  const [type, setType] = useState(ALL);
  const [fin, setFin] = useState(ALL);
  const [state, setState] = useState(ALL);
  const [tip, setTip] = useState(null);
  const types = [...new Set(rows.map(r => r.type).filter(Boolean))], fins = [...new Set(rows.map(r => r.financement).filter(Boolean))];
  const shown = rows.filter(r => (type === ALL || r.type === type) && (fin === ALL || r.financement === fin) && (state === ALL || stateOf(r) === state));
  const all = rows.flatMap(r => [...Object.values(r.jalons || {}), ...Object.values(r.reels || {})]).filter(Boolean).sort();
  if (!all.length) return <Empty icon={CalendarRange}>{t('pl_none')}</Empty>;
  const day = d => new Date(`${d}T00:00:00`).getTime();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const first = new Date(`${all[0]}T00:00:00`), lastIso = all[all.length - 1] > todayIso ? all[all.length - 1] : todayIso;
  const start = new Date(first.getFullYear(), first.getMonth(), 1).getTime();
  const lastD = new Date(`${lastIso}T00:00:00`), end = new Date(lastD.getFullYear(), lastD.getMonth() + 1, 1).getTime();
  const LW = 220, RW = 70, W = 1120, PW = W - LW - RW, RH = 38, TOP = 30;
  const x = d => LW + ((day(d) - start) / (end - start)) * PW;
  const months = [];
  for (let m = new Date(start); m.getTime() < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
  const fmtM = m => m.toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR', { month: 'short' }).replace('.', '') + (m.getMonth() === 0 || months[0] === m ? ` ${String(m.getFullYear()).slice(2)}` : '');
  const H = TOP + shown.length * RH + 8;
  const gap = (p, r) => Math.round((day(r) - day(p)) / 864e5);
  const slipColor = n => (n > 30 ? 'var(--late-line)' : n > 0 ? 'var(--soon-line)' : 'var(--ok-line)');
  const show = (e, row, m) => { const box = e.currentTarget.ownerSVGElement.getBoundingClientRect(); setTip({ left: e.clientX - box.left, top: e.clientY - box.top, row, m }); };
  const Filter = ({ value, onChange, label, options }) => (
    <Select value={value} onValueChange={onChange}><SelectTrigger size="sm" className="h-8 min-w-40 bg-card"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent><SelectItem value={ALL}>{label} : {t('pl_tl_all')}</SelectItem>{options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
        <Filter value={type} onChange={setType} label={t('pl_type')} options={types.map(v => [v, v])} />
        <Filter value={fin} onChange={setFin} label={t('pl_fin')} options={fins.map(v => [v, v])} />
        <Filter value={state} onChange={setState} label={t('pl_tl_state')} options={['late', 'soon', 'ok', 'wait'].map(v => [v, t(`pl_tl_${v}`)])} />
        <span className="ms-auto flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2.5 border-2 border-primary" />{t('tl_planned')}</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" />{t('tl_real')}</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-soon-line" />{t('tl_slip_s')}</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-late-line" />{t('tl_slip_l')}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-[#e94e1b]" />{t('tl_today')}</span></span>
      </div>
      {!shown.length ? <Empty>{t('tk_none')}</Empty> : (
        <div className="relative overflow-x-auto px-2 pb-3" onMouseLeave={() => setTip(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('pl_tl')} className="min-w-[820px] text-[11px]">
            {months.map(m => <g key={m.getTime()}>
              <line x1={x(iso(m))} x2={x(iso(m))} y1={TOP - 6} y2={H} stroke="var(--border)" />
              <text x={x(iso(new Date(m.getFullYear(), m.getMonth(), 16)))} y={16} textAnchor="middle" className="fill-muted-foreground capitalize">{fmtM(m)}</text></g>)}
            {shown.map((r, i) => {
              const y = TOP + i * RH + RH / 2, planned = MILESTONES.filter(m => r.jalons?.[m]);
              const ends = planned.map(m => r.jalons[m]).sort(), st = stateOf(r);
              return <g key={r.numero}>
                <rect x="0" y={TOP + i * RH} width={W} height={RH} fill={i % 2 ? 'var(--muted)' : 'transparent'} opacity=".55" />
                <text x="10" y={y - 3} className="fill-foreground text-[12px] font-semibold">{r.dossier_ref || `L${r.numero}`}</text>
                <text x="10" y={y + 12} className="fill-muted-foreground">{(r.objet || '').length > 32 ? `${r.objet.slice(0, 31)}…` : r.objet}</text>
                {ends.length > 1 && <line x1={x(ends[0])} x2={x(ends[ends.length - 1])} y1={y} y2={y} stroke="var(--border)" strokeWidth="3" strokeLinecap="round" />}
                {planned.map(m => {
                  const real = r.reels?.[m], n = real ? gap(r.jalons[m], real) : 0;
                  return <g key={m} onMouseMove={e => show(e, r, m)} tabIndex="0" onFocus={e => show(e, r, m)} className="cursor-default outline-none">
                    {real && <line x1={x(r.jalons[m])} x2={x(real)} y1={y} y2={y} stroke={slipColor(n)} strokeWidth="2.5" />}
                    <rect x={x(r.jalons[m]) - 4} y={y - 4} width="8" height="8" fill="var(--card)" stroke="var(--primary)" strokeWidth="1.6" />
                    {real && <circle cx={x(real)} cy={y} r="4.5" fill="var(--primary)" stroke="var(--card)" strokeWidth="1.5" />}
                    <rect x={Math.min(x(r.jalons[m]), real ? x(real) : x(r.jalons[m])) - 7} y={y - 10} width={Math.abs((real ? x(real) : x(r.jalons[m])) - x(r.jalons[m])) + 14} height="20" fill="transparent" />
                  </g>;
                })}
                <text x={W - 8} y={y + 4} textAnchor="end" className={cn('font-semibold', st === 'late' ? 'fill-late-fg' : st === 'soon' ? 'fill-soon-fg' : st === 'ok' ? 'fill-ok-fg' : 'fill-muted-foreground')}>
                  {r.slippage_days > 0 ? t('db_slip', { n: r.slippage_days }) : r.slippage_days < 0 ? t('tl_ahead', { n: -r.slippage_days }) : t(`pl_tl_${st}`)}</text>
              </g>;
            })}
            <line x1={x(todayIso)} x2={x(todayIso)} y1={TOP - 8} y2={H} stroke="#e94e1b" strokeWidth="1.5" />
          </svg>
          {tip && <div className="pointer-events-none absolute z-10 min-w-52 rounded-lg border bg-popover px-3 py-2 text-xs shadow-float" style={{ left: tip.left + 14, top: tip.top + 14 }}>
            <div className="mb-1 font-semibold">{tip.row.dossier_ref || `L${tip.row.numero}`} · {t(`ms_${tip.m}`)}</div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">{t('tl_planned')}</span><span className="num">{dmy(tip.row.jalons[tip.m])}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">{t('tl_real')}</span><span className="num">{tip.row.reels?.[tip.m] ? dmy(tip.row.reels[tip.m]) : t('tl_none')}</span></div>
            {tip.row.reels?.[tip.m] && <div className="flex justify-between gap-4"><span className="text-muted-foreground">{t('tl_gap')}</span><span className="num font-semibold">{gap(tip.row.jalons[tip.m], tip.row.reels[tip.m])} j</span></div>}
          </div>}
        </div>)}
    </div>
  );
}

function LinesTable({ lines, slip, onLink }) {
  const { t } = useApp();
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted/50"><TableRow className="hover:bg-transparent">
          {['N°', t('pl_objet'), t('pl_type'), t('pl_cost'), t('pl_fin'), t('pl_pub'), t('pl_open_d'), t('pl_dossier'), t('pl_slip')].map((h, i) =>
            <TableHead key={i} className={cn('text-xs font-semibold first:ps-5', i === 3 && 'text-end')}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{lines.map(l => (
          <TableRow key={l.numero} className={cn(l.status === 'annulée' && 'line-through opacity-60')}>
            <TableCell className="ps-5 font-medium">{l.numero}</TableCell>
            <TableCell className="max-w-[340px] whitespace-normal" dir="auto"><span className="line-clamp-2">{l.objet}</span></TableCell>
            <TableCell>{l.type}</TableCell><TableCell className="num text-end">{kdt(l.cout_estime_kdt)}</TableCell>
            <TableCell className="max-w-40 truncate" dir="auto">{l.financement}</TableCell>
            <TableCell className="num">{dmy(l.jalons?.publication)}</TableCell><TableCell className="num">{dmy(l.jalons?.ouverture)}</TableCell>
            <TableCell>{l.dossier_ref || <span className="text-muted-foreground">—</span>}
              {/à confirmer/.test(l.sources?.dossier_ref || '') && <Button size="sm" variant="outline" className="ms-2 h-6 text-xs" onClick={() => onLink(l)}>{t('pl_link_ok')}</Button>}</TableCell>
            <TableCell>{slip[l.numero]?.slippage_days > 0 ? <Pill tone={slip[l.numero].slippage_days > 30 ? 'late' : 'soon'}>{t('db_slip', { n: slip[l.numero].slippage_days })}</Pill> : <span className="text-muted-foreground">—</span>}</TableCell>
          </TableRow>))}</TableBody>
      </Table>
    </div>
  );
}

function Budget({ fin }) {
  const { t } = useApp();
  const sources = Array.from(new Set([...Object.keys(fin.avant || {}), ...Object.keys(fin.apres || {})]));
  const data = sources.map((s, i) => ({ s, v: fin.apres?.[s] ?? fin.avant?.[s] ?? 0, fill: `var(--chart-${(i % 5) + 1})` })).sort((a, b) => b.v - a.v);
  const total = data.reduce((a, b) => a + b.v, 0);
  return (
    <Section title={t('budget')} description={t('budget_d')}>
      <div className="mb-2 flex items-baseline gap-2"><span className="num text-2xl font-semibold">{nf(total)}</span><span className="text-xs text-muted-foreground">mDT · {t('total').toLowerCase()}</span></div>
      <ChartContainer config={{ v: { label: 'mDT' } }} className="aspect-auto h-[190px] w-full">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="s" width={130} tickLine={false} axisLine={false} tick={{ fontSize: 11.5 }} />
          <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent hideLabel formatter={(v, n, item) => <span className="flex gap-3"><span dir="auto">{item.payload.s}</span><b className="num">{nf(v)} mDT</b></span>} />} />
          <Bar dataKey="v" radius={4} maxBarSize={20}>{data.map(d => <Cell key={d.s} fill={d.fill} />)}</Bar>
        </BarChart>
      </ChartContainer>
      {fin.apres && sources.some(s => (fin.avant?.[s] ?? 0) !== (fin.apres?.[s] ?? 0)) && (
        <ul className="mt-2 space-y-1 border-t pt-2 text-xs">{sources.filter(s => (fin.avant?.[s] ?? 0) !== (fin.apres?.[s] ?? 0)).map(s => (
          <li key={s} className="flex justify-between gap-2"><span dir="auto">{s}</span><span className="num">{kdt(fin.avant?.[s] ?? 0)} → <b>{kdt(fin.apres?.[s] ?? 0)}</b></span></li>))}</ul>)}
    </Section>
  );
}

function PlanAnnuel() {
  const { t, todayIso } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [year, setYear] = useState(null);
  const [view, setView] = useState('tl');
  const load = useCallback(() => api(`/api/plan${year ? `?year=${year}` : ''}`).then(d => { setData(d); setError(null); }).catch(e => setError(e.message)), [year]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(ev => { if (ev.type === 'plan' || ev.type === 'dossier') load(); }), [load]);
  const act = p => p.then(load).catch(e => setError(e.message));
  if (!data) return error ? <ErrorAlert>{error}</ErrorAlert> : <Loading rows={3} />;
  const { current, draft, diff } = data;
  const lines = (draft || current)?.lignes ?? [];
  const slip = Object.fromEntries(data.execution.map(r => [r.numero, r]));
  const launched = data.execution.filter(r => r.launched).length, late = data.execution.filter(r => r.slippage_days > 30).length;
  const y0 = Number(todayIso.slice(0, 4));
  const importPlan = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const body = new FormData(); body.append('file', f); body.append('year', String(data.year)); act(api('/api/plan/import', body)); };

  return (
    <div className="space-y-4">
      <Card className="gap-0 py-0 shadow-none">
        <div className="flex flex-wrap items-center gap-3 border-b px-5 py-4">
          <div className="me-auto"><h2 className="text-lg font-semibold">{t('pl_title', { y: data.year })}</h2>
            <p className="text-[13px] text-muted-foreground">{current ? t('pl_current', { r: current.revision, v: dmy(current.validated_on), p: current.published_on ? dmy(current.published_on) : t('pl_unpub') }) : t('pl_none')}</p></div>
          <ToggleGroup type="single" variant="outline" size="sm" value={String(data.year)} onValueChange={v => v && setYear(+v)} aria-label={t('pl_year')}>
            {[y0, y0 + 1].map(y => <ToggleGroupItem key={y} value={String(y)} className="num px-3">{y}</ToggleGroupItem>)}
          </ToggleGroup>
          {current && <Button variant="outline" size="sm" asChild><a href={`/api/plan/versions/${current.id}/export`} download><FileDown />{t('pl_export')}</a></Button>}
          {!draft && <Button variant="outline" size="sm" onClick={() => act(api('/api/plan/revisions', { year: data.year, reason: t('pl_reason_default') }))}><Pencil />{t('pl_open')}</Button>}
          <Button variant="outline" size="sm" asChild><label className="cursor-pointer"><FileUp />{t('pl_import', { y: data.year })}<input type="file" accept=".xlsx" hidden onChange={importPlan} /></label></Button>
        </div>
        <div className="grid grid-cols-2 gap-4 px-5 py-4 md:grid-cols-4">
          <Fact label={t('pl_nlines', { n: '' }).trim()}>{lines.length}</Fact>
          <Fact label={t('launched')} sub={`${Math.round((launched / Math.max(1, data.execution.length)) * 100)} %`}>{launched}</Fact>
          <Fact label={t('pl_tl_late')}><span className={cn(late && 'text-late-fg')}>{late}</span></Fact>
          <Fact label={t('pl_revs')}>{data.versions.length}</Fact>
        </div>
        {data.echeances.length > 0 && (
          <div className="grid border-t sm:grid-cols-2">{data.echeances.map(e => (
            <div key={e.rule_id} className="flex items-center gap-3 border-b px-5 py-3 last:border-b-0 sm:odd:border-e sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
              <Swatch state={e.state === 'done' ? 'ok' : e.state} />
              <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-medium">{e.label_fr}</div><div className="text-xs text-muted-foreground">{e.source}</div></div>
              <div className="text-end"><div className={cn('num font-semibold', e.state === 'late' && 'text-late-fg')}>{dmy(e.due)}</div><CatBadge c={e.category} /></div>
            </div>))}</div>)}
      </Card>
      <ErrorAlert>{error}</ErrorAlert>
      {!!data.warnings.length && (
        <Collapsible>
          <Alert className="border-soon-line/50 bg-soon/50 text-soon-fg">
            <TriangleAlert />
            <AlertTitle className="flex items-center justify-between gap-2">{t('pl_warns', { n: data.warnings.length })}
              <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="h-7 text-soon-fg hover:bg-soon">{t('see_all')}<ChevronDown /></Button></CollapsibleTrigger></AlertTitle>
            <CollapsibleContent asChild><AlertDescription className="text-soon-fg">
              <ul className="mt-1 space-y-0.5">{data.warnings.map(w => <li key={`${w.ref}${w.detail}`}><b>{w.ref}</b> : {w.detail}</li>)}</ul></AlertDescription></CollapsibleContent>
          </Alert>
        </Collapsible>)}
      {draft && <DraftPanel draft={draft} diff={diff} act={act} />}
          <Section title={<>{t(draft ? 'pl_lines_draft' : 'pl_lines', { r: (draft || current)?.revision ?? 0 })} <span className="font-normal text-muted-foreground">· {lines.length}</span></>} flush
            action={<ToggleGroup type="single" variant="outline" size="sm" value={view} onValueChange={v => v && setView(v)}>
              <ToggleGroupItem value="tl" className="px-3">{t('tl')}</ToggleGroupItem><ToggleGroupItem value="tab" className="px-3">{t('table')}</ToggleGroupItem></ToggleGroup>}>
            {view === 'tl' ? <Timeline rows={data.execution} /> : <LinesTable lines={lines} slip={slip} onLink={l => act(api(`/api/plan/lignes/${l.id}/dossier`, {}))} />}
          </Section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
          <Budget fin={data.financement} />
          <Section title={t('pl_revs')} flush>
            <ol className="relative ms-5 border-s py-2">{data.versions.map(v => {
              const r = (data.revisions || []).find(x => x.revision === v.revision);
              return (
                <li key={v.id} className="relative py-2.5 ps-5 pe-4">
                  <span className={cn('absolute -start-[5px] top-4 size-2.5 rounded-full ring-4 ring-card', v.status === 'validé' ? 'bg-ok-line' : 'bg-soon-line')} />
                  <div className="flex justify-between gap-2"><b>{t('pl_rev', { r: v.revision })}</b><Pill tone={v.status === 'validé' ? 'ok' : 'soon'}>{v.status === 'validé' ? t('pl_validated', { d: dmy(v.validated_on) }) : t('pl_draft')}</Pill></div>
                  <div className="text-xs text-muted-foreground">{v.reason || ''} · {t('pl_nlines', { n: v.lignes })}{v.published_on ? ` · ${t('pl_published', { d: dmy(v.published_on) })}` : ''}
                    {r && v.revision > 0 ? ` · ${t('pl_rev_counts', { a: r.added, c: r.changed, d: r.removed })}` : ''}</div>
                  {v.status === 'validé' && !v.published_on && <PublishForm version={v} act={act} min={v.validated_on} max={todayIso} />}
                </li>);
            })}</ol>
          </Section>
      </div>
    </div>
  );
}

function DraftPanel({ draft, diff, act }) {
  const { t } = useApp();
  const none = !diff.added.length && !diff.changed.length && !diff.removed.length;
  return (
    <Section title={<span className="flex items-center gap-2"><GitCompareArrows className="size-4" />{t('pl_draft_title', { r: draft.revision })}</span>} description={t('pl_draft_note')} flush
      className="border-soon-line/50" action={<Button size="sm" onClick={() => act(api(`/api/plan/revisions/${draft.id}/validation`, {}))}><Check />{t('pl_validate')}</Button>}>
      {none ? <p className="px-5 py-4 text-[13px] text-muted-foreground">{t('pl_nodiff')}</p> : (
        <ul className="divide-y text-[13px]">
          {diff.added.map(l => <li key={`a${l.numero}`} className="flex gap-3 px-5 py-2.5"><Pill tone="ok">+</Pill><span className="flex-1"><b>{t('pl_added', { n: l.numero })}</b><span className="block text-muted-foreground" dir="auto">{l.objet}</span></span><span className="text-xs text-muted-foreground">{l.change_reason}</span></li>)}
          {diff.changed.map(c => <li key={`c${c.numero}${c.field}`} className="flex gap-3 px-5 py-2.5"><Pill tone="soon">~</Pill><span className="flex-1"><b>{t('pl_changed', { n: c.numero, f: c.field })}</b>
            <span className="block"><del className="text-late-fg">{JSON.stringify(c.before)}</del> → <ins className="text-ok-fg no-underline">{JSON.stringify(c.after)}</ins></span></span><span className="text-xs text-muted-foreground">{c.reason}</span></li>)}
          {diff.removed.map(l => <li key={`r${l.numero}`} className="flex gap-3 px-5 py-2.5"><Pill tone="late">−</Pill><span className="flex-1"><b>{t('pl_removed', { n: l.numero })}</b><span className="block text-muted-foreground" dir="auto">{l.objet}</span></span></li>)}
        </ul>)}
    </Section>
  );
}

function PublishForm({ version, act, min, max }) {
  const { t } = useApp();
  const submit = e => { e.preventDefault(); act(api(`/api/plan/versions/${version.id}/publication`, { day: new FormData(e.target).get('day') })); };
  return (
    <form onSubmit={submit} className="mt-2 flex items-end gap-2">
      <div className="grid gap-1"><Label className="text-xs">{t('pl_pub_on')}</Label><Input type="date" name="day" min={min} max={max} required className="h-8 w-40" /></div>
      <Button type="submit" size="sm" variant="outline" className="h-8">{t('d_save')}</Button>
    </form>
  );
}

const artLabel = a => a.replace(/^(\d{4}-\d+)\/art(\d+)$/, 'Décret $1, art. $2');
const digits = v => v.replace(/\D/g, '');

function Preparer({ prefillRef }) {
  const { t, lang, go, todayIso } = useApp();
  const ar = lang === 'ar';
  const year = Number(todayIso.slice(0, 4));
  const [form, setForm] = useState({ object: prefillRef ? `${t('pl_prefill')} ${prefillRef}` : '', category: 'fournitures_services', amount: '',
    financement: `budget AFI ${year + 1}`, debut_souhaite: '', urgent: false });
  const [res, setRes] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [planned, setPlanned] = useState(null);
  const [created, setCreated] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: k === 'amount' ? digits(e.target.value) : e.target.value }));
  const submit = e => {
    e.preventDefault();
    const need = { object: form.object, category: form.category, amount_ttc: form.amount === '' ? null : +form.amount, urgent: form.urgent };
    setBusy(true); setError(null); setPlanned(null); setCreated(null);
    Promise.all([api('/api/passation/prepare', need),
      api('/api/plan/propose', { ...need, financement: form.financement || null, debut_souhaite: form.debut_souhaite || null, dossier_ref: prefillRef || null })])
      .then(([prep, line]) => setRes({ need, prep, line })).catch(x => { setRes(null); setError(x.message); }).finally(() => setBusy(false));
  };
  const addToPlan = async () => {
    setError(null);
    try {
      const ligne = res.line.ligne, lineYear = Number(ligne.jalons.publication.slice(0, 4));
      const plan = await api(`/api/plan?year=${lineYear}`);
      const version = plan.draft || await api('/api/plan/revisions', { year: lineYear, reason: t('pl_reason_new') });
      await api(`/api/plan/revisions/${version.id}/lignes`, { ligne, reason: t('pl_reason_new') });
      setPlanned(lineYear);
    } catch (x) { setError(x.message); }
  };
  const createDossier = () => api('/api/passation/dossiers', res.need).then(setCreated).catch(x => setError(x.message));
  const missing = [...new Set([...(res?.prep.missing ?? []), ...(res?.line.missing ?? [])])];
  const p = res && !res.prep.missing.length ? res.prep.procedure : null;
  const line = res && !res.line.missing.length ? res.line.ligne : null;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
      <Card className="gap-0 py-0 shadow-none lg:sticky lg:top-20">
        <form onSubmit={submit}>
          <div className="border-b px-5 py-3.5"><h2 className="text-[15px] font-semibold">{t('pr_need')}</h2></div>
          <div className="grid gap-4 px-5 py-4">
            <div className="grid gap-1.5"><Label>{t('pa_obj')}</Label><Input required value={form.object} onChange={set('object')} dir="auto" /></div>
            <div className="grid gap-1.5"><Label>{t('pa_cat')}</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{CATS.map(c => <SelectItem key={c} value={c}>{t(`cat_${c}`)}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-1.5"><Label>{t('pa_amt')}</Label>
              <Input inputMode="numeric" className="num" placeholder="150 000" value={form.amount === '' ? '' : nf(+form.amount)} onChange={set('amount')} aria-invalid={missing.includes('amount_ttc') || undefined} /></div>
            <div className="grid gap-1.5"><Label>{t('pl_fin')}</Label><Input value={form.financement} onChange={set('financement')} /></div>
            <div className="grid gap-1.5"><Label>{t('pl_start')}</Label><Input type="date" required value={form.debut_souhaite} onChange={set('debut_souhaite')} /></div>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.urgent} onCheckedChange={v => setForm(f => ({ ...f, urgent: !!v }))} />{t('pa_urg')}</label>
          </div>
          <div className="border-t px-5 py-3.5"><Button type="submit" className="w-full" disabled={busy}><ListChecks />{busy ? t('loading') : t('pr_go')}</Button></div>
        </form>
      </Card>

      <div className="min-w-0 space-y-4" aria-live="polite">
        <ErrorAlert>{error}</ErrorAlert>
        {!res && !error && <Card className="border-dashed shadow-none"><Empty icon={FilePlus2} title={t('pr_empty_t')}>{t('pa_empty')}</Empty></Card>}
        {res && missing.length > 0 && <Alert className="border-soon-line/50 bg-soon/50 text-soon-fg"><Info /><AlertDescription className="text-soon-fg">{t('pl_missing', { f: missing.map(m => t(`plf_${m}`)).join(', ') })}</AlertDescription></Alert>}
        {p && <>
          <Card className="gap-0 py-0 shadow-none">
            <div className="border-b px-5 py-4"><h2 className="text-lg font-semibold" dir="auto">{res.prep.object}</h2><p className="text-[13px] text-muted-foreground">{ar ? p.label_ar : p.label_fr}</p></div>
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-3">
              <Fact label={t('pa_proc')}>{ar ? p.procedure_ar : p.procedure}</Fact>
              <Fact label={t('pa_comm')} sub={p.commission_article}>{(ar ? p.commission_ar : p.commission_fr) || t('pa_none')}</Fact>
              <Fact label={t('pa_range').split(':')[0]} sub={p.range_article}><span className={cn(p.position === 'in' && 'text-ok-fg')}>{t(`pa_${p.position}`, { a: nf(p.floor_ttc), b: nf(p.ceiling_ttc) })}</span></Fact>
            </div>
          </Card>
          <Section title={<span className="flex items-center gap-2"><Scale className="size-4" />{t('pr_law')}</span>} description={t('pr_law_sub')} flush>
            <ul className="divide-y">{p.basis.map((b, i) => (
              <Collapsible key={b.id} defaultOpen={i === 0} asChild><li>
                <CollapsibleTrigger className="group flex w-full items-center gap-3 px-5 py-3 text-start hover:bg-muted/50">
                  <BookMarked className="size-4 text-primary" /><span className="flex-1"><b>{b.label}</b>{b.path_fr[0] && <span className="block text-xs text-muted-foreground">{b.path_fr[0]}</span>}</span>
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" /></CollapsibleTrigger>
                <CollapsibleContent><blockquote className="mx-5 mb-3 border-s-2 border-primary/40 bg-muted/40 px-4 py-2.5 text-[13px] leading-relaxed" dir="auto">{ar && b.quote_ar ? b.quote_ar : b.quote}</blockquote></CollapsibleContent>
              </li></Collapsible>))}</ul>
          </Section>
        </>}
        <div className="grid gap-4 xl:grid-cols-2">
          {line && <Section title={t('pa_cal')} description={`${line.mode} · ${line.procedure} · ${kdt(line.cout_estime_kdt)}`} flush>
            <ol className="relative ms-6 border-s border-dashed py-2">{MILESTONES.map(m => (
              <li key={m} className="relative flex items-center gap-3 py-2 ps-5 pe-5">
                <span className="absolute -start-[5px] size-2.5 border border-dashed border-primary bg-card" />
                <span className="flex-1"><span className="block text-[13px] font-medium">{t(`ms_${m}`)}</span><span className="text-xs text-muted-foreground">{line.sources[m]}</span></span>
                <span className="num text-[13px] font-semibold">{dmy(line.jalons[m])}</span></li>))}</ol>
            {res.line.warnings.map(w => <p key={w} className="flex gap-2 border-t px-5 py-2.5 text-xs text-soon-fg"><Info className="size-3.5 shrink-0" />{w}</p>)}
          </Section>}
          {p && res.prep.pieces.length > 0 && <Section title={t('pa_pieces')} action={<span className="num text-xs text-muted-foreground">{res.prep.pieces.length}</span>} flush>
            <ul className="divide-y">{res.prep.pieces.map(x => (
              <li key={x.piece} className="flex items-start gap-3 px-5 py-2.5" title={x.quote}><Swatch state="wait" className="mt-1.5" />
                <span className="flex-1 text-[13px]"><b className="font-medium">{x.piece.charAt(0).toUpperCase() + x.piece.slice(1)}</b>{x.required_when && <span className="block text-xs text-muted-foreground">{x.required_when}</span>}</span>
                <span className="text-xs whitespace-nowrap text-muted-foreground">{artLabel(x.article)}</span></li>))}</ul>
            {res.prep.modeles.length > 0 && <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">{t('pa_mods')} : {res.prep.modeles.map(m => t(`mod_${m}`)).join(' · ')}</p>}
          </Section>}
        </div>
        {(p || line) && <Section title={t('pr_next')} description={t('pa_prop')} contentClassName="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border p-4"><div><b>{t('pr_plan')}</b><p className="text-[13px] text-muted-foreground">{t('pl_add_note')}</p></div>
            {planned ? <Button variant="outline" asChild className="mt-auto"><a href="#planification/plan"><Check />{t('pr_planned', { y: planned })}</a></Button>
              : <Button className="mt-auto" disabled={!line} onClick={addToPlan}><Plus />{t('pl_add')}</Button>}</div>
          {!prefillRef && <div className="flex flex-col gap-3 rounded-lg border p-4"><div><b>{t('pr_dossier')}</b><p className="text-[13px] text-muted-foreground">{t('pr_dossier_note')}</p></div>
            {created ? <Button variant="outline" className="mt-auto" onClick={() => go(`dossier/${created.id}`)}><Check />{t('pr_created', { r: created.ref })}</Button>
              : <Button className="mt-auto" disabled={!p?.commission} onClick={createDossier}><Plus />{t('pa_create')}</Button>}</div>}
        </Section>}
      </div>
    </div>
  );
}

export default function Planification({ tab, prefillRef }) {
  const { t, go } = useApp();
  const cur = tab === 'preparer' ? 'preparer' : 'plan';
  return (
    <>
      <PageHeader title={t(cur === 'plan' ? 'nav_plan_annuel' : 'nav_prep')} description={t(cur === 'plan' ? 'plan_d' : 'prep_d')} />
      <Tabs value={cur} onValueChange={v => go(`planification/${v}`)} className="gap-4">
        <TabsList className="h-9"><TabsTrigger value="plan" className="px-3">{t('pt_plan')}</TabsTrigger><TabsTrigger value="preparer" className="px-3">{t('pt_prep')}</TabsTrigger></TabsList>
        <TabsContent value="plan"><PlanAnnuel /></TabsContent>
        <TabsContent value="preparer"><Preparer key={prefillRef} prefillRef={prefillRef} /></TabsContent>
      </Tabs>
    </>
  );
}
