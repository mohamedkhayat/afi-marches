// The bell (stories 75–77, 128): my open alerts, late first; a provisional one confirms its date in one click; the 8:00 digest
// as the email preview it is (sent for real only when SMTP is configured, module 30).
import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Mail } from 'lucide-react';
import { api, dmy, useApp } from '@/lib.jsx';
import { onLive } from '@/live.js';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CatBadge, RelDays, Swatch } from '@/components/status.jsx';

const TEXT = {
  fr: { title: 'Mes alertes', none: 'Aucune alerte ouverte.', confirm: 'Confirmer le {d}', prov: 'date provisoire', digest: 'Récapitulatif de 8 h', all: 'Toutes', late: 'En retard', soon: 'À venir', more: 'Ouvrir l’échéancier' },
  ar: { title: 'تنبيهاتي', none: 'لا توجد تنبيهات مفتوحة.', confirm: 'تأكيد {d}', prov: 'تاريخ مؤقت', digest: 'ملخّص الثامنة', all: 'الكل', late: 'متجاوزة', soon: 'قادمة', more: 'فتح رزنامة الآجال' },
};

export function Notifications() {
  const { lang, role, reload } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [digest, setDigest] = useState(null);
  const load = useCallback(() => api('/api/alertes' + (role === 'dg' ? '' : '?charge=' + encodeURIComponent('S. Ben Ali')))
    .then(setRows).catch(() => setRows([])), [role]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(load), [load]);
  const late = rows.filter(r => r.days < 0);
  const shown = tab === 'late' ? late : tab === 'soon' ? rows.filter(r => r.days >= 0) : rows;
  const confirm = r => api(`/api/dates/${r.confirm.id}/confirm`, {}).then(() => { load(); reload(); });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`${x.title} (${rows.length})`}>
          <Bell />
          {rows.length > 0 && <span className={`absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ${late.length ? 'bg-[#e94e1b]' : 'bg-primary'}`}>{rows.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[400px] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div className="font-semibold">{x.title}</div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="h-7">
              <TabsTrigger value="all" className="px-2 text-xs">{x.all} {rows.length}</TabsTrigger>
              <TabsTrigger value="late" className="px-2 text-xs">{x.late} {late.length}</TabsTrigger>
              <TabsTrigger value="soon" className="px-2 text-xs">{x.soon} {rows.length - late.length}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ScrollArea className="h-[360px]">
          {!shown.length ? <div className="flex flex-col items-center gap-2 p-10 text-sm text-muted-foreground"><CheckCheck className="size-6" />{x.none}</div> : (
            <ul className="divide-y">
              {shown.map(r => (
                <li key={`${r.dossier_id}-${r.rule_id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/60">
                  <Swatch state={r.state} provisional={r.provisional} className="mt-1.5" />
                  <a href={`#dossier/${r.dossier_id}`} onClick={() => setOpen(false)} className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><span className="font-semibold">{r.ref}</span><CatBadge c={r.category} /></div>
                    <div className="truncate text-[13px] text-muted-foreground">{lang === 'ar' ? r.label_ar : r.label_fr} · {dmy(r.due)}{r.provisional ? ` · ${x.prov}` : ''}</div>
                    {r.confirm && <Button size="sm" variant="outline" className="mt-1.5 h-7 text-xs" onClick={e => { e.preventDefault(); confirm(r); }}>{x.confirm.replace('{d}', dmy(r.confirm.value))}</Button>}
                  </a>
                  <RelDays days={r.days} state={r.state} />
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        {digest && <div className="max-h-48 overflow-auto border-t bg-muted/40 px-4 py-3"><div className="mb-1 text-[13px] font-semibold">{digest.subject}</div><pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground" dir="ltr">{digest.body}</pre></div>}
        <div className="flex items-center justify-between border-t px-2 py-1.5">
          <Button variant="ghost" size="sm" onClick={() => (digest ? setDigest(null) : api('/api/alarmes/digest').then(setDigest))}><Mail />{x.digest}</Button>
          <Button variant="ghost" size="sm" asChild><a href="#echeances" onClick={() => setOpen(false)}>{x.more}</a></Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
