import { useCallback, useEffect, useState } from 'react';
import { Icon, api } from '../lib.jsx';

const SLOT = /\{\{(\w+)\}\}/g;
const L = {
  fr: { check: n => `${n} à vérifier`, ok: 'Tous les champs confirmés', exp: 'Exporter .docx', val: 'Valider', done: 'Validé',
    confirm: 'Confirmer', cancel: 'Annuler', src: 'Source', none: 'à compléter', para: 'Paragraphe',
    ask: 'Proposer avec l’agent', askPh: 'Consigne (facultatif) : « plus court », « cite le PV »…',
    askField: 'Propose la valeur à partir du dossier et de ses documents.', askPara: 'Améliore ce paragraphe.',
    asking: 'L’agent prépare une proposition…', sugg: 'Propositions de l’agent', now: 'Actuel', prop: 'Proposé',
    accept: 'Accepter', fix: 'Modifier', refuse: 'Refuser', again: 'Régénérer', empty: '(vide)',
    keep: 'Gardez les champs {{…}} : ce sont les valeurs du dossier.',
    note: 'Cliquez sur un champ ou sur ✎ d’un paragraphe : saisissez vous-même ou demandez une proposition à l’agent. Rien n’est appliqué sans votre accord ; la validation reste humaine.' },
  ar: { check: n => `${n} للتثبّت`, ok: 'كل الحقول مؤكّدة', exp: 'تصدير .docx', val: 'مصادقة', done: 'مصادق عليه',
    confirm: 'تأكيد', cancel: 'إلغاء', src: 'المصدر', none: 'للإتمام', para: 'فقرة',
    ask: 'اقتراح من المساعد', askPh: 'تعليمة (اختيارية): «أقصر»، «استشهد بالمحضر»…',
    askField: 'Propose la valeur à partir du dossier et de ses documents.', askPara: 'Améliore ce paragraphe.',
    asking: 'المساعد يعدّ اقتراحا…', sugg: 'اقتراحات المساعد', now: 'الحالي', prop: 'المقترح',
    accept: 'قبول', fix: 'تعديل', refuse: 'رفض', again: 'إعادة التوليد', empty: '(فارغ)',
    keep: 'احتفظ بالحقول {{…}}: هي قيم الملف.',
    note: 'انقر على حقل أو على ✎ فقرة: اكتب بنفسك أو اطلب اقتراحا من المساعد. لا يُطبَّق شيء دون موافقتك، والمصادقة بشرية.' },
};
const srcText = s => (typeof s === 'string' ? s : s?.rule_id ? `règle ${s.rule_id}` : s?.quote || '');

/** A drafted letter (B's draft: {id, modele, slots, status}) inside its modèle's paragraphs.
 *  Fields and paragraphs (« §n ») are edited by hand, or the agent proposes (B's /propose-edit) and the chargé
 *  accepts, modifies, refuses or regenerates (B's proposals, journalised). */
export default function DraftSheet({ draft, lang = 'fr', onChange, dossierRef, docIds = [], onReading }) {
  const t = L[lang] ?? L.fr;
  const [paras, setParas] = useState(null);
  const [edit, setEdit] = useState(null);  // { name, value, label, multi }
  const [instr, setInstr] = useState('');
  const [props, setProps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [fixing, setFixing] = useState(null);  // { id, value }
  const [err, setErr] = useState(null);
  useEffect(() => { api(`/api/modeles/${draft.modele}`).then(m => setParas(m.paragraphs)).catch(e => setErr(e.message)); }, [draft.modele]);
  const loadProps = useCallback(() => {
    if (!dossierRef) return;
    api(`/api/dossiers/${dossierRef}/proposals`)
      .then(all => setProps(all.filter(p => p.kind === 'edit' && p.status === 'pending' && p.source?.draft_id === draft.id)))
      .catch(() => setProps([]));
  }, [dossierRef, draft.id]);
  useEffect(loadProps, [loadProps, draft]);

  const fields = Object.entries(draft.slots).filter(([k]) => !k.startsWith('§'));
  const pending = fields.filter(([, s]) => !s.confirmed || s.value == null).length;
  const validated = draft.status === 'validated';
  const done = v => { setEdit(null); setInstr(''); setFixing(null); onChange?.(v); loadProps(); };
  const run = p => { setErr(null); return p.then(done).catch(e => setErr(e.message)); };
  const save = e => { e.preventDefault(); run(api(`/api/drafts/${draft.id}/edit`, { values: { [edit.name]: edit.value } })); };
  const propose = (name, instruction) => {
    setErr(null); setBusy(true);
    return api(`/api/drafts/${draft.id}/propose-edit`, { slot: name, instruction, document_ids: docIds })
      .then(() => { setEdit(null); setInstr(''); loadProps(); })
      .catch(e => setErr(e.message)).finally(() => setBusy(false));
  };
  const decide = (p, action, value) => run(api(`/api/proposals/${p.id}/${action}`, value === undefined ? {} : { value }));
  const regenerate = p => api(`/api/proposals/${p.id}/regenerate`, {})
    .then(() => propose(p.target, p.source?.instruction || t.askPara)).catch(e => setErr(e.message));

  const paraText = i => draft.slots[`§${i + 1}`]?.value ?? paras[i];
  const label = name => (name.startsWith('§') ? `${t.para} ${name}` : name);
  const chip = (name, k) => {
    const s = draft.slots[name] ?? {};
    const low = !s.confirmed || s.value == null;
    return <button key={k} type="button" className={`chip${low ? ' low' : ''}`} title={`${t.src} : ${srcText(s.source)}`}
      onClick={() => { onReading?.(name); !validated && setEdit({ name, value: s.value ?? '', label: `${name} · ${t.src} : ${srcText(s.source)}` }); }}>
      {s.value ?? `[${name} · ${t.none}]`}</button>;
  };
  const line = (text, k) => text.split(SLOT).map((part, i) => (i % 2 ? chip(part, `${k}-${i}`) : part));
  const preview = text => (text ? text.split('\n').map((ln, j) => <span key={j}>{j > 0 && <br />}{line(ln, `pv-${j}`)}</span>) : t.empty);

  return (
    <div className="draft">
      <div className="draft-bar">
        <span className={`st ${pending ? 'late' : 'ok'}`}>{pending ? t.check(pending) : t.ok}</span>
        <a className="btn sm ghost" href={`/api/drafts/${draft.id}/export`} download><Icon name="down" />{t.exp}</a>
        <button type="button" className="btn sm primary" disabled={!!pending || validated}
          onClick={() => run(api(`/api/drafts/${draft.id}/validate`, {}))}><Icon name="check" />{validated ? t.done : t.val}</button>
      </div>

      {edit && <form className="draft-edit" onSubmit={save} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <label className="field"><span>{edit.label}</span>
          {edit.multi
            ? <textarea className="input" rows={4} autoFocus value={edit.value} onChange={e => setEdit({ ...edit, value: e.target.value })} required />
            : <input className="input" autoFocus value={edit.value} onChange={e => setEdit({ ...edit, value: e.target.value })} required />}</label>
        {edit.multi && <small className="muted">{t.keep}</small>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn sm primary" type="submit">{t.confirm}</button>
          <button className="btn sm ghost" type="button" onClick={() => { setEdit(null); setInstr(''); }}>{t.cancel}</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input className="input" style={{ flex: 1 }} value={instr} placeholder={t.askPh} onChange={e => setInstr(e.target.value)} />
          <button className="btn sm" type="button" disabled={busy}
            onClick={() => propose(edit.name, instr || (edit.multi ? t.askPara : t.askField))}><Icon name="edit" />{t.ask}</button>
        </div>
        {busy && <small className="muted" aria-live="polite">{t.asking}</small>}
      </form>}

      {props.length > 0 && <div className="panel" aria-live="polite">
        <div className="panel-h"><h3>{t.sugg}</h3><span className="muted">{props.length}</span></div>
        <ul className="dls" style={{ paddingTop: 8 }}>{props.map(p => (
          <li key={p.id} style={{ display: 'block' }}>
            <b>{label(p.target)}</b>{p.source?.instruction && <small className="muted"> · « {p.source.instruction} »</small>}
            <div className="sheet" style={{ padding: '10px 14px', margin: '6px 0', maxWidth: 'none', fontSize: 13.5 }}>
              <small className="muted">{t.now} : </small>{preview(p.current?.value)}<br />
              <small className="muted">{t.prop} : </small><b>{preview(p.proposed?.value)}</b>
              {p.source?.note && <><br /><small className="muted">{p.source.note}</small></>}
            </div>
            {fixing?.id === p.id
              ? <form style={{ display: 'flex', gap: 8 }} onSubmit={e => { e.preventDefault(); decide(p, 'correct', fixing.value); }}>
                  <input className="input" style={{ flex: 1 }} autoFocus value={fixing.value} onChange={e => setFixing({ ...fixing, value: e.target.value })} />
                  <button className="btn sm primary" type="submit">{t.confirm}</button>
                  <button className="btn sm ghost" type="button" onClick={() => setFixing(null)}>{t.cancel}</button></form>
              : <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn sm primary" type="button" onClick={() => decide(p, 'accept')}><Icon name="check" />{t.accept}</button>
                  <button className="btn sm" type="button" onClick={() => setFixing({ id: p.id, value: p.proposed?.value ?? '' })}><Icon name="edit" />{t.fix}</button>
                  <button className="btn sm" type="button" onClick={() => decide(p, 'refuse')}><Icon name="x" />{t.refuse}</button>
                  <button className="btn sm ghost" type="button" disabled={busy} onClick={() => regenerate(p)}><Icon name="redo" />{t.again}</button>
                </div>}
          </li>))}</ul>
      </div>}

      {err && <div className="disc"><Icon name="info" /><span>{err}</span></div>}
      <article className="sheet" aria-label={draft.modele} dir="ltr" lang="fr">
        <span className="stamp">{validated ? 'DOCUMENT VALIDÉ' : 'PROJET À VALIDER'}</span>
        {(paras ?? []).map((_, i) => {
          const text = paraText(i), key = `§${i + 1}`;
          return <p key={i} className="para-edit">
            {text.split('\n').map((ln, j) => <span key={j}>{j > 0 && <br />}{line(ln, `${i}-${j}`)}</span>)}
            {!validated && <button type="button" className="para-btn" title={`${t.para} ${key}`} aria-label={`${t.para} ${key}`}
              onClick={() => { onReading?.(key); setEdit({ name: key, value: text, label: `${t.para} ${key}`, multi: true }); }}>✎ {key}</button>}
          </p>;
        })}
      </article>
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{t.note}</p>
    </div>);
}
