// Transmissions to the commissions (story 113): sent, returned incomplete with reserves, resent complete, avis received.
// A log people keep; the app never transmits anything. The avis is due 20 days after a complete dossier (art. 72).
import { useCallback, useEffect, useState } from 'react';
import { api, dmy, useApp } from '../lib.jsx';

const TEXT = {
  fr: { title: 'Transmissions aux commissions', none: 'Aucune transmission enregistrée.', add: 'Enregistrer', commission: 'Commission',
        kind: 'Étape', on: 'Date', pieces: 'Pièces (séparées par des virgules)', reserves: 'Réserves', decision: 'Avis',
        due: 'avis attendu le {d} (art. 72)', by: 'par {a}',
        defaultCommission: 'Commission de contrôle des marchés compétente' },
  ar: { title: 'الإحالات على اللجان', none: 'لا توجد إحالات مسجلة.', add: 'تسجيل', commission: 'اللجنة', kind: 'المرحلة', on: 'التاريخ',
        pieces: 'الوثائق (مفصولة بفواصل)', reserves: 'التحفظات', decision: 'الرأي', due: 'الرأي منتظر يوم {d} (الفصل 72)', by: 'من طرف {a}',
        defaultCommission: 'لجنة مراقبة الصفقات المختصة' },
};
const KINDS_AR = { envoi: 'إحالة الملف', retour_incomplet: 'إرجاع لعدم الاكتمال (تحفظات)', renvoi_complet: 'إعادة الإحالة كاملا', avis: 'استلام الرأي' };

export default function Transmissions({ dossierId }) {
  const { lang, todayIso } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ commission: x.defaultCommission, kind: 'envoi', on: todayIso, pieces: '', reserves: '', decision: '' });
  const [error, setError] = useState(null);
  const load = useCallback(() => api(`/api/dossiers/${dossierId}/transmissions`).then(setData).catch(e => setError(e.message)), [dossierId]);
  useEffect(() => { load(); }, [load]);
  const submit = async e => {
    e.preventDefault(); setError(null);
    try {
      await api(`/api/dossiers/${dossierId}/transmissions`, { ...form, pieces: form.pieces.split(',').map(s => s.trim()).filter(Boolean),
        reserves: form.reserves || null, decision: form.decision || null });
      setForm(f => ({ ...f, pieces: '', reserves: '', decision: '' })); load();
    } catch (err) { setError(err.message); }
  };
  if (!data) return null;
  const kindLabel = k => lang === 'ar' ? KINDS_AR[k] : data.kinds[k];
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <section className="panel" aria-labelledby="tr-h">
      <div className="panel-h"><h3 id="tr-h">{x.title}</h3><span className="muted">{data.items.length}</span></div>
      {!data.items.length ? <p className="muted" style={{ fontSize: 12.5, padding: '10px 16px 0', margin: 0 }}>{x.none}</p>
        : <ul className="dls">{data.items.map(i => (
          <li key={i.id}><span className={`sw ${i.kind === 'retour_incomplet' ? 'late' : i.kind === 'avis' ? 'ok' : 'soon'}`} />
            <span><b>{kindLabel(i.kind)}{i.decision ? ` · ${i.decision}` : ''}</b>
              <small dir="auto">{i.commission}{i.pieces.length ? ` · ${i.pieces.join(', ')}` : ''}{i.reserves ? ` · « ${i.reserves} »` : ''}
                {i.avis_attendu ? ` · ${x.due.replace('{d}', dmy(i.avis_attendu))}` : ''} · {x.by.replace('{a}', i.actor)}</small></span>
            <span className="st">{dmy(i.on)}</span></li>))}</ul>}
      <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8, padding: '10px 16px 14px' }}>
        <label className="field"><span>{x.commission}</span><input className="input" value={form.commission} onChange={set('commission')} required /></label>
        <label className="field"><span>{x.kind}</span><select className="input" value={form.kind} onChange={set('kind')}>
          {Object.keys(data.kinds).map(k => <option key={k} value={k}>{kindLabel(k)}</option>)}</select></label>
        <label className="field"><span>{x.on}</span><input className="input" type="date" value={form.on} max={todayIso} onChange={set('on')} required /></label>
        {form.kind !== 'avis' && <label className="field"><span>{x.pieces}</span><input className="input" value={form.pieces} onChange={set('pieces')} /></label>}
        {form.kind === 'retour_incomplet' && <label className="field"><span>{x.reserves}</span><input className="input" value={form.reserves} onChange={set('reserves')} required /></label>}
        {form.kind === 'avis' && <label className="field"><span>{x.decision}</span><input className="input" value={form.decision} onChange={set('decision')} /></label>}
        <button type="submit" className="btn sm primary" style={{ alignSelf: 'end' }}>{x.add}</button>
        {error && <p role="status" style={{ gridColumn: '1/-1', color: 'var(--late-t)', fontSize: 12.5, margin: 0 }}>{error}</p>}
      </form>
    </section>);
}
