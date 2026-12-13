// Échéancier: every open deadline the rules compute, as a list grouped by week or as a month calendar. Each one carries its
// category (an internal AFI deadline is never drawn like a regulatory one) and opens its dossier.
import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { dmy, useApp, useFetch } from '@/lib.jsx';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Empty, ErrorAlert, Loading, PageHeader, Section } from '@/components/page.jsx';
import { CatBadge, RelDays, Swatch } from '@/components/status.jsx';

const CATS = ['all', 'reglementaire', 'contractuel', 'interne'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monday = s => { const d = new Date(`${s}T00:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

function ListView({ rows }) {
  const { t, lang } = useApp();
  const groups = useMemo(() => {
    const late = rows.filter(r => r.days < 0), out = [];
    if (late.length) out.push({ key: 'late', label: t('ech_overdue'), rows: late });
    const by = {};
    rows.filter(r => r.days >= 0).forEach(r => { (by[monday(r.due)] ||= []).push(r); });
    Object.keys(by).sort().forEach(k => out.push({ key: k, label: t('ech_week', { d: dmy(k) }), rows: by[k] }));
    return out;
  }, [rows, t]);
  if (!rows.length) return <Card className="shadow-none"><Empty icon={CalendarDays}>{t('ech_none')}</Empty></Card>;
  return (
    <div className="space-y-4">
      {groups.map(g => (
        <Section key={g.key} title={<span className="flex items-center gap-2">{g.key === 'late' && <span className="size-2 rounded-full bg-late-line" />}{g.label}</span>}
          action={<span className="num text-xs text-muted-foreground">{t('ech_count', { n: g.rows.length })}</span>} flush>
          <ul className="divide-y">
            {g.rows.map(r => (
              <li key={`${r.dossier_id}-${r.rule_id}`}>
                <a href={`#dossier/${r.dossier_id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-muted/50 sm:grid-cols-[auto_7rem_1fr_auto_5rem]">
                  <Swatch state={r.state} provisional={r.provisional} />
                  <span className="font-semibold">{r.ref}</span>
                  <span className="col-span-2 min-w-0 sm:col-span-1">
                    <span className="line-clamp-1">{lang === 'ar' ? r.label_ar : r.label_fr}</span>
                    {r.confirm && <span className="text-xs text-soon-fg">{t('d_prov')} · {dmy(r.confirm.value)}</span>}
                  </span>
                  <span className="hidden items-center gap-2 sm:flex"><span className="num text-[13px] text-muted-foreground">{dmy(r.due)}</span><CatBadge c={r.category} /></span>
                  <span className="text-end"><RelDays days={r.days} state={r.state} /></span>
                </a>
              </li>))}
          </ul>
        </Section>))}
    </div>
  );
}

function MonthView({ rows }) {
  const { t, lang, todayIso, go } = useApp();
  const [cursor, setCursor] = useState(() => todayIso.slice(0, 7));
  const first = new Date(`${cursor}-01T00:00:00`);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const byDay = useMemo(() => { const m = {}; rows.forEach(r => { (m[r.due] ||= []).push(r); }); return m; }, [rows]);
  const move = n => { const d = new Date(first); d.setMonth(d.getMonth() + n); setCursor(iso(d).slice(0, 7)); };
  const loc = lang === 'ar' ? 'ar-TN' : 'fr-FR';
  const weekdays = days.slice(0, 7).map(d => d.toLocaleDateString(loc, { weekday: 'short' }));
  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <h2 className="text-[15px] font-semibold capitalize">{first.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</h2>
        <div className="ms-auto flex items-center gap-1">
          <Button variant="outline" size="icon" className="size-8" onClick={() => move(-1)} aria-label={t('prev')}><ChevronLeft className="rtl:rotate-180" /></Button>
          <Button variant="outline" size="sm" className="h-8" onClick={() => setCursor(todayIso.slice(0, 7))}>{t('today_btn')}</Button>
          <Button variant="outline" size="icon" className="size-8" onClick={() => move(1)} aria-label={t('next')}><ChevronRight className="rtl:rotate-180" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground">
        {weekdays.map((w, i) => <div key={i} className="py-2 capitalize">{w}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const key = iso(d), items = byDay[key] || [], other = key.slice(0, 7) !== cursor, today = key === todayIso;
          return (
            <div key={key} className={cn('min-h-28 border-b border-e p-1.5 [&:nth-child(7n)]:border-e-0', other && 'bg-muted/30', i >= 35 && 'border-b-0')}>
              <div className={cn('num mb-1 flex size-6 items-center justify-center rounded-full text-xs', today ? 'bg-primary font-semibold text-primary-foreground' : other ? 'text-muted-foreground/60' : 'text-muted-foreground')}>{d.getDate()}</div>
              <div className="space-y-1">
                {items.slice(0, 3).map(r => (
                  <Tooltip key={`${r.dossier_id}-${r.rule_id}`}><TooltipTrigger asChild>
                    <button type="button" onClick={() => go(`dossier/${r.dossier_id}`)}
                      className={cn('flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-start text-[11px] font-medium',
                        r.state === 'late' ? 'hatch-late text-late-fg' : r.state === 'soon' ? 'bg-soon text-soon-fg' : 'bg-accent text-accent-foreground',
                        r.provisional && 'outline-1 outline-dashed outline-muted-foreground/60', r.category === 'interne' && 'ring-1 ring-late-line/40')}>
                      <span className="truncate">{r.ref}</span></button>
                  </TooltipTrigger><TooltipContent>{r.ref} · {lang === 'ar' ? r.label_ar : r.label_fr} · {t(`cat_${r.category}`)}</TooltipContent></Tooltip>))}
                {items.length > 3 && <div className="px-1.5 text-[11px] text-muted-foreground">+{items.length - 3}</div>}
              </div>
            </div>);
        })}
      </div>
    </Card>
  );
}

export default function Echeances() {
  const { t, role } = useApp();
  const [scope, setScope] = useState(role === 'dg' ? 'all' : 'mine');
  const [cat, setCat] = useState('all');
  const [view, setView] = useState('list');
  const { data, error } = useFetch(`/api/alertes${scope === 'mine' ? `?charge=${encodeURIComponent('S. Ben Ali')}` : ''}`);
  if (!data) return error ? <ErrorAlert>{error}</ErrorAlert> : <Loading />;
  const rows = data.filter(r => cat === 'all' || r.category === cat).sort((a, b) => a.days - b.days);
  const late = data.filter(r => r.days < 0).length, week = data.filter(r => r.days >= 0 && r.days <= 7).length;
  return (
    <>
      <PageHeader title={t('ech_title')} description={t('ech_sub')}
        actions={<ToggleGroup type="single" variant="outline" size="sm" value={view} onValueChange={v => v && setView(v)}>
          <ToggleGroupItem value="list" className="gap-1.5 px-3"><List />{t('ech_list')}</ToggleGroupItem>
          <ToggleGroupItem value="cal" className="gap-1.5 px-3"><CalendarDays />{t('ech_cal')}</ToggleGroupItem>
        </ToggleGroup>} />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={scope} onValueChange={setScope}><TabsList className="h-8">
          <TabsTrigger value="mine" className="px-3 text-[13px]">{t('ech_mine')}</TabsTrigger>
          <TabsTrigger value="all" className="px-3 text-[13px]">{t('ech_all')}</TabsTrigger></TabsList></Tabs>
        <Tabs value={cat} onValueChange={setCat}><TabsList className="h-8">
          {CATS.map(c => <TabsTrigger key={c} value={c} className="px-3 text-[13px]">{c === 'all' ? t('tk_all') : t(`cat_${c}`)}</TabsTrigger>)}</TabsList></Tabs>
        <span className="ms-auto flex gap-4 text-[13px] text-muted-foreground">
          <span><b className="num text-late-fg">{late}</b> {t('lg_late').toLowerCase()}</span>
          <span><b className="num text-soon-fg">{week}</b> {t('kpi_7').toLowerCase()}</span>
          <span><b className="num text-foreground">{data.length}</b> {t('total').toLowerCase()}</span>
        </span>
      </div>
      {view === 'list' ? <ListView rows={rows} /> : <MonthView rows={rows} />}
    </>
  );
}
