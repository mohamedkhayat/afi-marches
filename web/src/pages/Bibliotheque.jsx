// Legal library (stories 69, 70, 133): search the decree (« art. 72 », « prorogation », « صلوحية العروض »), read every
// version of an article with its date d'effet, amending text and official source, and the texts the legal administrator
// adds. Added texts are searchable here; Amine cites only the decree's articles.
import { useCallback, useEffect, useState } from 'react';
import { Crumb, Icon, api, dmy, useApp } from '../lib.jsx';

const TEXT = {
  fr: { title: 'Bibliothèque juridique', sub: 'Décret 2014-1039 tel que modifié par le décret 2018-416, version applicable à la date du jour ; textes ajoutés par l’administrateur juridique.',
    ph: 'Rechercher : « art. 72 », « prorogation », « صلوحية العروض »…', go: 'Rechercher', none: 'Aucun résultat.', arts: 'Articles du décret',
    texts: 'Textes ajoutés (non cités par Amine)', versions: 'Versions', inForce: 'en vigueur', since: 'en vigueur depuis le {d}', replaces: 'remplace {x}',
    amended: 'modifié par {x}', src: 'Source officielle', add: 'Ajouter un texte', kind: 'Type', ttl: 'Intitulé', ref: 'Référence', eff: 'Date d’effet',
    url: 'Lien (facultatif)', body: 'Texte', save: 'Enregistrer', added: 'ajouté par {a} le {d}', more: 'Lire', less: 'Réduire',
    kinds: { circulaire: 'Circulaire', ccag: 'CCAG', note_interne: 'Note interne AFI', decret: 'Décret', autre: 'Autre' } },
  ar: { title: 'المكتبة القانونية', sub: 'الأمر 2014-1039 كما نُقّح بالأمر 2018-416، النسخة النافذة بتاريخ اليوم؛ النصوص المضافة من المسؤول القانوني.',
    ph: 'ابحث: «الفصل 72»، «التمديد»، «صلوحية العروض»…', go: 'بحث', none: 'لا توجد نتائج.', arts: 'فصول الأمر',
    texts: 'نصوص مضافة (لا يستشهد بها أمين)', versions: 'النسخ', inForce: 'نافذ', since: 'نافذ منذ {d}', replaces: 'يعوّض {x}',
    amended: 'نُقّح بـ {x}', src: 'المصدر الرسمي', add: 'إضافة نص', kind: 'النوع', ttl: 'العنوان', ref: 'المرجع', eff: 'تاريخ النفاذ',
    url: 'رابط (اختياري)', body: 'النص', save: 'تسجيل', added: 'أضافه {a} يوم {d}', more: 'قراءة', less: 'تصغير',
    kinds: { circulaire: 'منشور', ccag: 'كراس الشروط الإدارية العامة', note_interne: 'مذكرة داخلية', decret: 'أمر', autre: 'آخر' } },
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const BROWSE = { fr: { browse: 'Parcourir le décret', browseSub: 'titres, chapitres et sections du décret ; ouvrez un article pour le lire',
  addOpen: 'Ajouter un texte (administrateur juridique)', results: 'Résultats pour « {q} »', back: 'Revenir au sommaire' },
  ar: { browse: 'تصفح الأمر', browseSub: 'عناوين الأمر وأبوابه وأقسامه؛ افتح فصلا لقراءته', addOpen: 'إضافة نص (المسؤول القانوني)',
    results: 'نتائج «{q}»', back: 'العودة إلى الفهرس' } };

/** The decree's own table of contents (data/legal/toc.json): titres › chapitres › sections, then the articles. */
function TocNode({ node, x, lang, depth }) {
  const [article, setArticle] = useState(null);
  const [error, setError] = useState(null);
  if (node.article) {
    const n = node.article.split('/art')[1];
    const open = () => (article ? setArticle(null) : api(`/api/legal/articles/${node.article}`).then(setArticle).catch(e => setError(e.message)));
    return (
      <li className="toc-art">
        <button type="button" className="toc-a" aria-expanded={!!article} onClick={open}>
          <b>{lang === 'ar' ? `الفصل ${n}` : `Art. ${n}`}</b><span className="muted" dir="auto">{lang === 'ar' ? node.start_ar || node.start_fr : node.start_fr}</span></button>
        {error && <small className="st late">{error}</small>}
        {article && <ul className="dls toc-read"><Article a={article} x={x} lang={lang} /></ul>}
      </li>);
  }
  return (
    <li className="toc-node"><details open={depth === 0 && false}>
      <summary dir="auto">{lang === 'ar' ? node.title_ar || node.title_fr : node.title_fr}<small className="muted"> · {count(node)}</small></summary>
      <ul>{(node.children || []).map((c, i) => <TocNode key={c.id || c.article || i} node={c} x={x} lang={lang} depth={depth + 1} />)}</ul>
    </details></li>);
}
const count = n => (n.article ? 1 : (n.children || []).reduce((s, c) => s + count(c), 0));

function Article({ a, x, lang }) {
  const [open, setOpen] = useState(false);
  const [vs, setVs] = useState(null);
  const text = lang === 'ar' && a.text_ar ? a.text_ar : a.text_fr;
  const base = a.id.split('@')[0];
  return (
    <li style={{ display: 'block', padding: '10px 0' }}>
      <b>{lang === 'ar' ? `الفصل ${a.article}` : `Art. ${a.article}`}</b>
      <small className="muted" style={{ display: 'block' }} dir="auto">{(lang === 'ar' ? a.path_ar : a.path_fr)?.slice(-2).join(' › ')}</small>
      <small style={{ display: 'block' }}>{a.version} · {fill(x.since, { d: dmy(a.date_effet) })}{a.replaces ? ` · ${fill(x.replaces, { x: a.replaces })}` : ''}
        {a.amended_by ? ` · ${fill(x.amended, { x: a.amended_by })}` : ''}</small>
      <p dir="auto" style={{ margin: '6px 0', whiteSpace: 'pre-wrap' }}>{open || text.length < 420 ? text : text.slice(0, 420) + '…'}</p>
      <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {text.length >= 420 && <button type="button" className="btn sm ghost" onClick={() => setOpen(!open)}>{open ? x.less : x.more}</button>}
        <button type="button" className="btn sm ghost" onClick={() => vs ? setVs(null) : api(`/api/library/versions/${base}`).then(setVs)}>{x.versions}</button>
        {a.source_url && <a className="btn sm ghost" href={a.source_url} target="_blank" rel="noopener noreferrer"><Icon name="file" />{x.src}</a>}
      </span>
      {vs && <ol style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>{vs.map(v => (
        <li key={v.id} style={{ display: 'list-item' }}><small>{v.version} · {fill(x.since, { d: dmy(v.date_effet) })}{v.id === a.id ? ` · ${x.inForce}` : ''}</small></li>))}</ol>}
    </li>);
}

export default function Bibliotheque() {
  const { lang } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ kind: 'circulaire', title: '', reference: '', date_effet: '', url: '', text: '' });
  const [toc, setToc] = useState(null);
  const [asked, setAsked] = useState('');
  const b = BROWSE[lang] || BROWSE.fr;
  useEffect(() => { api('/api/legal/toc').then(setToc).catch(e => setError(e.message)); }, []);
  const search = useCallback(query => api(`/api/library?q=${encodeURIComponent(query)}`).then(setRes).catch(e => setError(e.message)), []);
  useEffect(() => { search(''); }, [search]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const add = e => {
    e.preventDefault(); setError(null);
    api('/api/library/texts', { ...form, reference: form.reference || null, date_effet: form.date_effet || null, url: form.url || null })
      .then(() => { setForm(f => ({ ...f, title: '', reference: '', url: '', text: '' })); search(q); }).catch(err => setError(err.message));
  };
  return (
    <div className="dz">
      <Crumb>{[<span key="b">{x.title}</span>]}</Crumb>
      <div className="pagehead"><h1>{x.title}</h1><p>{x.sub}</p></div>
      <form onSubmit={e => { e.preventDefault(); search(q); setAsked(q); }} style={{ display: 'flex', gap: 8, maxWidth: 640, marginBottom: 14 }}>
        <label className="fsearch" style={{ flex: 1 }}><Icon name="search" /><span className="sr">{x.ph}</span>
          <input type="search" dir="auto" placeholder={x.ph} value={q} onChange={e => setQ(e.target.value)} /></label>
        <button type="submit" className="btn primary">{x.go}</button>
      </form>
      {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
      <div className="stackcol">
        {res && asked && <section className="panel"><div className="panel-h"><h2>{fill(b.results, { q: asked })}</h2><span className="ct">{res.articles.length}</span>
          <button type="button" className="btn sm ghost" style={{ marginInlineStart: 'auto' }} onClick={() => { setQ(''); setAsked(''); search(''); }}>{b.back}</button></div>
          {!res.articles.length ? <p className="muted" style={{ padding: '0 16px 14px' }}>{x.none}</p>
            : <ul className="dls" style={{ padding: '0 16px' }}>{res.articles.map(a => <Article key={a.id} a={a} x={x} lang={lang} />)}</ul>}</section>}
        {!asked && <section className="panel" aria-labelledby="toc-h"><div className="panel-h"><h2 id="toc-h">{b.browse}</h2><span className="muted">{b.browseSub}</span></div>
          {!toc ? <p className="muted pad">…</p> : <ul className="toc">{toc.children.map(c => <TocNode key={c.id} node={c} x={x} lang={lang} depth={0} />)}</ul>}
        </section>}
        <section className="panel"><div className="panel-h"><h2>{x.texts}</h2><span className="ct">{res?.texts.length ?? 0}</span></div>
          <ul className="dls" style={{ padding: '0 16px' }}>{(res?.texts || []).map(t => (
            <li key={t.id} style={{ display: 'block', padding: '8px 0' }}><b dir="auto">{x.kinds[t.kind]} · {t.title}</b>
              <small className="muted" style={{ display: 'block' }}>{t.reference ? `${t.reference} · ` : ''}{t.date_effet ? `${fill(x.since, { d: dmy(t.date_effet) })} · ` : ''}{fill(x.added, { a: t.added_by, d: dmy(t.added_at.slice(0, 10)) })}
                {t.url && <> · <a href={t.url} target="_blank" rel="noopener noreferrer">{x.src}</a></>}</small>
              <p dir="auto" style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}>{t.text.slice(0, 600)}{t.text.length > 600 ? '…' : ''}</p></li>))}</ul>
          <details className="pad"><summary className="btn sm">{b.addOpen}</summary>
          <form onSubmit={add} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 8, paddingTop: 12 }}>
            <label className="field"><span>{x.kind}</span><select className="input" value={form.kind} onChange={set('kind')}>
              {Object.entries(x.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="field" style={{ gridColumn: 'span 2' }}><span>{x.ttl}</span><input className="input" dir="auto" required minLength={3} value={form.title} onChange={set('title')} /></label>
            <label className="field"><span>{x.ref}</span><input className="input" value={form.reference} onChange={set('reference')} /></label>
            <label className="field"><span>{x.eff}</span><input className="input" type="date" value={form.date_effet} onChange={set('date_effet')} /></label>
            <label className="field"><span>{x.url}</span><input className="input" type="url" value={form.url} onChange={set('url')} /></label>
            <label className="field" style={{ gridColumn: '1/-1' }}><span>{x.body}</span><textarea className="input" dir="auto" rows={4} required minLength={10} value={form.text} onChange={set('text')} /></label>
            <button type="submit" className="btn sm primary" style={{ justifySelf: 'start' }}>{x.add}</button>
          </form></details>
        </section>
      </div>
    </div>);
}
