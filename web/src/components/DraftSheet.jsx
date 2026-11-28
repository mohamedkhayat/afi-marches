import { useEffect, useState } from 'react';
import { Icon, api } from '../lib.jsx';

const SLOT = /\{\{(\w+)\}\}/g;
const L = {
  fr: { check: n => `${n} à vérifier`, ok: 'Tous les champs confirmés', exp: 'Exporter .docx', val: 'Valider', done: 'Validé',
    confirm: 'Confirmer', cancel: 'Annuler', src: 'Source', none: 'à compléter', note: 'Cliquez sur un champ pour le vérifier ou le corriger. La validation reste humaine.' },
  ar: { check: n => `${n} للتثبّت`, ok: 'كل الحقول مؤكّدة', exp: 'تصدير .docx', val: 'مصادقة', done: 'مصادق عليه',
    confirm: 'تأكيد', cancel: 'إلغاء', src: 'المصدر', none: 'للإتمام', note: 'انقر على حقل للتثبّت منه أو تصحيحه. المصادقة بشرية.' },
};
const srcText = s => (typeof s === 'string' ? s : s?.rule_id ? `règle ${s.rule_id}` : s?.quote || '');

/** A drafted letter (B's draft: {id, modele, slots, status}) inside its modèle's paragraphs; each slot is a chip to check. */
export default function DraftSheet({ draft, lang = 'fr', onChange }) {
  const t = L[lang] ?? L.fr;
  const [paras, setParas] = useState(null);
  const [edit, setEdit] = useState(null);  // { name, value }
  const [err, setErr] = useState(null);
  useEffect(() => { api(`/api/modeles/${draft.modele}`).then(m => setParas(m.paragraphs)).catch(e => setErr(e.message)); }, [draft.modele]);

  const pending = Object.values(draft.slots).filter(s => !s.confirmed || s.value == null).length;
  const validated = draft.status === 'validated';
  const run = p => { setErr(null); p.then(v => { setEdit(null); onChange?.(v); }).catch(e => setErr(e.message)); };
  const save = e => { e.preventDefault(); run(api(`/api/drafts/${draft.id}/edit`, { values: { [edit.name]: edit.value } })); };

  const chip = (name, k) => {
    const s = draft.slots[name] ?? {};
    const low = !s.confirmed || s.value == null;
    return <button key={k} type="button" className={`chip${low ? ' low' : ''}`} title={`${t.src} : ${srcText(s.source)}`}
      onClick={() => !validated && setEdit({ name, value: s.value ?? '' })}>{s.value ?? `[${name} · ${t.none}]`}</button>;
  };
  const line = (text, k) => text.split(SLOT).map((part, i) => (i % 2 ? chip(part, `${k}-${i}`) : part));

  return (
    <div className="draft">
      <div className="draft-bar">
        <span className={`st ${pending ? 'late' : 'ok'}`}>{pending ? t.check(pending) : t.ok}</span>
        <a className="btn sm ghost" href={`/api/drafts/${draft.id}/export`} download><Icon name="down" />{t.exp}</a>
        <button type="button" className="btn sm primary" disabled={!!pending || validated}
          onClick={() => run(api(`/api/drafts/${draft.id}/validate`, {}))}><Icon name="check" />{validated ? t.done : t.val}</button>
      </div>
      {edit && <form className="draft-edit" onSubmit={save}>
        <label className="field" style={{ flex: 1 }}><span>{edit.name} · {t.src} : {srcText(draft.slots[edit.name]?.source)}</span>
          <input className="input" autoFocus value={edit.value} onChange={e => setEdit({ ...edit, value: e.target.value })} required /></label>
        <button className="btn sm primary" type="submit">{t.confirm}</button>
        <button className="btn sm ghost" type="button" onClick={() => setEdit(null)}>{t.cancel}</button>
      </form>}
      {err && <div className="disc"><Icon name="info" /><span>{err}</span></div>}
      <article className="sheet" aria-label={draft.modele} dir="ltr" lang="fr">
        <span className="stamp">{validated ? 'DOCUMENT VALIDÉ' : 'PROJET À VALIDER'}</span>
        {(paras ?? []).map((p, i) => <p key={i}>{p.split('\n').map((ln, j) => <span key={j}>{j > 0 && <br />}{line(ln, `${i}-${j}`)}</span>)}</p>)}
      </article>
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{t.note}</p>
    </div>);
}
