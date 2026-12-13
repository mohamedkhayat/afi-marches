// Alarmes et canaux (SPEC module 30): the channels' state, the outbox, the 8:00 digest and the recipients with their consent.
// Internal reminders to AFI staff only; nothing here notifies a bidder or the titulaire of a marché.
import Health from '@/components/health.jsx';
import { useState } from 'react';
import { CheckCircle2, Inbox, Mail, MessageSquareText, Pencil, Play, Plus, Send, UserPlus, Users, XCircle } from 'lucide-react';
import { api, useApp, useFetch } from '@/lib.jsx';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Empty, ErrorAlert, Loading, PageHeader, Section } from '@/components/page.jsx';
import { Pill } from '@/components/status.jsx';

const ROLES = ['charge', 'chef_service', 'dg', 'df', 'secretariat_commission', 'direction_technique', 'comptable'];
const TONE = { sent: 'ok', preview: 'soon', queued: 'info', failed: 'late' };
const blank = { user: '', role: 'charge', email: '', phone: '', canaux: ['email'], heures_sms: '07:30-19:00', consent: false };

function ContactSheet({ contact, onClose, onSaved }) {
  const { t } = useApp();
  const [form, setForm] = useState(contact || blank);
  const [error, setError] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const toggle = c => v => setForm(f => ({ ...f, canaux: v ? [...new Set([...f.canaux, c])] : f.canaux.filter(x => x !== c) }));
  const save = e => {
    e.preventDefault(); setError(null);
    api(`/api/contacts/${encodeURIComponent(form.user)}`, { role: form.role, email: form.email || null, phone: form.phone || null, canaux: form.canaux,
      heures_sms: form.heures_sms, consent: form.consent }, 'PUT').then(() => { onSaved(); onClose(); }).catch(x => setError(x.message));
  };
  return (
    <Sheet open onOpenChange={o => !o && onClose()}>
      <SheetContent className="sm:max-w-md">
        <form onSubmit={save} className="flex h-full flex-col">
          <SheetHeader><SheetTitle>{contact ? form.user : t('adm_add')}</SheetTitle><SheetDescription>{t('adm_contacts_d')}</SheetDescription></SheetHeader>
          <div className="grid flex-1 content-start gap-4 overflow-y-auto px-4">
            <div className="grid gap-1.5"><Label>{t('adm_user')}</Label><Input value={form.user} onChange={set('user')} required disabled={!!contact} /></div>
            <div className="grid gap-1.5"><Label>{t('adm_role')}</Label>
              <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{t(`own_${r}`)}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-1.5"><Label>{t('db_email')}</Label><Input type="email" value={form.email || ''} onChange={set('email')} /></div>
            <div className="grid gap-1.5"><Label>{t('adm_phone')}</Label><Input type="tel" value={form.phone || ''} onChange={set('phone')} /></div>
            <div className="grid gap-2"><Label>{t('adm_canal')}</Label>
              <div className="flex gap-4">{['email', 'sms'].map(c => (
                <label key={c} className="flex items-center gap-2 text-sm"><Checkbox checked={form.canaux.includes(c)} onCheckedChange={toggle(c)} />{c === 'sms' ? 'SMS' : t('db_email')}</label>))}</div></div>
            <div className="grid gap-1.5"><Label>{t('adm_hours')}</Label><Input value={form.heures_sms} onChange={set('heures_sms')} pattern="\d{2}:\d{2}-\d{2}:\d{2}" /></div>
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
              <span><span className="font-medium">{t('adm_consent')}</span><span className="block text-xs text-muted-foreground">{t('adm_contacts_d')}</span></span>
              <Switch checked={form.consent} onCheckedChange={v => setForm(f => ({ ...f, consent: v }))} /></label>
            <ErrorAlert>{error}</ErrorAlert>
          </div>
          <SheetFooter className="flex-row justify-end">
            <Button type="button" variant="outline" onClick={onClose}>{t('cancel')}</Button><Button type="submit">{t('save')}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export default function Administration() {
  const { t } = useApp();
  const alarmes = useFetch('/api/alarmes');
  const contacts = useFetch('/api/contacts');
  const digest = useFetch('/api/alarmes/digest');
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  if (!alarmes.data) return alarmes.error ? <ErrorAlert>{alarmes.error}</ErrorAlert> : <Loading />;
  const a = alarmes.data, ch = a.channels;
  const act = (key, p) => { setBusy(key); setError(null); setMsg(null); return p.then(r => { alarmes.reload(); return r; }).catch(e => setError(e.message)).finally(() => setBusy(null)); };
  const test = () => act('test', api('/api/canaux/test', { user: 'S. Ben Ali' })).then(r => r && setMsg(t('db_test_ok', { n: r.delivered.length, s: r.delivered.map(d => `${d.canal} : ${t(`al_${d.status}`)}`).join(', ') })));
  const run = () => act('run', api('/api/alarmes/run', {})).then(r => r && setMsg(`${r.queued} · ${r.delivered.length}`));

  return (
    <>
      <PageHeader title={t('adm_title')} description={t('adm_sub')}
        actions={<>
          <Button variant="outline" size="sm" disabled={!!busy} onClick={test}><Send />{t('adm_test')}</Button>
          <Button size="sm" disabled={!!busy} onClick={run}><Play />{t('adm_run')}</Button>
        </>} />
      <ErrorAlert>{error}</ErrorAlert>
      <Health />
      {msg && <p role="status" className="rounded-lg border border-ok-line/40 bg-ok/60 px-4 py-2.5 text-[13px] text-ok-fg">{msg}</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[['email', Mail, 'adm_email'], ['sms', MessageSquareText, 'adm_sms']].map(([k, Icon, label]) => (
          <Card key={k} className="flex-row items-center gap-3 px-5 py-4 shadow-none">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-5" /></span>
            <div className="min-w-0 flex-1"><div className="font-medium">{t(label)}</div>
              <div className={cn('flex items-center gap-1 text-xs', ch[k] ? 'text-ok-fg' : 'text-soon-fg')}>{ch[k] ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}{t(ch[k] ? 'configured' : 'not_configured')}</div></div>
          </Card>))}
        <Card className="gap-2 px-5 py-4 shadow-none md:col-span-2"><span className="text-xs font-medium text-muted-foreground">{t('adm_outbox')}</span>
          <div className="grid grid-cols-4 gap-3">{['sent', 'queued', 'preview', 'failed'].map(s => (
            <div key={s}><div className={cn('num text-2xl font-semibold', s === 'failed' && a.counts[s] > 0 && 'text-late-fg')}>{a.counts[s]}</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('size-1.5 rounded-full', { sent: 'bg-ok-line', queued: 'bg-info-line', preview: 'bg-soon-line', failed: 'bg-late-line' }[s])} />{t(`al_${s}`)}</div></div>))}</div></Card>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Section title={t('adm_contacts')} description={t('adm_contacts_d')} flush
            action={<Button size="sm" variant="outline" onClick={() => setEditing('new')}><UserPlus />{t('adm_add')}</Button>}>
            {!contacts.data?.length ? <Empty icon={Users} title={t('adm_nocontacts')} action={<Button size="sm" onClick={() => setEditing('new')}><Plus />{t('adm_add')}</Button>} /> : (
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent">{['adm_user', 'adm_role', 'adm_canal', 'adm_consent', ''].map((k, i) => <TableHead key={i} className="text-xs first:ps-5">{k && t(k)}</TableHead>)}</TableRow></TableHeader>
                <TableBody>{contacts.data.map(c => (
                  <TableRow key={c.user}>
                    <TableCell className="ps-5"><div className="font-medium">{c.user}</div><div className="text-xs text-muted-foreground">{[c.email, c.phone].filter(Boolean).join(' · ')}</div></TableCell>
                    <TableCell>{t(`own_${c.role}`)}</TableCell>
                    <TableCell><div className="flex gap-1">{c.canaux.map(x => <Pill key={x} tone="info">{x === 'sms' ? 'SMS' : t('db_email')}</Pill>)}</div></TableCell>
                    <TableCell>{c.consent ? <Pill tone="ok">✓</Pill> : <Pill tone="late">—</Pill>}</TableCell>
                    <TableCell className="pe-3 text-end"><Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(c)} aria-label={t('edit')}><Pencil /></Button></TableCell>
                  </TableRow>))}</TableBody>
              </Table>)}
          </Section>
          <Section title={t('adm_outbox')} flush>
            {!a.items.length ? <Empty icon={Inbox}>{t('adm_none')}</Empty> : (
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent">{['adm_canal', 'adm_level', 'adm_subject', 'adm_status'].map(k => <TableHead key={k} className="text-xs first:ps-5">{t(k)}</TableHead>)}</TableRow></TableHeader>
                <TableBody>{a.items.map(x => (
                  <TableRow key={x.id}><TableCell className="ps-5">{x.canal === 'sms' ? 'SMS' : t('db_email')}</TableCell><TableCell>{x.level}</TableCell>
                    <TableCell className="max-w-md truncate" dir="auto">{x.subject}</TableCell><TableCell><Pill tone={TONE[x.status]}>{t(`al_${x.status}`)}</Pill></TableCell></TableRow>))}</TableBody>
              </Table>)}
          </Section>
        </div>
        <Section title={t('adm_digest')} description={t('adm_digest_d')}>
          {!digest.data ? <p className="text-sm text-muted-foreground">{t('loading')}</p> : (
            <div className="overflow-hidden rounded-lg border bg-[var(--sheet)] text-[var(--sheet-ink)] shadow-float">
              <div className="border-b px-4 py-3 text-[13px]">
                <div className="flex gap-2"><span className="w-12 text-slate-500">De</span><span>AFI Marchés</span></div>
                <div className="flex gap-2"><span className="w-12 text-slate-500">Objet</span><b>{digest.data.subject}</b></div>
              </div>
              <div className="flex flex-wrap gap-2 border-b px-4 py-2.5">{Object.entries(digest.data.counts).map(([k, v]) => <span key={k} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{k} · <b>{v}</b></span>)}</div>
              <pre className="max-h-[420px] overflow-auto px-4 py-3 font-sans text-[12.5px] leading-relaxed whitespace-pre-wrap" dir="ltr">{digest.data.body}</pre>
            </div>)}
        </Section>
      </div>
      {editing && <ContactSheet contact={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={contacts.reload} />}
    </>
  );
}
