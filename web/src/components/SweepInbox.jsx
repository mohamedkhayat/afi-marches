// « Brouillons prêts » (stories 117–122): what Amine's morning sweep prepared, with its trace and the « Lancer la tournée
// maintenant » button. Approve takes the draft (validated only when every field is confirmed), dismiss asks for a reason.
import { useCallback, useEffect, useState } from 'react';
import { Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';
import { modeleName } from './Studio.jsx';

const TEXT = {
  fr: { title: 'Brouillons prêts', ready: '{n} brouillon(s) prêt(s) ce matin', none: 'Aucun brouillon en attente.', run: 'Lancer la tournée maintenant',
        running: 'Tournée en cours…', approve: 'Retenir', open: 'Ouvrir', dismiss: 'Écarter', reason: 'Motif (facultatif)', confirm: 'Confirmer',
        cancel: 'Annuler', trace: 'Trace de la tournée', last: 'Dernière tournée : {d} à {h} · {n} brouillon(s) · {ms} ms', due: 'échéance {d}',
        left: '{n} champ(s) à compléter', trigger: { bouton: 'lancée à la main', '7h30': 'tournée de 7 h 30' },
        note: 'Amine prépare, une personne décide : rien n’est envoyé ni validé sans vous.' },
  ar: { title: 'مسودات جاهزة', ready: '{n} مسودة جاهزة هذا الصباح', none: 'لا توجد مسودات في الانتظار.', run: 'إطلاق الجولة الآن',
        running: 'الجولة جارية…', approve: 'اعتماد', open: 'فتح', dismiss: 'استبعاد', reason: 'السبب (اختياري)', confirm: 'تأكيد',
        cancel: 'إلغاء', trace: 'مسار الجولة', last: 'آخر جولة: {d} على الساعة {h} · {n} مسودة · {ms} م.ث', due: 'الأجل {d}',
        left: '{n} خانة يجب إكمالها', trigger: { bouton: 'يدويا', '7h30': 'جولة 7:30' },
        note: 'أمين يُعِدّ والقرار لشخص: لا يُرسل شيء ولا يُصادق عليه دونك.' },
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export default function SweepInbox() {
  const { lang } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [dismissing, setDismissing] = useState(null);
  const [reason, setReason] = useState('');
  const load = useCallback(() => api('/api/sweep/latest').then(setData).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(() => load()), [load]);
  const act = async (fn) => { setBusy(true); setError(null); try { setData(await fn()); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const run = () => act(() => api('/api/sweep/run', {}));
  const decide = (id, verb, body = {}) => act(async () => { await api(`/api/drafts/${id}/${verb}`, body); setDismissing(null); setReason(''); return api('/api/sweep/latest'); });

  const inbox = data?.inbox || [], last = data?.run;
  return (
    <section className="panel" aria-labelledby="db-sweep">
      <div className="panel-h"><h2 id="db-sweep">{x.title}</h2>
        <button type="button" className="btn sm primary" style={{ marginInlineStart: 'auto' }} disabled={busy} onClick={run}>
          <Icon name="redo" />{busy ? x.running : x.run}</button></div>
      <p style={{ fontSize: 13, fontWeight: 600, padding: '10px 16px 0', margin: 0 }}>{inbox.length ? fill(x.ready, { n: inbox.length }) : x.none}</p>
      {error && <p role="status" style={{ fontSize: 12.5, color: 'var(--late-t)', padding: '6px 16px 0', margin: 0 }}>{error}</p>}
      <ul className="dls">{inbox.map(row => (
        <li key={row.id}>
          <span className={`sw ${new Date(row.due) < new Date() ? 'late' : 'soon'}`} />
          <span><b>{row.ref} · {modeleName(null, row.modele, lang === 'ar' ? 1 : 0)}</b>
            <small dir="auto">{row.alert} · {fill(x.due, { d: dmy(row.due) })}{row.left ? ' · ' + fill(x.left, { n: row.left }) : ''}</small>
            {dismissing === row.draft_id &&
              <span style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input className="input" style={{ flex: 1, height: 28 }} placeholder={x.reason} aria-label={x.reason} value={reason} onChange={e => setReason(e.target.value)} />
                <button type="button" className="btn sm" disabled={busy} onClick={() => decide(row.draft_id, 'dismiss', { reason: reason || null })}>{x.confirm}</button>
                <button type="button" className="btn sm ghost" onClick={() => setDismissing(null)}>{x.cancel}</button></span>}</span>
          <span className="st" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn sm primary" disabled={busy} onClick={() => decide(row.draft_id, 'approve')}><Icon name="check" />{x.approve}</button>
            <a className="btn sm" href={`#dossier/${row.dossier_id}`}>{x.open}</a>
            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setDismissing(row.draft_id)}>{x.dismiss}</button></span>
        </li>))}</ul>
      {last &&
        <details style={{ padding: '0 16px 12px' }}>
          <summary className="muted" style={{ cursor: 'pointer', fontSize: 12.5 }}>
            {x.trace} — {fill(x.last, { d: dmy(last.today), h: last.started_at.slice(11, 16), n: last.drafts.length, ms: last.ms })} ({x.trigger[last.trigger] || last.trigger})</summary>
          <ol style={{ margin: '8px 0 0', paddingInlineStart: 20, fontSize: 12.5 }}>{last.steps.map((step, i) => (
            <li key={i} style={{ margin: '3px 0' }}>
              <span className={`tag ${step.kind === 'brouillon' ? 'legal' : step.kind === 'manuel' ? 'int' : ''}`}>{step.kind}</span>{' '}
              {step.dossier && <b>{step.dossier} · </b>}<span dir="auto">{step.detail}</span> <small className="muted">{step.ms} ms</small>
              {step.values && <ul style={{ margin: '2px 0', paddingInlineStart: 16 }}>{step.values.map(v =>
                <li key={v.slot}><small>{v.slot} = {v.value} <span className="muted">({typeof v.source === 'string' ? v.source : 'règle ' + (v.source?.rule_id || '')})</span></small></li>)}</ul>}
            </li>))}</ol>
        </details>}
      <p className="muted" style={{ fontSize: 12, padding: '0 16px 14px', margin: 0 }}>{x.note}</p>
    </section>);
}
