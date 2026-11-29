// Criteria drift (BF09, stories 109–110): the published cahier des charges and the evaluation report side by side; a criterion
// in the report but not in the cahier des charges is flagged « critère ajouté après publication » with both quotes and pages.
import { useState } from 'react';
import { Icon, api, useApp } from '../lib.jsx';

const TEXT = {
  fr: { title: 'Critères : publiés et appliqués', cdc: 'Cahier des charges publié', report: 'Rapport d’évaluation', run: 'Comparer',
        running: 'Lecture des deux documents…', added: 'critère ajouté après publication', changed: 'modifié', removed: 'absent du rapport',
        same: 'conforme', criterion: 'Critère', weight: 'Poids', threshold: 'Seuil', page: 'p.', none: '—', pick: 'Choisir…',
        ok: 'Aucun écart : le rapport applique les critères publiés.',
        note: 'Comparaison faite par le code sur les critères extraits ; la commission décide (art. 63).' },
  ar: { title: 'المعايير: المنشورة والمطبقة', cdc: 'كراس الشروط المنشور', report: 'تقرير التقييم', run: 'مقارنة',
        running: 'قراءة الوثيقتين…', added: 'معيار أضيف بعد النشر', changed: 'معدّل', removed: 'غائب عن التقرير',
        same: 'مطابق', criterion: 'المعيار', weight: 'الوزن', threshold: 'العتبة', page: 'ص.', none: '—', pick: 'اختيار…',
        ok: 'لا فوارق: يطبّق التقرير المعايير المنشورة.',
        note: 'مقارنة آلية على المعايير المستخرجة؛ القرار للجنة (الفصل 63).' },
};

const label = c => c.sub ? `${c.name} › ${c.sub}` : c.name;
const Quote = ({ c, x }) => c?.quote ? <small className="muted" style={{ display: 'block' }} dir="auto">« {c.quote} » · {x.page} {c.page}</small> : null;

export default function CriteriaCompare({ dossierId, docs }) {
  const { lang } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const guess = word => docs.find(d => d.filename.toLowerCase().includes(word))?.id || '';
  const [cdc, setCdc] = useState(guess('cahier') || guess('cdc'));
  const [report, setReport] = useState(guess('rapport') || guess('evaluation'));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (docs.length < 2) return null;
  const run = async () => {
    setBusy(true); setError(null);
    try { setResult(await api(`/api/dossiers/${dossierId}/checks/criteria`, { cdc_id: +cdc, report_id: +report })); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const rows = result && [
    ...result.used.map(u => {
      const added = result.added.includes(u) || result.added.some(a => label(a) === label(u));
      const change = result.changed.find(ch => label(ch.used) === label(u));
      return { key: 'u' + label(u), pub: change?.published || (added ? null : result.published.find(p => label(p) === label(u))), used: u,
               state: added ? 'added' : change ? 'changed' : 'same', fields: change?.fields || [] };
    }),
    ...result.removed.map(p => ({ key: 'p' + label(p), pub: p, used: null, state: 'removed', fields: [] }))];
  const cell = (c, field, fields) => c == null ? x.none
    : <span className={fields.includes(field) ? 'st soon' : ''}>{c[field] ?? x.none}</span>;
  return (
    <section className="panel" aria-labelledby="crit-h">
      <div className="panel-h"><h3 id="crit-h">{x.title}</h3></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '12px 16px 0', alignItems: 'end' }}>
        <label className="field" style={{ flex: 1, minWidth: 160 }}><span>{x.cdc}</span>
          <select className="input" value={cdc} onChange={e => setCdc(e.target.value)}>
            <option value="">{x.pick}</option>{docs.map(d => <option key={d.id} value={d.id}>{d.filename}</option>)}</select></label>
        <label className="field" style={{ flex: 1, minWidth: 160 }}><span>{x.report}</span>
          <select className="input" value={report} onChange={e => setReport(e.target.value)}>
            <option value="">{x.pick}</option>{docs.map(d => <option key={d.id} value={d.id}>{d.filename}</option>)}</select></label>
        <button type="button" className="btn sm primary" disabled={busy || !cdc || !report || cdc === report} onClick={run}>
          <Icon name="eye" />{busy ? x.running : x.run}</button>
      </div>
      {error && <p role="status" style={{ color: 'var(--late-t)', fontSize: 12.5, padding: '8px 16px 0', margin: 0 }}>{error}</p>}
      {rows && <div style={{ overflowX: 'auto', padding: '10px 0 0' }}>
        {!result.added.length && !result.changed.length && !result.removed.length &&
          <p style={{ fontSize: 12.5, padding: '0 16px 8px', margin: 0 }}>{x.ok}</p>}
        <table className="data"><thead><tr><th>{x.criterion}</th><th>{x.cdc}</th><th>{x.report}</th><th /></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.key} style={r.state === 'added' ? { background: 'var(--late)' } : undefined}>
              <td dir="auto"><b>{label(r.used || r.pub)}</b></td>
              <td>{r.pub ? <>{x.weight} {cell(r.pub, 'weight', r.fields)} · {x.threshold} {cell(r.pub, 'threshold', r.fields)}<Quote c={r.pub} x={x} /></> : x.none}</td>
              <td>{r.used ? <>{x.weight} {cell(r.used, 'weight', r.fields)} · {x.threshold} {cell(r.used, 'threshold', r.fields)}<Quote c={r.used} x={x} /></> : x.none}</td>
              <td><span className={`st ${r.state === 'added' || r.state === 'removed' ? 'late' : r.state === 'changed' ? 'soon' : 'ok'}`}
                style={r.state === 'added' ? { fontWeight: 700 } : undefined}>{x[r.state]}</span></td>
            </tr>))}</tbody></table>
      </div>}
      <p className="muted" style={{ fontSize: 12, padding: '8px 16px 14px', margin: 0 }}>{x.note}</p>
    </section>);
}
