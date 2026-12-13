// Ressources: the legal library (decree 2014-1039 as amended, its table of contents, every version of an article, texts the
// legal administrator adds), the deadline reference generated from the rules, the regulatory watch, and the tracker import.
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight, BookOpenText, Check, ChevronRight, CircleHelp, ExternalLink, FileDown, FileSpreadsheet, FileText, History, Library, MessageSquareWarning,
  Plus, Radar, RefreshCw, Search, Upload, X,
} from 'lucide-react';
import { api, dmy, squash, useApp, useFetch } from '@/lib.jsx';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Empty, ErrorAlert, Loading, PageHeader, Section } from '@/components/page.jsx';
import { CatBadge, Pill, Swatch } from '@/components/status.jsx';

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/* ───────────── Bibliothèque ───────────── */
const BT = {
  fr: { ph: 'Rechercher : « art. 72 », « prorogation », « صلوحية العروض »…', go: 'Rechercher', none: 'Aucun résultat.', texts: 'Textes ajoutés (non cités par Amine)',
    versions: 'Versions', inForce: 'en vigueur', since: 'en vigueur depuis le {d}', replaces: 'remplace {x}', amended: 'modifié par {x}', src: 'Source officielle',
    add: 'Ajouter un texte', kind: 'Type', ttl: 'Intitulé', ref: 'Référence', eff: 'Date d’effet', url: 'Lien (facultatif)', body: 'Texte', save: 'Enregistrer',
    added: 'ajouté par {a} le {d}', notexts: 'Aucun texte ajouté. Circulaires, CCAG et notes internes s’ajoutent ici ; Amine ne cite que le décret.', more: 'Lire la suite', less: 'Réduire', browse: 'Sommaire du décret', browseSub: 'titres, chapitres et sections ; ouvrez un article pour le lire',
    results: 'Résultats pour « {q} »', back: 'Revenir au sommaire', pick: 'Choisissez un article dans le sommaire ou lancez une recherche.', arts: 'articles',
    kinds: { circulaire: 'Circulaire', ccag: 'CCAG', note_interne: 'Note interne AFI', decret: 'Décret', autre: 'Autre' } },
  ar: { ph: 'ابحث: «الفصل 72»، «التمديد»، «صلوحية العروض»…', go: 'بحث', none: 'لا توجد نتائج.', texts: 'نصوص مضافة (لا يستشهد بها أمين)',
    versions: 'النسخ', inForce: 'نافذ', since: 'نافذ منذ {d}', replaces: 'يعوّض {x}', amended: 'نُقّح بـ {x}', src: 'المصدر الرسمي', add: 'إضافة نص', kind: 'النوع',
    ttl: 'العنوان', ref: 'المرجع', eff: 'تاريخ النفاذ', url: 'رابط (اختياري)', body: 'النص', save: 'تسجيل', added: 'أضافه {a} يوم {d}', notexts: 'لا توجد نصوص مضافة. أمين لا يستشهد إلا بالأمر.', more: 'قراءة المزيد', less: 'تصغير',
    browse: 'فهرس الأمر', browseSub: 'العناوين والأبواب والأقسام؛ افتح فصلا لقراءته', results: 'نتائج «{q}»', back: 'العودة إلى الفهرس',
    pick: 'اختر فصلا من الفهرس أو ابحث.', arts: 'فصول', kinds: { circulaire: 'منشور', ccag: 'كراس الشروط الإدارية العامة', note_interne: 'مذكرة داخلية', decret: 'أمر', autre: 'آخر' } },
};
const count = n => (n.article ? 1 : (n.children || []).reduce((s, c) => s + count(c), 0));

function Article({ a, x, lang, open: startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [vs, setVs] = useState(null);
  const text = lang === 'ar' && a.text_ar ? a.text_ar : a.text_fr;
  const base = a.id.split('@')[0];
  return (
    <article className="px-5 py-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{lang === 'ar' ? `الفصل ${a.article}` : `Article ${a.article}`}</h3>
        <span className="text-xs text-muted-foreground" dir="auto">{(lang === 'ar' ? a.path_ar : a.path_fr)?.slice(-2).join(' › ')}</span>
        {a.category && <CatBadge c={a.category} className="ms-auto" />}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{a.version} · {fill(x.since, { d: dmy(a.date_effet) })}{a.replaces ? ` · ${fill(x.replaces, { x: a.replaces })}` : ''}{a.amended_by ? ` · ${fill(x.amended, { x: a.amended_by })}` : ''}</div>
      <p dir="auto" className="mt-2.5 max-w-[78ch] text-[14px] leading-[1.7] whitespace-pre-wrap">{open || text.length < 520 ? text : `${text.slice(0, 520)}…`}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {text.length >= 520 && <Button variant="ghost" size="sm" className="h-7" onClick={() => setOpen(!open)}>{open ? x.less : x.more}</Button>}
        <Button variant="ghost" size="sm" className="h-7" onClick={() => (vs ? setVs(null) : api(`/api/library/versions/${base}`).then(setVs))}><History />{x.versions}</Button>
        {a.source_url && <Button variant="ghost" size="sm" className="h-7" asChild><a href={a.source_url} target="_blank" rel="noopener noreferrer"><ExternalLink />{x.src}</a></Button>}
      </div>
      {vs && <ol className="mt-2 space-y-1 rounded-md border bg-muted/40 px-4 py-2 text-xs">{vs.map(v => (
        <li key={v.id} className="flex items-center gap-2"><span className={cn('size-1.5 rounded-full', v.id === a.id ? 'bg-ok-line' : 'bg-muted-foreground/50')} />{v.version} · {fill(x.since, { d: dmy(v.date_effet) })}{v.id === a.id ? ` · ${x.inForce}` : ''}</li>))}</ol>}
    </article>
  );
}

function Toc({ node, lang, depth, onPick, picked }) {
  if (node.article) {
    const n = node.article.split('/art')[1];
    return (
      <li><button type="button" onClick={() => onPick(node.article)} className={cn('flex w-full gap-2 rounded-md px-2 py-1 text-start text-[13px] hover:bg-muted', picked === node.article && 'bg-accent text-accent-foreground')}>
        <b className="num w-14 shrink-0">{lang === 'ar' ? `ف ${n}` : `Art. ${n}`}</b><span className="line-clamp-1 text-muted-foreground" dir="auto">{lang === 'ar' ? node.start_ar || node.start_fr : node.start_fr}</span></button></li>);
  }
  return (
    <li><Collapsible defaultOpen={false}>
      <CollapsibleTrigger className="group flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-start text-[13px] font-medium hover:bg-muted">
        <ChevronRight className="size-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-90 rtl:rotate-180 rtl:group-data-[state=open]:rotate-90" />
        <span className="line-clamp-2 flex-1" dir="auto">{lang === 'ar' ? node.title_ar || node.title_fr : node.title_fr}</span>
        <span className="num text-[11px] text-muted-foreground">{count(node)}</span></CollapsibleTrigger>
      <CollapsibleContent><ul className={cn('ms-3 border-s ps-2', depth > 2 && 'ms-1')}>{(node.children || []).map((c, i) =>
        <Toc key={c.id || c.article || i} node={c} lang={lang} depth={depth + 1} onPick={onPick} picked={picked} />)}</ul></CollapsibleContent>
    </Collapsible></li>);
}

function Bibliotheque({ initial }) {
  const { lang, t } = useApp();
  const x = BT[lang] || BT.fr;
  const [q, setQ] = useState(initial || '');
  const [asked, setAsked] = useState('');
  const [res, setRes] = useState(null);
  const [picked, setPicked] = useState(null);
  const [article, setArticle] = useState(null);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const { data: toc } = useFetch('/api/legal/toc', { live: false });
  const search = useCallback(query => api(`/api/library?q=${encodeURIComponent(query)}`).then(setRes).catch(e => setError(e.message)), []);
  useEffect(() => { search(initial || ''); if (initial) setAsked(initial); }, [search, initial]);
  const pick = id => { setPicked(id); api(`/api/legal/articles/${id}`).then(setArticle).catch(e => setError(e.message)); };
  return (
    <div className="space-y-4">
      <form onSubmit={e => { e.preventDefault(); search(q); setAsked(q); setArticle(null); }} className="flex max-w-2xl gap-2">
        <div className="relative flex-1"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" dir="auto" placeholder={x.ph} value={q} onChange={e => setQ(e.target.value)} className="h-10 bg-card ps-9" aria-label={x.ph} /></div>
        <Button type="submit" className="h-10">{x.go}</Button>
      </form>
      <ErrorAlert>{error}</ErrorAlert>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Section title={x.browse} description={x.browseSub} flush className="lg:sticky lg:top-20">
          <div className="max-h-[calc(100svh-240px)] overflow-y-auto p-2">
            {!toc ? <Loading rows={6} className="p-2" /> : <ul>{toc.children.map(c => <Toc key={c.id} node={c} lang={lang} depth={0} onPick={pick} picked={picked} />)}</ul>}
          </div>
        </Section>
        <div className="min-w-0 space-y-4">
          {article && <Section title={<span className="flex items-center gap-2"><BookOpenText className="size-4" />{lang === 'ar' ? `الفصل ${article.article}` : `Article ${article.article}`}</span>} flush
            action={<Button variant="ghost" size="icon" className="size-8" onClick={() => { setArticle(null); setPicked(null); }} aria-label={x.back}><X /></Button>}>
            <Article a={article} x={x} lang={lang} open /></Section>}
          {asked ? (
            <Section title={fill(x.results, { q: asked })} flush action={<>
              <span className="num text-xs text-muted-foreground">{res?.articles.length ?? '…'} {x.arts}</span>
              <Button variant="ghost" size="sm" onClick={() => { setQ(''); setAsked(''); search(''); }}>{x.back}</Button></>}>
              {!res ? <Loading rows={3} className="p-5" /> : !res.articles.length ? <Empty icon={Search}>{x.none}</Empty>
                : <div className="divide-y">{res.articles.map(a => <Article key={a.id} a={a} x={x} lang={lang} />)}</div>}
            </Section>
          ) : !article && <Card className="border-dashed shadow-none"><Empty icon={Library} title={t('nav_biblio_long')}>{x.pick}</Empty></Card>}
          <Section title={x.texts} flush action={<Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus />{x.add}</Button>}>
            {!res?.texts.length ? <Empty icon={FileText} className="py-6">{x.notexts}</Empty> : (
              <ul className="divide-y">{res.texts.map(tx => (
                <li key={tx.id} className="px-5 py-3"><div className="font-medium" dir="auto">{x.kinds[tx.kind]} · {tx.title}</div>
                  <div className="text-xs text-muted-foreground">{tx.reference ? `${tx.reference} · ` : ''}{tx.date_effet ? `${fill(x.since, { d: dmy(tx.date_effet) })} · ` : ''}{fill(x.added, { a: tx.added_by, d: dmy(tx.added_at.slice(0, 10)) })}
                    {tx.url && <> · <a className="underline" href={tx.url} target="_blank" rel="noopener noreferrer">{x.src}</a></>}</div>
                  <p dir="auto" className="mt-1 line-clamp-3 text-[13px] whitespace-pre-wrap">{tx.text}</p></li>))}</ul>)}
          </Section>
        </div>
      </div>
      {adding && <AddText x={x} onClose={() => setAdding(false)} onSaved={() => search(asked)} />}
    </div>
  );
}

function AddText({ x, onClose, onSaved }) {
  const { t } = useApp();
  const [form, setForm] = useState({ kind: 'circulaire', title: '', reference: '', date_effet: '', url: '', text: '' });
  const [error, setError] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const save = e => {
    e.preventDefault(); setError(null);
    api('/api/library/texts', { ...form, reference: form.reference || null, date_effet: form.date_effet || null, url: form.url || null })
      .then(() => { onSaved(); onClose(); }).catch(err => setError(err.message));
  };
  return (
    <Sheet open onOpenChange={o => !o && onClose()}>
      <SheetContent className="sm:max-w-lg"><form onSubmit={save} className="flex h-full flex-col">
        <SheetHeader><SheetTitle>{x.add}</SheetTitle><SheetDescription>{x.texts}</SheetDescription></SheetHeader>
        <div className="grid flex-1 content-start gap-4 overflow-y-auto px-4">
          <div className="grid gap-1.5"><Label>{x.kind}</Label><Select value={form.kind} onValueChange={v => setForm(f => ({ ...f, kind: v }))}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(x.kinds).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid gap-1.5"><Label>{x.ttl}</Label><Input dir="auto" required minLength={3} value={form.title} onChange={set('title')} /></div>
          <div className="grid grid-cols-2 gap-3"><div className="grid gap-1.5"><Label>{x.ref}</Label><Input value={form.reference} onChange={set('reference')} /></div>
            <div className="grid gap-1.5"><Label>{x.eff}</Label><Input type="date" value={form.date_effet} onChange={set('date_effet')} /></div></div>
          <div className="grid gap-1.5"><Label>{x.url}</Label><Input type="url" value={form.url} onChange={set('url')} /></div>
          <div className="grid gap-1.5"><Label>{x.body}</Label><Textarea dir="auto" rows={8} required minLength={10} value={form.text} onChange={set('text')} /></div>
          <ErrorAlert>{error}</ErrorAlert>
        </div>
        <SheetFooter className="flex-row justify-end"><Button type="button" variant="outline" onClick={onClose}>{t('cancel')}</Button><Button type="submit">{x.save}</Button></SheetFooter>
      </form></SheetContent>
    </Sheet>
  );
}

/* ───────────── Référentiel des délais ───────────── */
function Referentiel() {
  const { t, lang } = useApp();
  const { data: rules, error } = useFetch('/api/referentiel', { live: false });
  const [q, setQ] = useState('');
  const hit = r => !q || squash([r.fr, r.ar, r.trigger, r.piece, r.source, t(`own_${r.owner}`)].join(' ')).includes(squash(q));
  const groups = ['reglementaire', 'contractuel', 'interne'].map(cat => ({ cat, rows: (rules ?? []).filter(r => r.category === cat && hit(r)) }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80"><Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" placeholder={t('ref_filter')} value={q} onChange={e => setQ(e.target.value)} className="h-8 bg-card ps-8" /></div>
        <Button variant="outline" size="sm" className="ms-auto" asChild><a href="/api/referentiel.docx" download><FileDown />{t('ref_docx')}</a></Button>
      </div>
      <ErrorAlert>{error}</ErrorAlert>
      {!rules ? <Loading rows={4} /> : groups.every(g => !g.rows.length) ? <Card className="shadow-none"><Empty icon={Search}>{t('ref_none')}</Empty></Card> : groups.filter(g => g.rows.length).map(({ cat, rows }) => (
        <Section key={cat} title={<span className="flex items-center gap-2"><CatBadge c={cat} />{t(`ref_cat_${cat}`)}</span>} action={<span className="num text-xs text-muted-foreground">{rows.length}</span>} flush>
          <Table className="table-fixed">
            <colgroup><col className="w-[24%]" /><col className="w-[26%]" /><col className="w-[13%]" /><col className="w-[23%]" /><col className="w-[14%]" /></colgroup>
            <TableHeader className="bg-muted/50"><TableRow className="hover:bg-transparent">{['ref_rule', 'ref_trig', 'ref_meth', 'ref_src', 'ref_owner'].map(k => <TableHead key={k} className="text-xs font-semibold first:ps-5">{t(k)}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{rows.map(r => (
              <TableRow key={r.id}>
                <TableCell className="ps-5 align-top font-medium whitespace-normal">{lang === 'ar' ? r.ar : r.fr}</TableCell>
                <TableCell className="align-top whitespace-normal">{r.trigger}<span className="block text-xs text-muted-foreground">{r.piece}</span></TableCell>
                <TableCell className="num align-top font-semibold whitespace-normal">{r.days >= 0 ? '+' : '−'} {Math.abs(r.days)} <span className="text-xs font-normal text-muted-foreground">{t(`mode_${r.mode}`)}</span></TableCell>
                <TableCell className="align-top text-[13px] whitespace-normal">{r.source}{!r.source_confirmed && <Pill tone="soon" dashed className="ms-1.5">{t('ref_tbc')}</Pill>}</TableCell>
                <TableCell className="align-top text-[13px] whitespace-normal">{t(`own_${r.owner}`)}</TableCell>
              </TableRow>))}</TableBody>
          </Table>
        </Section>))}
    </div>
  );
}

/* ───────────── Veille ───────────── */
const VT = {
  fr: { run: 'Lancer la veille', running: 'Veille en cours…', none: 'Aucune veille lancée.', last: 'Dernière veille : {d} à {h} · {t}',
    trig: { bouton: 'lancée à la main', quotidienne: 'veille quotidienne' }, items: 'liens', nw: 'nouveaux', ch: 'modifiés',
    status: { ok: 'lue', injoignable: 'injoignable', 'refusée': 'refusée (certificat)' }, sources: 'Sources surveillées',
    props: 'À ajouter à la bibliothèque', noProps: 'Aucune proposition en attente.', accept: 'Ajouter', dismiss: 'Écarter', reason: 'Motif (facultatif)',
    pst: { pending: 'à décider', accepted: 'ajoutée', dismissed: 'écartée' }, q: 'Questions à l’ONMP et à la HAICOP', qnone: 'Aucune question enregistrée.',
    qnote: 'Registre tenu par le service : la question est posée hors de l’application.', org: 'Organisme', obj: 'Question', ref: 'Dossier (facultatif)', sent: 'Posée le',
    add: 'Enregistrer', next: { 'envoyée': 'Réponse reçue', 'réponse reçue': 'Intégrée' }, answer: 'Réponse reçue', qst: { 'envoyée': 'envoyée', 'réponse reçue': 'réponse reçue', 'intégrée': 'intégrée' },
    r: 'Réponses d’Amine signalées', rnone: 'Aucune réponse signalée. Le bouton « Signaler » est sous chaque réponse d’Amine.', fix: 'Corriger', corr: 'Réponse correcte',
    rst: { ouvert: 'à corriger', 'corrigé': 'corrigée' }, save: 'Enregistrer', cancel: 'Annuler', hist: 'historique', runs: 'Historique des veilles' },
  ar: { run: 'إطلاق اليقظة', running: 'اليقظة جارية…', none: 'لم تُطلق أي يقظة.', last: 'آخر يقظة: {d} على الساعة {h} · {t}',
    trig: { bouton: 'يدويا', quotidienne: 'اليقظة اليومية' }, items: 'روابط', nw: 'جديدة', ch: 'معدّلة',
    status: { ok: 'مقروءة', injoignable: 'تعذّر الوصول', 'refusée': 'مرفوضة (الشهادة)' }, sources: 'المصادر المتابعة',
    props: 'للإضافة إلى المكتبة', noProps: 'لا توجد مقترحات في الانتظار.', accept: 'إضافة', dismiss: 'استبعاد', reason: 'السبب (اختياري)',
    pst: { pending: 'للبتّ', accepted: 'أضيفت', dismissed: 'استُبعدت' }, q: 'الأسئلة الموجهة إلى المرصد وإلى الهيئة', qnone: 'لا توجد أسئلة مسجلة.',
    qnote: 'سجلّ تمسكه المصلحة: يُطرح السؤال خارج التطبيقة.', org: 'الهيكل', obj: 'السؤال', ref: 'الملف (اختياري)', sent: 'تاريخ الطرح', add: 'تسجيل',
    next: { 'envoyée': 'وصل الرد', 'réponse reçue': 'أُدمج' }, answer: 'الرد', qst: { 'envoyée': 'مُرسل', 'réponse reçue': 'وصل الرد', 'intégrée': 'مُدمج' },
    r: 'إجابات أمين المُبلّغ عنها', rnone: 'لا توجد إجابات مُبلّغ عنها. زر «إبلاغ» تحت كل إجابة لأمين.', fix: 'تصحيح', corr: 'الإجابة الصحيحة',
    rst: { ouvert: 'للتصحيح', 'corrigé': 'مُصحّحة' }, save: 'حفظ', cancel: 'إلغاء', hist: 'السجل', runs: 'سجل اليقظة' },
};

function Veille() {
  const { lang, todayIso } = useApp();
  const x = VT[lang] || VT.fr;
  const [data, setData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ organisme: 'ONMP', objet: '', dossier_ref: '', sent_on: todayIso });
  const [answering, setAnswering] = useState(null);
  const load = useCallback(() => Promise.all([api('/api/veille'), api('/api/questions'), api('/api/reports')])
    .then(([v, q, r]) => { setData(v); setQuestions(q); setReports(r); }).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const act = p => { setError(null); return p.then(load).catch(e => setError(e.message)); };
  const run = () => { setBusy(true); act(api('/api/veille/run', {})).finally(() => setBusy(false)); };
  if (!data) return error ? <ErrorAlert>{error}</ErrorAlert> : <Loading rows={4} />;
  const last = data.runs[0];
  const ok = last?.sources.filter(s => s.status === 'ok').length ?? 0;
  const Inline = ({ id, onSave, multiline }) => answering?.id === id && (
    <div className="mt-2 flex gap-2">
      {multiline ? <Textarea rows={2} className="flex-1" autoFocus placeholder={x.corr} value={answering.text} onChange={e => setAnswering({ ...answering, text: e.target.value })} />
        : <Input className="h-8 flex-1" autoFocus placeholder={x.answer} value={answering.text} onChange={e => setAnswering({ ...answering, text: e.target.value })} />}
      <Button size="sm" onClick={() => onSave(answering.text).then(() => setAnswering(null))}>{x.save}</Button>
      <Button size="sm" variant="ghost" onClick={() => setAnswering(null)}>{x.cancel}</Button></div>);

  return (
    <div className="space-y-4">
      <ErrorAlert>{error}</ErrorAlert>
      <Section title={<span className="flex items-center gap-2"><Radar className="size-4" />{x.sources}</span>}
        description={last ? `${fill(x.last, { d: dmy(last.run_at.slice(0, 10)), h: last.run_at.slice(11, 16), t: x.trig[last.trigger] || last.trigger })} · ${last.summary}` : x.none}
        action={<Button size="sm" disabled={busy} onClick={run}><RefreshCw className={cn(busy && 'animate-spin')} />{busy ? x.running : x.run}</Button>} flush>
        {last && <>
          <div className="flex items-center gap-3 border-b px-5 py-2.5 text-xs text-muted-foreground">
            <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-late/70"><div className="bg-ok-line" style={{ width: `${(ok / Math.max(1, last.sources.length)) * 100}%` }} /></div>
            <span className="num">{ok}/{last.sources.length} {x.status.ok}</span></div>
          <ul className="divide-y">{last.sources.map(s => (
            <li key={s.url} className="flex items-center gap-3 px-5 py-2.5">
              <Swatch state={s.status === 'ok' ? (s.new.length || s.changed.length ? 'soon' : 'ok') : 'late'} />
              <div className="min-w-0 flex-1"><a className="line-clamp-1 font-medium hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
                <div className="truncate text-xs text-muted-foreground">{s.count} {x.items}{s.new.length ? ` · ${s.new.length} ${x.nw}` : ''}{s.changed.length ? ` · ${s.changed.length} ${x.ch}` : ''}{s.note ? ` · ${s.note}` : ''}</div></div>
              <Pill tone={s.status === 'ok' ? 'ok' : 'late'}>{x.status[s.status] || s.status}</Pill>
            </li>))}</ul></>}
      </Section>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Section title={x.props} action={<span className="num text-xs text-muted-foreground">{data.proposals.filter(p => p.status === 'pending').length}</span>} flush>
          {!data.proposals.length ? <Empty icon={Check}>{x.noProps}</Empty> : <ul className="divide-y">{data.proposals.map(p => (
            <li key={p.id} className="px-5 py-3">
              <div className="flex items-start gap-3"><Swatch state={p.status === 'pending' ? 'soon' : p.status === 'accepted' ? 'ok' : 'wait'} className="mt-1.5" />
                <div className="min-w-0 flex-1"><a className="font-medium hover:underline" href={p.url} target="_blank" rel="noopener noreferrer" dir="auto">{p.title}</a>
                  <div className="text-xs text-muted-foreground">{p.source} · {x.pst[p.status]}{p.actor ? ` · ${p.actor}` : ''}{p.reason ? ` · « ${p.reason} »` : ''}</div>
                  <Inline id={`p${p.id}`} onSave={reason => act(api(`/api/veille/proposals/${p.id}/dismiss`, { reason: reason || null }))} /></div>
                {p.status === 'pending' && answering?.id !== `p${p.id}` && <div className="flex gap-1.5">
                  <Button size="sm" onClick={() => act(api(`/api/veille/proposals/${p.id}/accept`, {}))}>{x.accept}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setAnswering({ id: `p${p.id}`, text: '' })}>{x.dismiss}</Button></div>}
              </div></li>))}</ul>}
        </Section>
        <Section title={x.r} action={<span className="num text-xs text-muted-foreground">{reports.filter(r => r.status === 'ouvert').length}</span>} flush>
          {!reports.length ? <Empty icon={MessageSquareWarning}>{x.rnone}</Empty> : <ul className="divide-y">{reports.map(r => (
            <li key={r.id} className="px-5 py-3"><div className="flex items-start gap-3"><Swatch state={r.status === 'corrigé' ? 'ok' : 'late'} className="mt-1.5" />
              <div className="min-w-0 flex-1"><div className="font-medium" dir="auto">« {r.comment} »</div>
                <div className="line-clamp-2 text-xs text-muted-foreground" dir="auto">{x.rst[r.status]} · {r.answer}</div>
                {r.correction && <div className="mt-1 text-xs text-ok-fg" dir="auto">{x.corr} : {r.correction}</div>}
                <Inline id={`r${r.id}`} multiline onSave={text => act(api(`/api/reports/${r.id}/correct`, { correction: text }))} /></div>
              {r.status === 'ouvert' && answering?.id !== `r${r.id}` && <Button size="sm" variant="outline" onClick={() => setAnswering({ id: `r${r.id}`, text: '' })}>{x.fix}</Button>}</div></li>))}</ul>}
        </Section>
      </div>
      <Section title={x.q} description={x.qnote} flush>
        {!questions.length ? <Empty icon={CircleHelp} className="py-6">{x.qnone}</Empty> : <ul className="divide-y">{questions.map(q => (
          <li key={q.id} className="px-5 py-3"><div className="flex items-start gap-3"><Swatch state={q.status === 'intégrée' ? 'ok' : q.status === 'réponse reçue' ? 'soon' : 'wait'} className="mt-1.5" />
            <div className="min-w-0 flex-1"><div className="font-medium" dir="auto">{q.organisme} · {q.objet}</div>
              <div className="text-xs text-muted-foreground" dir="auto">{dmy(q.sent_on)} · {x.qst[q.status]}{q.dossier_ref ? ` · ${q.dossier_ref}` : ''}{q.answer ? ` · « ${q.answer} »` : ''} · {x.hist} : {q.history.map(h => `${x.qst[h.status]} ${dmy(h.at.slice(0, 10))}`).join(' → ')}</div>
              <Inline id={`q${q.id}`} onSave={text => act(api(`/api/questions/${q.id}/status`, { status: 'réponse reçue', answer: text }))} /></div>
            {x.next[q.status] && answering?.id !== `q${q.id}` && <Button size="sm" variant="outline" onClick={() => (q.status === 'envoyée' ? setAnswering({ id: `q${q.id}`, text: '' }) : act(api(`/api/questions/${q.id}/status`, { status: 'intégrée' })))}>{x.next[q.status]}</Button>}
          </div></li>))}</ul>}
        <form onSubmit={e => { e.preventDefault(); act(api('/api/questions', { ...form, dossier_ref: form.dossier_ref || null })).then(() => setForm(f => ({ ...f, objet: '', dossier_ref: '' }))); }}
          className="grid gap-3 border-t bg-muted/30 px-5 py-4 sm:grid-cols-2 xl:grid-cols-[140px_1fr_160px_160px_auto]">
          <div className="grid gap-1.5"><Label className="text-xs">{x.org}</Label><Select value={form.organisme} onValueChange={v => setForm({ ...form, organisme: v })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="ONMP">ONMP</SelectItem><SelectItem value="HAICOP">HAICOP</SelectItem></SelectContent></Select></div>
          <div className="grid gap-1.5"><Label className="text-xs">{x.obj}</Label><Input dir="auto" required minLength={3} value={form.objet} onChange={e => setForm({ ...form, objet: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label className="text-xs">{x.ref}</Label><Input value={form.dossier_ref} onChange={e => setForm({ ...form, dossier_ref: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label className="text-xs">{x.sent}</Label><Input type="date" max={todayIso} required value={form.sent_on} onChange={e => setForm({ ...form, sent_on: e.target.value })} /></div>
          <div className="flex items-end"><Button type="submit">{x.add}</Button></div>
        </form>
      </Section>
    </div>
  );
}

/* ───────────── Import du tracker ───────────── */
const MAP = [['C', 'f_ref'], ['D', 'f_obj'], ['N', 'f_pub'], ['O', 'f_open'], ['Q', 'f_eval']];
const hasDoubt = d => Object.values(d.dates).some(x => x.status === 'orange');

function Import() {
  const { t, reload } = useApp();
  const [file, setFile] = useState(null);
  const [prev, setPrev] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const [drag, setDrag] = useState(false);
  const send = f => { if (!f) return; const fd = new FormData(); fd.append('file', f); setFile(f.name); setPrev(null); setDone(null); setError(null); api('/api/import/preview', fd).then(setPrev).catch(x => setError(x.message)); };
  const commit = green => api(`/api/import/${prev.id}/commit`, { confirm_green: green }).then(r => { setDone(r); reload(); }).catch(x => setError(x.message));
  const sm = prev?.summary, stage = done ? 4 : prev ? 2 : file ? 1 : 0;
  const Cell = ({ x }) => (!x || !x.value ? <TableCell className="text-muted-foreground">—</TableCell>
    : x.status === 'green' ? <TableCell className="num text-ok-fg">{dmy(x.value)}</TableCell>
    : <TableCell><Tooltip><TooltipTrigger asChild><span className="num cursor-help rounded border border-dashed border-late-line bg-late/60 px-1.5 py-0.5 text-late-fg">{dmy(x.value)}</span></TooltipTrigger>
      <TooltipContent className="max-w-xs">{x.reason}{x.raw ? ` · ${x.raw}` : ''}</TooltipContent></Tooltip></TableCell>);
  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap gap-2">{['im_s1', 'im_s2', 'im_s3', 'im_s4'].map((k, n) => (
        <li key={k} className={cn('flex items-center gap-2 rounded-full border px-3 py-1 text-[13px]', n < stage ? 'border-primary bg-primary text-primary-foreground' : n === stage ? 'border-primary text-primary' : 'text-muted-foreground')}>
          <span className="num flex size-5 items-center justify-center rounded-full bg-background/20 text-xs font-semibold">{n < stage ? <Check className="size-3" /> : n + 1}</span>{t(k)}
          {n < 3 && <ArrowRight className="size-3.5 opacity-50 rtl:rotate-180" />}</li>))}</ol>
      <ErrorAlert>{error}</ErrorAlert>
      {done && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-ok-line/40 bg-ok/60 px-4 py-3 text-ok-fg"><Check className="size-4" />
        <span className="flex-1">{t('imp_done', { d: done.dossiers, l: done.lots, c: done.confirmed, p: done.provisional })}</span><Button size="sm" variant="outline" asChild><a href="#portefeuille">{t('im_see')}</a></Button></div>}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-4">
          <label onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files[0]); }}
            className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed bg-card px-6 py-8 text-center transition-colors hover:border-primary/50', drag && 'border-primary bg-accent')}>
            <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground"><FileSpreadsheet className="size-5" /></span>
            <span className="font-medium">{file || t('imp_pick')}</span>
            <span className="text-xs text-muted-foreground">{sm ? t('imp_meta', { s: prev.sheet, n: sm.dossiers, l: sm.lots }) : t('imp_hint')}</span>
            <span className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[13px]"><Upload className="size-4" />.xlsx</span>
            <input type="file" accept=".xlsx" hidden onChange={e => { send(e.target.files[0]); e.target.value = ''; }} /></label>
          <Section title={t('im_map')} flush>
            <ul className="divide-y">{MAP.map(([col, k]) => (
              <li key={k} className="flex items-center gap-3 px-5 py-2.5 text-[13px]"><span className="num rounded bg-muted px-2 py-0.5 font-semibold">{t('imp_col', { c: col })}</span>
                <ArrowRight className="size-3.5 text-muted-foreground rtl:rotate-180" /><span>{t(k)}</span></li>))}</ul>
          </Section>
        </div>
        <Section title={t('im_s3')} flush action={<span className="flex gap-3 text-xs"><span className="flex items-center gap-1.5"><Swatch state="ok" /><b className="num">{sm ? sm.green : '–'}</b> {t('im_ok')}</span>
          <span className="flex items-center gap-1.5"><Swatch state="late" /><b className="num">{sm ? sm.orange : '–'}</b> {t('im_dbt')}</span></span>}>
          {!prev ? <Empty icon={FileSpreadsheet}>{t('im_hover')}</Empty> : <>
            <div className="max-h-[520px] overflow-auto"><Table>
              <TableHeader className="sticky top-0 bg-muted"><TableRow className="hover:bg-transparent">{['f_ref', 'f_obj', 'f_pub', 'f_open', 'f_eval'].map(k => <TableHead key={k} className="text-xs first:ps-5">{t(k)}</TableHead>)}</TableRow></TableHeader>
              <TableBody>{[...prev.dossiers].sort((a, b) => hasDoubt(b) - hasDoubt(a)).map(d => (
                <TableRow key={d.ref}><TableCell className="ps-5 font-semibold whitespace-nowrap">{d.ref}</TableCell><TableCell className="max-w-72 truncate" dir="auto">{d.objet}</TableCell>
                  <Cell x={d.dates.tunepsInsertion} /><Cell x={d.dates.opening} /><Cell x={d.dates.eval_sent} /></TableRow>))}</TableBody>
            </Table></div>
            <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
              <span className="me-auto text-xs text-muted-foreground">{sm?.flags ? t('imp_flags', { n: sm.flags }) : ''}</span>
              <Button size="sm" variant="outline" disabled={!!done} onClick={() => commit(false)}><Swatch state="wait" provisional />{t('imp_allprov')}</Button>
              <Button size="sm" disabled={!!done} onClick={() => commit(true)}><Check />{t('imp_ok', { n: sm ? sm.green : 0 })}</Button>
            </div></>}
        </Section>
      </div>
    </div>
  );
}

const TABS = [['bibliotheque', 'nav_biblio_long', 'biblio_d', BookOpenText], ['delais', 'nav_ref', 'delais_d', History], ['veille', 'nav_veille_long', 'veille_d', Radar], ['import', 'nav_import', 'import_d', Upload]];

export default function Ressources({ tab, q }) {
  const { t, go } = useApp();
  const cur = TABS.find(([k]) => k === tab) || TABS[0];
  return (
    <>
      <PageHeader title={t(cur[1])} description={t(cur[2])} />
      <Tabs value={cur[0]} onValueChange={v => go(`ressources/${v}`)}>
        <TabsList className="h-9 overflow-x-auto">{TABS.map(([k, label, , Icon]) => <TabsTrigger key={k} value={k} className="gap-1.5 px-3"><Icon />{t(label)}</TabsTrigger>)}</TabsList>
      </Tabs>
      {cur[0] === 'bibliotheque' && <Bibliotheque initial={q} />}
      {cur[0] === 'delais' && <Referentiel />}
      {cur[0] === 'veille' && <Veille />}
      {cur[0] === 'import' && <Import />}
    </>
  );
}
