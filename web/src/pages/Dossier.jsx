import { useCallback, useEffect, useRef, useState } from 'react';
import { onLive } from '../live.js';
import { Crumb, Icon, Track, api, dmy, fmtAmt, inputStyle, useApp } from '../lib.jsx';
import DraftSheet from '../components/DraftSheet.jsx';
import Chat from '../components/Chat.jsx';
import CriteriaCompare from '../components/CriteriaCompare.jsx';
import Transmissions from '../components/Transmissions.jsx';

const DECISIONS = ['approuvé', 'approuvé avec réserves', 'ajourné', 'refusé'];

/** The event that moves the dossier to its next phase, recorded by the chargé. */
function NextStep({ d, onChange }) {
  const { t, todayIso: iso } = useApp();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!d.next_events.length) return d.phase === 5 ? <div className="panel"><div className="panel-h"><h2>{t('ne_title')}</h2></div><div className="pen"><span>{t('ne_done')}</span></div></div> : null;
  const submit = kind => e => {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true); setError(null);
    api(`/api/dossiers/${d.id}/events`, { kind, value: f.get('value'), decision: f.get('decision') || null })
      .then(onChange).catch(x => setError(x.message)).finally(() => setBusy(false));
  };
  return (
    <div className="panel">
      <div className="panel-h"><h2>{t('ne_title')}</h2><span className="muted">{t(`ph_${d.phase}`)} → {t(`ph_${Math.min(d.phase + 1, 5)}`)}</span></div>
      {d.next_events.map(kind => (
        <form key={kind} className="pen" onSubmit={submit(kind)} style={{ borderBottom: '1px solid var(--hair)' }}>
          <div><b>{t(`dk_${kind}`)}</b><div className="muted" style={{ fontSize: 13 }}>{t(`ne_${kind}`)}</div></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
            <label className="field"><span>{t('pa_date')}</span><input className="input" name="value" type="date" required defaultValue={iso} max={kind === 'opening' ? undefined : iso} /></label>
            {kind === 'cm_date' && <label className="field"><span>{t('ne_decision')}</span>
              <select className="input" name="decision" required>{DECISIONS.map(x => <option key={x} value={x}>{t(`dec_${x}`)}</option>)}</select></label>}
            <button className="btn primary" type="submit" disabled={busy}>{t('ne_record')}</button>
          </div>
        </form>))}
      {error && <div className="pen"><span className="st late">{error}</span></div>}
    </div>);
}

const PL = {
  fr: { pieces: 'Pièces du dossier', none: 'Aucune pièce pour l’instant : joignez-en depuis l’agent.', draft: 'projet', valid: 'validé',
    conf: 'confidentiel', newd: 'Préparer un brouillon', pick: 'Modèle…', go: 'Créer', sel: 'Choisissez une pièce ou un brouillon à gauche.',
    m: { prorogation: 'Lettre de prorogation', convocation: 'Convocation de la commission', relance_evaluation: 'Relance de la commission d’évaluation', synthese_dg: 'Synthèse pour la DG' } },
  ar: { pieces: 'وثائق الملف', none: 'لا توجد وثائق بعد: أرفقها من المساعد.', draft: 'مشروع', valid: 'مصادق عليه',
    conf: 'سرّي', newd: 'إعداد مسودّة', pick: 'النموذج…', go: 'إنشاء', sel: 'اختر وثيقة أو مسودّة على اليمين.',
    m: { prorogation: 'رسالة التمديد', convocation: 'استدعاء اللجنة', relance_evaluation: 'تذكير لجنة التقييم', synthese_dg: 'ملخّص للإدارة العامة' } },
};

/** Left column: uploaded pieces (B's documents) and drafted letters (B's drafts); the selected draft opens in the centre. */
function Pieces({ docs, drafts, sel, onSel, dossierRef, onCreated }) {
  const { lang } = useApp();
  const p = PL[lang] ?? PL.fr;
  const [err, setErr] = useState(null);
  const create = e => {
    e.preventDefault(); setErr(null);
    api(`/api/dossiers/${dossierRef}/drafts`, { modele: new FormData(e.target).get('modele') }).then(onCreated).catch(x => setErr(x.message));
  };
  return (
    <div className="panel"><div className="panel-h"><h3>{p.pieces}</h3><span className="muted">{docs.length + drafts.length || ''}</span></div>
      <ul className="pieces">
        {drafts.map(x => (
          <li key={`d${x.id}`}><button type="button" aria-current={sel === x.id} onClick={() => onSel(x.id)}>
            <Icon name="edit" /><span><b>{p.m[x.modele] ?? x.modele}</b><small>{x.status === 'validated' ? p.valid : p.draft} · #{x.id}</small></span></button></li>))}
        {docs.map(x => (
          <li key={`f${x.id}`}><span className="pc"><Icon name={x.confidential ? 'lock' : 'file'} />
            <span><b>{x.filename}</b><small>{x.page_count ? `${x.page_count} p.` : ''}{x.confidential ? ` · ${p.conf}` : ''}</small></span></span></li>))}
        {!docs.length && !drafts.length && <li className="muted" style={{ padding: '4px 4px 8px', fontSize: 12.5 }}>{p.none}</li>}
      </ul>
      <form className="pen" onSubmit={create} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <label className="field" style={{ flex: 1 }}><span>{p.newd}</span>
          <select className="input" name="modele" required defaultValue=""><option value="" disabled>{p.pick}</option>
            {Object.entries(p.m).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="btn sm" type="submit"><Icon name="plus" />{p.go}</button>
      </form>
      {err && <div className="pen"><div className="disc"><Icon name="info" /><span>{err}</span></div></div>}
    </div>);
}

/** What the docked agent sees of the open letter, and what it says first when the letter opens (counted, no model). */
function readingOf(letter, target, j120, lang) {
  const p = PL[lang] ?? PL.fr;
  const title = p.m[letter.modele] ?? letter.modele;
  const left = Object.entries(letter.slots).filter(([k, s]) => !k.startsWith('§') && (!s.confirmed || s.value == null)).length;
  const days = letter.modele === 'prorogation' && j120 && j120.days > 0 ? j120.days : null;
  const note = lang === 'ar'
    ? `${days ? `تنتهي صلوحية العروض بعد ${days} يوما. ` : ''}أعددتُ «${title}»؛ ${left ? `${left} قيم للتحقق، مؤطرة بالبرتقالي.` : 'كل القيم مؤكدة.'}`
    : `${days ? `La validité des offres expire dans ${days} jours. ` : ''}J’ai préparé « ${title} » ; ${left ? `${left} valeur(s) restent à vérifier, encadrées en pointillé orange.` : 'toutes les valeurs sont confirmées.'}`;
  return { draft_id: letter.id, target, title, note };
}

/** Right column: Amine's panel docked with this dossier in context (the drawer launcher hides meanwhile). */
function DockedAgent({ dossierRef, onChanged, reading }) {
  useEffect(() => {
    const ctx = ref => window.dispatchEvent(new CustomEvent('afi-dossier-context', { detail: { ref } }));
    ctx(dossierRef);
    document.body.classList.add('agent-docked');
    return () => { document.body.classList.remove('agent-docked'); ctx(null); };
  }, [dossierRef]);
  return <aside className="agent-dock"><Chat dossierRef={dossierRef} onChanged={onChanged} reading={reading} /></aside>;
}

const TRACK_AT = [0, 1, 3, 4, 6, 7];  // dossier phase → current step of the 8-step track
const WHEN = ['plan', 'tunepsInsertion', 'opening', 'eval_sent', 'cm_date', null, 'signature', null];
const SINCE = { 1: 'tunepsInsertion', 2: 'eval_sent' };

function DateRow({ x, onChange }) {
  const { t } = useApp();
  const [fixing, setFixing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const post = (url, body) => { setBusy(true); setError(null); api(url, body).then(d => { setFixing(false); onChange(d); }).catch(e => setError(e.message)).finally(() => setBusy(false)); };
  const submit = e => { e.preventDefault(); const f = new FormData(e.target); post(`/api/dates/${x.id}/correct`, { value: f.get('value'), reason: f.get('reason') || null }); };
  return (
    <li style={{ gridTemplateColumns: 'auto 1fr' }}>
      <span className={`sw ${x.confirmed ? 'ok' : 'prov'}`} />
      <span>
        <b>{t(`dk_${x.kind}`)}</b>
        <small>{dmy(x.value)} · {x.confirmed ? `${t(x.corrected ? 'd_corr' : 'd_ok')}${x.decided_by ? ` ${t('d_by', { a: x.decided_by })}` : ''}` : t('d_prov')}{x.reason ? ` · ${x.reason}` : ''}</small>
        {x.doubt && !x.confirmed && <small className="muted" style={{ display: 'block' }}>{x.doubt}</small>}
        {fixing ? (
          <form onSubmit={submit} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            <input name="value" type="date" required defaultValue={x.value} style={inputStyle} autoFocus />
            <input name="reason" placeholder={t('d_reason')} style={inputStyle} />
            <button className="btn sm primary" type="submit" disabled={busy}>{t('d_save')}</button>
            <button className="btn sm ghost" type="button" onClick={() => setFixing(false)}><Icon name="x" /></button>
          </form>
        ) : (
          <span style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            {!x.confirmed && <button className="btn sm primary" type="button" disabled={busy} onClick={() => post(`/api/dates/${x.id}/confirm`, {})}>{t('d_confirm')}</button>}
            <button className="btn sm" type="button" onClick={() => setFixing(true)}>{t('d_fix')}</button>
          </span>)}
        {error && <small className="st late" style={{ display: 'block' }}>{error}</small>}
      </span>
    </li>);
}

export default function Dossier({ id }) {
  const { t, lang, relD, today, reload } = useApp();
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(new Set());
  useEffect(() => { api(`/api/dossiers/${id}`).then(setD).catch(e => setError(e.message)); }, [id]);
  // module 29: a change anywhere (a colleague, the tick) refetches this dossier
  useEffect(() => onLive(() => { api(`/api/dossiers/${id}`).then(setD).catch(() => {}); }), [id]);
  const [docs, setDocs] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [sel, setSel] = useState(null);
  const [target, setTarget] = useState('');
  useEffect(() => setTarget(''), [sel]);
  const ref = d?.ref;
  const loadPieces = useCallback(() => {
    if (!ref) return;
    api(`/api/dossiers/${ref}/documents`).then(setDocs).catch(() => setDocs([]));
    api(`/api/dossiers/${ref}/drafts`).then(setDrafts).catch(() => setDrafts([]));
  }, [ref]);
  useEffect(loadPieces, [loadPieces]);
  useEffect(() => onLive(loadPieces), [loadPieces]);
  if (error) return <div className="dz"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>;
  if (!d) return <div className="dz" />;

  const changed = v => { setD(v); reload(); };
  const dates = Object.fromEntries(d.dates.filter(x => x.value).map(x => [x.kind, x]));
  const since = SINCE[d.phase] && dates[SINCE[d.phase]];
  const j120 = d.echeances.find(e => e.rule_id === 'j120');
  const cur = TRACK_AT[d.phase];
  const toggle = k => setOpen(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const ech = d.echeances.filter(e => e.alert || e.rule_id === 'j120').sort((a, b) => a.days - b.days);
  const letter = drafts.find(x => x.id === sel);
  const reading = letter && readingOf(letter, target, j120, lang);

  return (
    <div className="dz">
      <Crumb>{[<span key="p">{t(`ph_${d.phase}`)}</span>, <span key="r">{d.ref}</span>]}</Crumb>
      <div className="dcart">
        <div className="dcart-top">
          <div><span className="refbig">{d.ref}</span><div className="obj" dir="auto">{d.objet}</div></div>
          <div><small>{t('insp_phase')}</small><span className={`v ${d.state}`}>{t(`ph_${d.phase}`)}{since && <em>{t('d_since', { n: Math.round((today - new Date(`${since.value}T00:00:00`)) / 864e5) })}</em>}</span></div>
          <div><small>{t('insp_amt')}</small><span className="v">{d.amount == null ? t('d_noamt') : <>{fmtAmt(d.amount / 1e6)} <span>{t('mdt')}</span></>}<em>{t('d_lots', { n: d.lots.length })}</em></span></div>
          <div><small>{t('insp_owner')}</small><span className="v">{d.charge}<em>{t('ao_svc')}</em></span></div>
          <div><small>{t('ao_j120')}</small><span className="v">{j120 ? <>{dmy(j120.due)}<em>J120 · {relD(j120.days)}</em></> : '—'}</span></div>
        </div>
        <Track steps={WHEN.map((k, i) => ({ k: `st_${i}`, d: k && dates[k] ? dmy(dates[k].value) : '', c: i === cur ? 'cur' : i > cur ? 'fut' : '' }))} />
      </div>

      <div className="dgrid">
        <div className="xcol">
          <Pieces docs={docs} drafts={drafts} sel={sel} onSel={setSel} dossierRef={d.ref} onCreated={x => { loadPieces(); setSel(x.id); }} />
          <div className="panel"><div className="panel-h"><h3>{t('rail_dl')}</h3></div>
            <ul className="dls" style={{ paddingTop: 12 }}>{ech.map(e => {
              const st = e.state === 'done' ? 'ok' : e.state, isOpen = open.has(e.rule_id);
              return [
                <li key={e.rule_id} tabIndex="0" role="button" aria-expanded={isOpen} style={{ cursor: 'pointer' }}
                  onClick={() => toggle(e.rule_id)} onKeyDown={k => k.key === 'Enter' && toggle(e.rule_id)}>
                  <span className={`sw ${e.provisional && e.state !== 'done' ? 'prov' : st}`} />
                  <span><b>{lang === 'ar' ? e.label_ar : (e.note_fr || e.label_fr)}</b><small>{dmy(e.due)} · {t(`cat_${e.category}`)}{e.provisional ? ` · ${t('d_prov')}` : ''}</small></span>
                  <span className={`st ${st}`}>{e.state === 'done' ? '✓' : relD(e.days)}</span>
                </li>,
                isOpen && <li key={`${e.rule_id}-steps`} style={{ display: 'block', paddingInlineStart: 18 }}>
                  <small className="muted">{t('d_steps')}</small>
                  <ol style={{ margin: '4px 0 0', paddingInlineStart: 16 }}>{e.steps.map((x, i) => <li key={i} style={{ display: 'list-item' }}>{x.text} → <strong>{x.date}</strong></li>)}</ol>
                </li>];
            })}</ul>
          </div>
        </div>
        <div className="xcol">
          {letter && <DraftSheet draft={letter} lang={lang} onChange={loadPieces} dossierRef={d.ref} docIds={docs.map(x => x.id)} onReading={setTarget} />}
          <NextStep d={d} onChange={changed} />
          <CriteriaCompare key={docs.length} dossierId={d.id} docs={docs} />
          {d.phase >= 2 && <Transmissions dossierId={d.id} />}
          <div className="panel"><div className="panel-h"><h3>{t('rail_refs')}</h3></div>
            <ul className="dls" style={{ paddingTop: 12 }}>{d.dates.filter(x => x.value).map(x => <DateRow key={x.id} x={x} onChange={changed} />)}</ul>
          </div>
          {d.flags.filter(f => f.level === 'info').map((f, i) => (
            <div key={`i${i}`} className="disc"><Icon name="info" /><span>{f.text}<small className="muted" style={{ display: 'block' }}>{f.source}</small></span></div>))}
          {d.flags.some(f => f.level !== 'info') && <div className="panel"><div className="panel-h"><h3>{t('fl_title')}</h3></div>
            <ul className="dls" style={{ paddingTop: 12 }}>{d.flags.filter(f => f.level !== 'info').map((f, i) => <li key={i}><span className="sw late" /><span><b>{f.text}</b><small>{f.source}</small></span><span /></li>)}</ul>
          </div>}
        </div>
        <DockedAgent dossierRef={d.ref} reading={reading} onChanged={() => { loadPieces(); api(`/api/dossiers/${id}`).then(setD).catch(() => {}); }} />
      </div>
    </div>);
}
