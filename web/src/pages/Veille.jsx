// Veille (module 17, stories 129–132, 134): the dated watch reports, the « ajouter à la bibliothèque » proposals,
// the register of questions to the ONMP and the HAICOP, and the wrong answers reported in Amine's panel.
// Everything here is a log or a proposal decided by a person: the app sends nothing to any organisme.
import { useCallback, useEffect, useState } from 'react';
import { Crumb, Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const TEXT = {
  fr: { title: 'Veille réglementaire', sub: 'Sources officielles relues à la demande et chaque jour ; une nouveauté devient une proposition que vous acceptez ou écartez.',
    run: 'Lancer la veille maintenant', running: 'Veille en cours…', none: 'Aucune veille lancée.', last: 'Dernière veille : {d} à {h} · {t}',
    trig: { bouton: 'lancée à la main', quotidienne: 'veille quotidienne' }, src: 'Source', st: 'État', items: 'liens', nw: 'nouveaux', ch: 'modifiés',
    status: { ok: 'lue', injoignable: 'injoignable', 'refusée': 'refusée (certificat)' },
    props: 'À ajouter à la bibliothèque', noProps: 'Aucune proposition en attente.', accept: 'Ajouter', dismiss: 'Écarter', reason: 'Motif (facultatif)',
    pst: { pending: 'à décider', accepted: 'ajoutée', dismissed: 'écartée' },
    q: 'Questions à l’ONMP et à la HAICOP', qnone: 'Aucune question enregistrée.', qnote: 'Registre tenu par le service : la question est posée hors de l’application.',
    org: 'Organisme', obj: 'Question', ref: 'Dossier (facultatif)', sent: 'Posée le', add: 'Enregistrer', next: { 'envoyée': 'Réponse reçue', 'réponse reçue': 'Intégrée' },
    answer: 'Réponse reçue', qst: { 'envoyée': 'envoyée', 'réponse reçue': 'réponse reçue', 'intégrée': 'intégrée' },
    r: 'Réponses signalées', rnone: 'Aucune réponse signalée. Le bouton « Signaler » est sous chaque réponse d’Amine.', fix: 'Corriger', corr: 'Réponse correcte',
    rst: { ouvert: 'à corriger', 'corrigé': 'corrigée' }, save: 'Enregistrer', cancel: 'Annuler', hist: 'historique' },
  ar: { title: 'اليقظة القانونية', sub: 'تُراجَع المصادر الرسمية عند الطلب وكل يوم؛ كل جديد يصبح مقترحا تقبله أو تستبعده.',
    run: 'إطلاق اليقظة الآن', running: 'اليقظة جارية…', none: 'لم تُطلق أي يقظة.', last: 'آخر يقظة: {d} على الساعة {h} · {t}',
    trig: { bouton: 'يدويا', quotidienne: 'اليقظة اليومية' }, src: 'المصدر', st: 'الحالة', items: 'روابط', nw: 'جديدة', ch: 'معدّلة',
    status: { ok: 'مقروءة', injoignable: 'تعذّر الوصول', 'refusée': 'مرفوضة (الشهادة)' },
    props: 'للإضافة إلى المكتبة', noProps: 'لا توجد مقترحات في الانتظار.', accept: 'إضافة', dismiss: 'استبعاد', reason: 'السبب (اختياري)',
    pst: { pending: 'للبتّ', accepted: 'أضيفت', dismissed: 'استُبعدت' },
    q: 'الأسئلة الموجهة إلى المرصد وإلى الهيئة', qnone: 'لا توجد أسئلة مسجلة.', qnote: 'سجلّ يمسكه المصلحة: يُطرح السؤال خارج التطبيقة.',
    org: 'الهيكل', obj: 'السؤال', ref: 'الملف (اختياري)', sent: 'تاريخ الطرح', add: 'تسجيل', next: { 'envoyée': 'وصل الرد', 'réponse reçue': 'أُدمج' },
    answer: 'الرد', qst: { 'envoyée': 'مُرسل', 'réponse reçue': 'وصل الرد', 'intégrée': 'مُدمج' },
    r: 'إجابات مُبلّغ عنها', rnone: 'لا توجد إجابات مُبلّغ عنها. زر «إبلاغ» تحت كل إجابة لأمين.', fix: 'تصحيح', corr: 'الإجابة الصحيحة',
    rst: { ouvert: 'للتصحيح', 'corrigé': 'مُصحّحة' }, save: 'حفظ', cancel: 'إلغاء', hist: 'السجل' },
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const muted = { fontSize: 12.5, padding: '10px 16px 0', margin: 0 };

export default function Veille() {
  const { lang, todayIso } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [data, setData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ organisme: 'ONMP', objet: '', dossier_ref: '', sent_on: todayIso });
  const [answering, setAnswering] = useState(null);  // { id, text } for « réponse reçue » or a report correction
  const load = useCallback(() => Promise.all([api('/api/veille'), api('/api/questions'), api('/api/reports')])
    .then(([v, q, r]) => { setData(v); setQuestions(q); setReports(r); }).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(load), [load]);
  const act = p => { setError(null); return p.then(load).catch(e => setError(e.message)); };
  const run = () => { setBusy(true); act(api('/api/veille/run', {})).finally(() => setBusy(false)); };
  const last = data?.runs[0];

  return (
    <div className="dz">
      <Crumb>{[<span key="v">{x.title}</span>]}</Crumb>
      <section className="panel">
        <div className="panel-h"><h3>{x.title}</h3>
          <button type="button" className="btn sm primary" style={{ marginInlineStart: 'auto' }} disabled={busy} onClick={run}>
            <Icon name="redo" />{busy ? x.running : x.run}</button></div>
        <p className="muted" style={muted}>{x.sub}</p>
        {error && <p role="status" style={{ ...muted, color: 'var(--late-t)' }}>{error}</p>}
        {!last ? <p className="muted" style={{ ...muted, paddingBottom: 14 }}>{x.none}</p> : <>
          <p style={{ ...muted, fontWeight: 600 }}>{fill(x.last, { d: dmy(last.run_at.slice(0, 10)), h: last.run_at.slice(11, 16), t: x.trig[last.trigger] || last.trigger })} · {last.summary}</p>
          <ul className="dls">{last.sources.map(s => (
            <li key={s.url}><span className={`sw ${s.status === 'ok' ? (s.new.length || s.changed.length ? 'soon' : 'ok') : 'late'}`} />
              <span><b><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></b>
                <small>{x.status[s.status] || s.status} · {s.count} {x.items}{s.new.length ? ` · ${s.new.length} ${x.nw}` : ''}{s.changed.length ? ` · ${s.changed.length} ${x.ch}` : ''}{s.note ? ` · ${s.note}` : ''}</small></span>
              <span /></li>))}</ul></>}
      </section>

      <section className="panel">
        <div className="panel-h"><h3>{x.props}</h3><span className="muted">{(data?.proposals || []).filter(p => p.status === 'pending').length}</span></div>
        {!(data?.proposals || []).length ? <p className="muted" style={{ ...muted, paddingBottom: 14 }}>{x.noProps}</p>
          : <ul className="dls">{data.proposals.map(p => (
            <li key={p.id}><span className={`sw ${p.status === 'pending' ? 'soon' : p.status === 'accepted' ? 'ok' : 'wait'}`} />
              <span><b dir="auto"><a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a></b>
                <small>{p.source} · {x.pst[p.status]}{p.actor ? ` · ${p.actor}` : ''}{p.reason ? ` · « ${p.reason} »` : ''}</small></span>
              {p.status === 'pending' ? <span style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn sm primary" onClick={() => act(api(`/api/veille/proposals/${p.id}/accept`, {}))}>{x.accept}</button>
                <button type="button" className="btn sm" onClick={() => { const reason = prompt(x.reason); if (reason !== null) act(api(`/api/veille/proposals/${p.id}/dismiss`, { reason: reason || null })); }}>{x.dismiss}</button>
              </span> : <span />}</li>))}</ul>}
      </section>

      <section className="panel">
        <div className="panel-h"><h3>{x.q}</h3><span className="muted">{questions.length}</span></div>
        <p className="muted" style={muted}>{x.qnote}</p>
        {!questions.length ? <p className="muted" style={muted}>{x.qnone}</p> : <ul className="dls">{questions.map(q => (
          <li key={q.id}><span className={`sw ${q.status === 'intégrée' ? 'ok' : q.status === 'réponse reçue' ? 'soon' : 'wait'}`} />
            <span><b dir="auto">{q.organisme} · {q.objet}</b>
              <small dir="auto">{dmy(q.sent_on)} · {x.qst[q.status]}{q.dossier_ref ? ` · ${q.dossier_ref}` : ''}{q.answer ? ` · « ${q.answer} »` : ''} · {x.hist} : {q.history.map(h => `${x.qst[h.status]} ${dmy(h.at.slice(0, 10))}`).join(' → ')}</small>
              {answering?.id === `q${q.id}` && <span style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input className="input" style={{ flex: 1 }} autoFocus placeholder={x.answer} value={answering.text} onChange={e => setAnswering({ ...answering, text: e.target.value })} />
                <button type="button" className="btn sm primary" onClick={() => act(api(`/api/questions/${q.id}/status`, { status: 'réponse reçue', answer: answering.text })).then(() => setAnswering(null))}>{x.save}</button>
                <button type="button" className="btn sm ghost" onClick={() => setAnswering(null)}>{x.cancel}</button></span>}</span>
            {x.next[q.status] ? <button type="button" className="btn sm" onClick={() => q.status === 'envoyée'
              ? setAnswering({ id: `q${q.id}`, text: '' }) : act(api(`/api/questions/${q.id}/status`, { status: 'intégrée' }))}>{x.next[q.status]}</button> : <span />}</li>))}</ul>}
        <form onSubmit={e => { e.preventDefault(); act(api('/api/questions', { ...form, dossier_ref: form.dossier_ref || null })).then(() => setForm(f => ({ ...f, objet: '', dossier_ref: '' }))); }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, padding: '10px 16px 14px' }}>
          <label className="field"><span>{x.org}</span><select className="input" value={form.organisme} onChange={e => setForm({ ...form, organisme: e.target.value })}>
            <option>ONMP</option><option>HAICOP</option></select></label>
          <label className="field" style={{ gridColumn: 'span 2' }}><span>{x.obj}</span><input className="input" dir="auto" required minLength={3} value={form.objet} onChange={e => setForm({ ...form, objet: e.target.value })} /></label>
          <label className="field"><span>{x.ref}</span><input className="input" value={form.dossier_ref} onChange={e => setForm({ ...form, dossier_ref: e.target.value })} /></label>
          <label className="field"><span>{x.sent}</span><input className="input" type="date" max={todayIso} required value={form.sent_on} onChange={e => setForm({ ...form, sent_on: e.target.value })} /></label>
          <button type="submit" className="btn sm primary" style={{ alignSelf: 'end' }}>{x.add}</button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-h"><h3>{x.r}</h3><span className="muted">{reports.filter(r => r.status === 'ouvert').length}</span></div>
        {!reports.length ? <p className="muted" style={{ ...muted, paddingBottom: 14 }}>{x.rnone}</p> : <ul className="dls">{reports.map(r => (
          <li key={r.id}><span className={`sw ${r.status === 'corrigé' ? 'ok' : 'late'}`} />
            <span><b dir="auto">« {r.comment} »</b>
              <small dir="auto">{x.rst[r.status]} · {r.answer.slice(0, 240)}{r.answer.length > 240 ? '…' : ''}</small>
              {r.correction && <small dir="auto" style={{ display: 'block', color: 'var(--ok-t)' }}>{x.corr} : {r.correction}</small>}
              <small className="muted" style={{ display: 'block' }}>{x.hist} : {r.history.map(h => `${h.step} ${dmy(h.at.slice(0, 10))} ${h.at.slice(11, 16)}`).join(' → ')}</small>
              {answering?.id === `r${r.id}` && <span style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <textarea className="input" rows={2} style={{ flex: 1 }} autoFocus placeholder={x.corr} value={answering.text} onChange={e => setAnswering({ ...answering, text: e.target.value })} />
                <button type="button" className="btn sm primary" onClick={() => act(api(`/api/reports/${r.id}/correct`, { correction: answering.text })).then(() => setAnswering(null))}>{x.save}</button>
                <button type="button" className="btn sm ghost" onClick={() => setAnswering(null)}>{x.cancel}</button></span>}</span>
            {r.status === 'ouvert' ? <button type="button" className="btn sm" onClick={() => setAnswering({ id: `r${r.id}`, text: '' })}>{x.fix}</button> : <span />}</li>))}</ul>}
      </section>
    </div>);
}
