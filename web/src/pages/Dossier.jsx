// A dossier: its title block (facts, procedure track with estimated dates), then tabs « Suivi et délais », « Documents »,
// « Exécution » and « Historique ». Amine opens docked with this dossier selected.
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft, BellRing, CalendarClock, Check, ChevronDown, CircleAlert, FileClock, Info, Layers, Pencil, RefreshCw, Send, Sparkles, X,
} from 'lucide-react';
import { api, dmy, mdt, useApp, useFetch } from '@/lib.jsx';
import { onLive } from '@/live.js';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Empty, ErrorAlert, Fact, Loading, Section } from '@/components/page.jsx';
import { CatBadge, PhaseBadge, Pill, RelDays, Swatch } from '@/components/status.jsx';
import { openAgent } from '@/components/amine.jsx';
import DossierDocuments from '@/components/DossierDocuments.jsx';
import DossierExecution from '@/components/DossierExecution.jsx';

const DECISIONS = ['approuvé', 'approuvé avec réserves', 'ajourné', 'refusé'];
const TRACK_AT = [0, 1, 3, 4, 6, 7];  // dossier phase → current step of the 8-step track
const WHEN = ['plan', 'tunepsInsertion', 'opening', 'eval_sent', 'cm_date', null, 'signature', null];
const SINCE = { 1: 'tunepsInsertion', 2: 'eval_sent' };

/** The procedure track: eight steps, done ones solid navy, the current one hatched when late, future ones dashed with
 * their estimated date (« ≈ »), the estimate's reasoning on hover. */
function Track({ d, dates }) {
  const { t } = useApp();
  const cur = TRACK_AT[d.phase];
  return (
    <ol className="grid grid-cols-4 gap-y-4 sm:grid-cols-8">
      {WHEN.map((k, i) => {
        const f = d.forecast?.[i], done = i < cur, now = i === cur;
        const real = k && dates[k] ? dmy(dates[k].value) : f?.real ? dmy(f.real) : '';
        const marker = (
          <span className={cn('relative z-10 flex size-6 items-center justify-center rounded-full border-2 text-[11px] font-semibold',
            done && 'border-primary bg-primary text-primary-foreground',
            now && (d.state === 'late' ? 'hatch-late border-late-line text-late-fg' : 'border-primary bg-card text-primary'),
            !done && !now && 'border-dashed border-muted-foreground/50 bg-card text-muted-foreground')}>
            {done ? <Check className="size-3.5" /> : i + 1}</span>);
        return (
          <li key={i} className="relative flex flex-col items-start gap-1.5 pe-2">
            {i < WHEN.length - 1 && <span aria-hidden="true" className={cn('absolute start-6 top-3 h-0.5 w-[calc(100%-1.5rem)]',
              i < cur ? 'bg-primary' : 'border-t-2 border-dashed border-muted-foreground/30 bg-transparent')} />}
            {marker}
            <span className={cn('text-[12.5px] leading-tight', now ? 'font-semibold' : done ? 'font-medium' : 'text-muted-foreground')}>{t(`st_${i}`)}</span>
            {real && <span className="num text-xs text-muted-foreground">{real}</span>}
            {!real && f?.estimate && (
              <Tooltip><TooltipTrigger asChild>
                <span className={cn('num cursor-help text-xs underline decoration-dotted underline-offset-2', f.late || f.after_j120 ? 'text-late-fg' : 'text-muted-foreground')}>≈ {dmy(f.estimate)}</span>
              </TooltipTrigger><TooltipContent className="max-w-xs">{f.source}{f.late ? ` · ${t('fc_late')}` : ''}{f.after_j120 ? ` · ${t('fc_j120')}` : ''}</TooltipContent></Tooltip>)}
          </li>);
      })}
    </ol>
  );
}

function Header({ d }) {
  const { t, lang, today, relD } = useApp();
  const dates = Object.fromEntries(d.dates.filter(x => x.value).map(x => [x.kind, x]));
  const since = SINCE[d.phase] && dates[SINCE[d.phase]];
  const j120 = d.echeances.find(e => e.rule_id === 'j120');
  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 pt-5 pb-4">
        <div className="min-w-0 flex-1 basis-96">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">{d.ref}</h1>
            <PhaseBadge phase={d.phase} />
            {d.state === 'late' && <Pill tone="late" className="hatch-late">{t('lg_late')}</Pill>}
            {d.provisional && <Pill tone="wait" dashed>{t('lg_prov')}</Pill>}
            {d.hors_plan && <Pill tone="soon">{t('hors_plan')}</Pill>}
            {d.infructueux && <Pill tone="late">{t('infructueux')}</Pill>}
            {d.attempt > 1 && <Pill tone="info">#{d.attempt}</Pill>}
          </div>
          <p className="mt-1.5 max-w-4xl text-[14.5px] leading-relaxed text-muted-foreground" dir="auto">{d.objet}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><a href="#portefeuille"><ArrowLeft className="rtl:rotate-180" />{t('back')}</a></Button>
          <Button size="sm" onClick={openAgent}><Sparkles />{t('ask_amine')}</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-y bg-muted/30 px-5 py-4 md:grid-cols-4 xl:grid-cols-5">
        <Fact label={t('insp_phase')} sub={since ? t('d_since', { n: Math.round((today - new Date(`${since.value}T00:00:00`)) / 864e5) }) : null}>{t(`ph_${d.phase}`)}</Fact>
        <Fact label={t('facts_amount')} sub={t('d_lots', { n: d.lots.length })}>{d.amount == null ? <span className="text-muted-foreground">{t('d_noamt')}</span> : <span className="num">{mdt(d.amount)} <small className="text-xs font-normal text-muted-foreground">MDT</small></span>}</Fact>
        <Fact label={t('facts_owner')} sub={t('ao_svc')}>{d.charge}</Fact>
        <Fact label={t('facts_j120')} sub={j120 ? relD(j120.days) : null}><span className={cn('num', j120?.days < 0 && 'text-late-fg')}>{j120 ? dmy(j120.due) : '—'}</span></Fact>
        <Fact label={t('facts_next')} className="col-span-2 md:col-span-4 xl:col-span-1"
          sub={d.next ? <span className="flex items-center gap-1.5"><span className="num">{dmy(d.next.due)}</span><CatBadge c={d.next.category} /></span> : null}>
          {d.next ? <span className="flex items-center gap-2"><span className="truncate">{lang === 'ar' ? d.next.label_ar : d.next.label_fr}</span></span> : '—'}</Fact>
      </div>
      <div className="px-5 py-5"><Track d={d} dates={dates} /></div>
    </Card>
  );
}

/** The event that moves the dossier to its next phase, recorded by the chargé. */
function NextStep({ d, onChange }) {
  const { t, todayIso: iso } = useApp();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState(DECISIONS[0]);
  if (!d.next_events.length) return d.phase === 5
    ? <Alert className="border-ok-line/40 bg-ok/60 text-ok-fg"><Check /><AlertDescription className="text-ok-fg">{t('ne_done')}</AlertDescription></Alert> : null;
  const submit = kind => e => {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true); setError(null);
    api(`/api/dossiers/${d.id}/events`, { kind, value: f.get('value'), decision: kind === 'cm_date' ? decision : null })
      .then(onChange).catch(x => setError(x.message)).finally(() => setBusy(false));
  };
  return (
    <Section title={t('ne_title')} action={<span className="flex items-center gap-1.5 text-xs text-muted-foreground"><PhaseBadge phase={d.phase} />→<PhaseBadge phase={Math.min(d.phase + 1, 5)} /></span>}
      className="border-primary/30 ring-1 ring-primary/10" contentClassName="space-y-3">
      {d.next_events.map(kind => (
        <form key={kind} className="space-y-3" onSubmit={submit(kind)}>
          <div><div className="font-medium">{t(`dk_${kind}`)}</div><p className="text-[13px] text-muted-foreground">{t(`ne_${kind}`)}</p></div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1.5"><Label htmlFor={`ne-${kind}`} className="text-xs">{t('pa_date')}</Label>
              <Input id={`ne-${kind}`} name="value" type="date" required defaultValue={iso} max={kind === 'opening' ? undefined : iso} className="w-44" /></div>
            {kind === 'cm_date' && <div className="grid gap-1.5"><Label className="text-xs">{t('ne_decision')}</Label>
              <Select value={decision} onValueChange={setDecision}><SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
                <SelectContent>{DECISIONS.map(x => <SelectItem key={x} value={x}>{t(`dec_${x}`)}</SelectItem>)}</SelectContent></Select></div>}
            <Button type="submit" disabled={busy}><Check />{t('ne_record')}</Button>
          </div>
        </form>))}
      <ErrorAlert>{error}</ErrorAlert>
    </Section>
  );
}

function Deadlines({ d }) {
  const { t, lang } = useApp();
  const ech = d.echeances.filter(e => e.alert || e.rule_id === 'j120').sort((a, b) => a.days - b.days);
  return (
    <Section title={t('rail_dl')} description={t('d_tap')} flush>
      {!ech.length ? <Empty icon={CalendarClock}>{t('d_noech')}</Empty> : (
        <ul className="divide-y">
          {ech.map(e => (
            <Collapsible key={e.rule_id} asChild>
              <li>
                <CollapsibleTrigger className="group flex w-full items-center gap-3 px-5 py-3 text-start hover:bg-muted/50">
                  <Swatch state={e.state === 'done' ? 'ok' : e.state} provisional={e.provisional && e.state !== 'done'} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{lang === 'ar' ? e.label_ar : (e.note_fr || e.label_fr)}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="num">{dmy(e.due)}</span><CatBadge c={e.category} />{e.provisional && <Pill tone="wait" dashed>{t('d_prov')}</Pill>}</span>
                  </span>
                  {e.state === 'done' ? <Pill tone="ok"><Check className="size-3" /></Pill> : <RelDays days={e.days} state={e.state} />}
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ol className="mx-5 mb-3 space-y-1 rounded-md border bg-muted/40 px-4 py-2.5 text-[13px]">
                    <li className="text-xs font-medium text-muted-foreground">{t('d_steps')}</li>
                    {e.steps.map((x, i) => <li key={i} className="flex justify-between gap-4"><span>{x.text}</span><b className="num">{x.date}</b></li>)}
                  </ol>
                </CollapsibleContent>
              </li>
            </Collapsible>))}
        </ul>
      )}
    </Section>
  );
}

function DateRow({ x, onChange }) {
  const { t } = useApp();
  const [fixing, setFixing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const post = (url, body) => { setBusy(true); setError(null); api(url, body).then(v => { setFixing(false); onChange(v); }).catch(e => setError(e.message)).finally(() => setBusy(false)); };
  const submit = e => { e.preventDefault(); const f = new FormData(e.target); post(`/api/dates/${x.id}/correct`, { value: f.get('value'), reason: f.get('reason') || null }); };
  return (
    <li className="px-5 py-3">
      <div className="flex items-start gap-3">
        <Swatch state="ok" provisional={!x.confirmed} className="mt-1.5" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{t(`dk_${x.kind}`)}</span><span className="num font-semibold">{dmy(x.value)}</span></div>
          <div className="text-xs text-muted-foreground">
            {x.confirmed ? `${t(x.corrected ? 'd_corr' : 'd_ok')}${x.decided_by ? ` ${t('d_by', { a: x.decided_by })}` : ''}` : t('d_prov')}{x.reason ? ` · « ${x.reason} »` : ''}</div>
          {x.source && <div className="truncate text-xs text-muted-foreground/80" dir="auto" title={x.source}>{t('source')} : {x.source}</div>}
          {x.doubt && !x.confirmed && <div className="mt-1 text-xs text-soon-fg">{x.doubt}</div>}
          {fixing ? (
            <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
              <Input name="value" type="date" required defaultValue={x.value} className="h-8 w-40" autoFocus aria-label={t(`dk_${x.kind}`)} />
              <Input name="reason" placeholder={t('d_reason')} className="h-8 min-w-40 flex-1" aria-label={t('d_reason')} />
              <Button size="sm" type="submit" disabled={busy}>{t('d_save')}</Button>
              <Button size="icon" variant="ghost" className="size-8" type="button" aria-label={t('ex_cancel')} onClick={() => setFixing(false)}><X /></Button>
            </form>
          ) : (
            <div className="mt-1.5 flex gap-1.5">
              {!x.confirmed && <Button size="sm" className="h-7" disabled={busy} onClick={() => post(`/api/dates/${x.id}/confirm`, {})}><Check />{t('d_confirm')}</Button>}
              <Button size="sm" variant="ghost" className="h-7 text-muted-foreground" onClick={() => setFixing(true)}><Pencil />{t('d_fix')}</Button>
            </div>)}
          <ErrorAlert className="mt-2">{error}</ErrorAlert>
        </div>
      </div>
    </li>
  );
}

const TONE = { sent: 'ok', preview: 'soon', queued: 'soon', failed: 'late' };
function Rappels({ id }) {
  const { t, lang } = useApp();
  const { data, error, reload } = useFetch(`/api/dossiers/${id}/rappels`);
  const [busy, setBusy] = useState(false);
  const run = () => { setBusy(true); api('/api/alarmes/run', {}).then(reload).finally(() => setBusy(false)); };
  const canal = c => (c === 'sms' ? 'SMS' : t('db_email'));
  return (
    <Section title={t('rp_title')} flush action={<Button variant="outline" size="sm" disabled={busy} onClick={run}><RefreshCw className={cn(busy && 'animate-spin')} />{t('rp_run')}</Button>}>
      <ErrorAlert className="m-4">{error}</ErrorAlert>
      {data && (!data.channels.email || !data.channels.sms) && (
        <p className="flex items-start gap-2 border-b bg-soon/40 px-5 py-2.5 text-xs text-soon-fg"><Info className="mt-px size-3.5 shrink-0" />
          {t('rp_unconf', { c: [!data.channels.email && t('db_email'), !data.channels.sms && 'SMS'].filter(Boolean).join(', ') })}</p>)}
      {!data ? <div className="p-5 text-sm text-muted-foreground">{t('loading')}</div> : !data.echeances.length ? <Empty icon={BellRing}>{t('rp_none')}</Empty> : (
        <ul className="divide-y">
          {data.echeances.map(e => (
            <li key={e.rule_id} className="px-5 py-3">
              <div className="flex items-center gap-3"><Swatch state={e.state === 'done' ? 'ok' : e.state} />
                <span className="flex-1 font-medium">{lang === 'ar' ? e.label_ar : e.label_fr}</span><span className="num text-xs text-muted-foreground">{dmy(e.due)}</span></div>
              <ol className="ms-6 mt-2 flex flex-wrap gap-1.5">
                {e.levels.map(lv => (
                  <Tooltip key={lv.level}><TooltipTrigger asChild>
                    <li className={cn('flex h-6 items-center gap-1 rounded-md border px-2 text-[11.5px]', lv.reached ? 'border-primary/40 bg-accent text-accent-foreground' : 'border-dashed text-muted-foreground')}>
                      <b>{lv.level}</b><span className="num">{dmy(lv.on).slice(0, 5)}</span>
                      {lv.outbox.map((o, i) => <span key={i} className={cn('size-1.5 rounded-full', o.status === 'sent' ? 'bg-ok-line' : o.status === 'failed' ? 'bg-late-line' : 'bg-soon-line')} />)}
                    </li></TooltipTrigger>
                    <TooltipContent className="max-w-xs">{lv.canaux.map(canal).join(' + ')} · {lv.people.length ? lv.people.map(p => `${p.user} (${t(`own_${p.role}`)})`).join(', ') : t('rp_nobody')}
                      {lv.outbox.map(o => ` · ${canal(o.canal)} : ${t(`al_${o.status}`)}`).join('')}</TooltipContent></Tooltip>))}
              </ol>
            </li>))}
        </ul>)}
      <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">{t('db_alarms_note')}</p>
    </Section>
  );
}

const TR = {
  fr: { title: 'Transmissions aux commissions', none: 'Aucune transmission enregistrée.', add: 'Enregistrer', commission: 'Commission', kind: 'Étape', on: 'Date',
    pieces: 'Pièces (séparées par des virgules)', reserves: 'Réserves', decision: 'Avis', due: 'avis attendu le {d} (art. 72)', by: 'par {a}', def: 'Commission de contrôle des marchés compétente' },
  ar: { title: 'الإحالات على اللجان', none: 'لا توجد إحالات مسجلة.', add: 'تسجيل', commission: 'اللجنة', kind: 'المرحلة', on: 'التاريخ', pieces: 'الوثائق (مفصولة بفواصل)',
    reserves: 'التحفظات', decision: 'الرأي', due: 'الرأي منتظر يوم {d} (الفصل 72)', by: 'من طرف {a}', def: 'لجنة مراقبة الصفقات المختصة' },
};
const KINDS_AR = { envoi: 'إحالة الملف', retour_incomplet: 'إرجاع لعدم الاكتمال (تحفظات)', renvoi_complet: 'إعادة الإحالة كاملا', avis: 'استلام الرأي' };

/** Transmissions to the commissions (story 113): a log people keep; the app never transmits anything. */
function Transmissions({ dossierId }) {
  const { lang, todayIso } = useApp();
  const x = TR[lang] || TR.fr;
  const { data, reload } = useFetch(`/api/dossiers/${dossierId}/transmissions`);
  const [form, setForm] = useState({ commission: x.def, kind: 'envoi', on: todayIso, pieces: '', reserves: '', decision: '' });
  const [error, setError] = useState(null);
  const submit = async e => {
    e.preventDefault(); setError(null);
    try {
      await api(`/api/dossiers/${dossierId}/transmissions`, { ...form, pieces: form.pieces.split(',').map(s => s.trim()).filter(Boolean), reserves: form.reserves || null, decision: form.decision || null });
      setForm(f => ({ ...f, pieces: '', reserves: '', decision: '' })); reload();
    } catch (err) { setError(err.message); }
  };
  if (!data) return null;
  const kindLabel = k => (lang === 'ar' ? KINDS_AR[k] : data.kinds[k]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <Section title={x.title} flush action={<span className="num text-xs text-muted-foreground">{data.items.length}</span>}>
      {!data.items.length ? <Empty icon={Send} className="py-6">{x.none}</Empty> : (
        <ol className="relative ms-5 border-s py-2">
          {data.items.map(i => (
            <li key={i.id} className="relative py-2 ps-5 pe-5">
              <span className={cn('absolute -start-[5px] top-3.5 size-2.5 rounded-full ring-4 ring-card', i.kind === 'retour_incomplet' ? 'bg-late-line' : i.kind === 'avis' ? 'bg-ok-line' : 'bg-primary')} />
              <div className="flex justify-between gap-3"><span className="font-medium">{kindLabel(i.kind)}{i.decision ? ` · ${i.decision}` : ''}</span><span className="num text-xs text-muted-foreground">{dmy(i.on)}</span></div>
              <div className="text-xs text-muted-foreground" dir="auto">{i.commission}{i.pieces.length ? ` · ${i.pieces.join(', ')}` : ''}{i.reserves ? ` · « ${i.reserves} »` : ''}
                {i.avis_attendu ? ` · ${x.due.replace('{d}', dmy(i.avis_attendu))}` : ''} · {x.by.replace('{a}', i.actor)}</div>
            </li>))}
        </ol>)}
      <form onSubmit={submit} className="grid gap-3 border-t bg-muted/30 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="grid gap-1.5 sm:col-span-2"><Label className="text-xs">{x.commission}</Label><Input value={form.commission} onChange={set('commission')} required /></div>
        <div className="grid gap-1.5"><Label className="text-xs">{x.kind}</Label>
          <Select value={form.kind} onValueChange={v => setForm(f => ({ ...f, kind: v }))}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.keys(data.kinds).map(k => <SelectItem key={k} value={k}>{kindLabel(k)}</SelectItem>)}</SelectContent></Select></div>
        <div className="grid gap-1.5"><Label className="text-xs">{x.on}</Label><Input type="date" value={form.on} max={todayIso} onChange={set('on')} required /></div>
        {form.kind !== 'avis' && <div className="grid gap-1.5 sm:col-span-2"><Label className="text-xs">{x.pieces}</Label><Input value={form.pieces} onChange={set('pieces')} /></div>}
        {form.kind === 'retour_incomplet' && <div className="grid gap-1.5 sm:col-span-2"><Label className="text-xs">{x.reserves}</Label><Input value={form.reserves} onChange={set('reserves')} required /></div>}
        {form.kind === 'avis' && <div className="grid gap-1.5 sm:col-span-2"><Label className="text-xs">{x.decision}</Label><Input value={form.decision} onChange={set('decision')} /></div>}
        <div className="flex items-end"><Button type="submit" size="sm">{x.add}</Button></div>
        {error && <p role="alert" className="text-xs text-late-fg sm:col-span-full">{error}</p>}
      </form>
    </Section>
  );
}

function Lots({ d }) {
  const { t } = useApp();
  if (!d.lots.length) return null;
  return (
    <Section title={t('lots_title')} flush action={<span className="num text-xs text-muted-foreground">{d.lots.length}</span>}>
      <Table>
        <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="ps-5 text-xs">{t('lot', { n: '' }).trim()}</TableHead><TableHead className="text-xs">{t('attributaire')}</TableHead>
          <TableHead className="pe-5 text-end text-xs">{t('amount')} (MDT)</TableHead></TableRow></TableHeader>
        <TableBody>{d.lots.map(l => (
          <TableRow key={l.id}><TableCell className="ps-5 font-medium">{l.num}</TableCell>
            <TableCell dir="auto">{l.infructueux ? <Pill tone="late">{t('infructueux')}</Pill> : l.attributaire || <span className="text-muted-foreground">—</span>}</TableCell>
            <TableCell className="num pe-5 text-end">{l.amount == null ? '—' : mdt(l.amount)}</TableCell></TableRow>))}</TableBody>
      </Table>
    </Section>
  );
}

function Suivi({ d, changed }) {
  const { t } = useApp();
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <NextStep d={d} onChange={changed} />
        <Deadlines d={d} />
        {d.phase >= 2 && <Transmissions dossierId={d.id} />}
      </div>
      <div className="space-y-4">
        {d.flags.map((f, i) => (
          <Alert key={i} className={f.level === 'info' ? 'border-info-line/30 bg-info/60' : 'border-late-line/40 bg-late/50 text-late-fg'}>
            {f.level === 'info' ? <Info /> : <CircleAlert />}
            <AlertDescription className={f.level === 'info' ? '' : 'text-late-fg'}><span>{f.text}</span><span className="block text-xs opacity-80">{f.source}</span></AlertDescription>
          </Alert>))}
        <Rappels id={d.id} />
        <Section title={t('rail_refs')} flush>
          {!d.dates.some(x => x.value) ? <Empty icon={FileClock}>{t('d_nodates')}</Empty>
            : <ul className="divide-y">{d.dates.filter(x => x.value).map(x => <DateRow key={x.id} x={x} onChange={changed} />)}</ul>}
        </Section>
        <Lots d={d} />
      </div>
    </div>
  );
}

/** Every change made to this dossier (audit log, append-only). */
function History({ id }) {
  const { t } = useApp();
  const { data: rows, error } = useFetch(`/api/dossiers/${id}/history`);
  return (
    <Section title={t('h_title')} description={t('h_sub')} flush>
      <ErrorAlert className="m-4">{error}</ErrorAlert>
      {!rows ? <div className="p-5 text-sm text-muted-foreground">{t('loading')}</div> : !rows.length ? <Empty icon={Layers}>{t('h_none')}</Empty> : (
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent">{['h_at', 'h_who', 'h_what', 'h_change'].map(k => <TableHead key={k} className="text-xs first:ps-5">{t(k)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{[...rows].reverse().map((r, i) => (
            <TableRow key={i}>
              <TableCell className="num ps-5 align-top whitespace-nowrap text-muted-foreground">{r.at.slice(0, 16).replace('T', ' ')}</TableCell>
              <TableCell className="align-top">{r.actor}</TableCell>
              <TableCell className="align-top whitespace-normal"><div className="font-medium">{r.action}</div><div className="text-xs text-muted-foreground" dir="auto">{r.target}</div></TableCell>
              <TableCell className="align-top whitespace-normal" dir="auto">
                {r.before != null && <del className="me-2 rounded bg-late/60 px-1 text-late-fg">{r.before}</del>}
                {r.after != null && <ins className="rounded bg-ok/70 px-1 text-ok-fg no-underline">{r.after}</ins>}
                {r.reason && <div className="mt-1 text-xs text-muted-foreground">« {r.reason} »</div>}</TableCell>
            </TableRow>))}</TableBody>
        </Table>)}
    </Section>
  );
}

export default function Dossier({ id, tab }) {
  const { t, reload, go } = useApp();
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => api(`/api/dossiers/${id}`).then(setD).catch(e => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(() => { load(); }), [load]);
  if (error) return <ErrorAlert>{error}</ErrorAlert>;
  if (!d) return <Loading rows={3} />;
  const changed = v => { setD(v); reload(); };
  const current = ['suivi', 'documents', 'execution', 'historique'].includes(tab) ? tab : 'suivi';
  return (
    <>
      <Header d={d} />
      <Tabs value={current} onValueChange={v => go(`dossier/${d.id}/${v}`)} className="gap-4">
        <TabsList className="h-9 w-full justify-start overflow-x-auto sm:w-auto" aria-label={t('tab_label')}>
          <TabsTrigger value="suivi" className="px-3">{t('tab_suivi')}</TabsTrigger>
          <TabsTrigger value="documents" className="px-3">{t('tab_docs')}</TabsTrigger>
          <TabsTrigger value="execution" className="px-3">{t('tab_exec')}</TabsTrigger>
          <TabsTrigger value="historique" className="px-3">{t('tab_hist')}</TabsTrigger>
        </TabsList>
        <TabsContent value="suivi"><Suivi d={d} changed={changed} /></TabsContent>
        <TabsContent value="documents"><div className="legacy legacy-embed"><DossierDocuments d={d} /></div></TabsContent>
        <TabsContent value="execution"><div className="legacy legacy-embed"><DossierExecution d={d} /></div></TabsContent>
        <TabsContent value="historique"><History id={d.id} /></TabsContent>
      </Tabs>
    </>
  );
}
