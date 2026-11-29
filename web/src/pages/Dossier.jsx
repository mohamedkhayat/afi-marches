// A dossier (v3): its summary, then three tabs (« Suivi et délais », « Documents et brouillons », « Exécution ») and its
// history. Amine opens on demand with this dossier selected; documents are managed here only.
import { useEffect, useState } from 'react';
import { onLive } from '../live.js';
import { Crumb, Icon, Track, api, dmy, fmtAmt, inputStyle, useApp } from '../lib.jsx';
import Transmissions from '../components/Transmissions.jsx';
import DossierDocuments from '../components/DossierDocuments.jsx';
import DossierExecution from '../components/DossierExecution.jsx';
import Rappels from '../components/Rappels.jsx';
import { openAgent } from '../components/AgentDrawer.jsx';

const DECISIONS = ['approuvé', 'approuvé avec réserves', 'ajourné', 'refusé'];
const TABS = [['suivi', 'tab_suivi'], ['documents', 'tab_docs'], ['execution', 'tab_exec']];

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
        <form key={kind} className="pen ne" onSubmit={submit(kind)}>
          <div><b>{t(`dk_${kind}`)}</b><div className="muted">{t(`ne_${kind}`)}</div></div>
          <div className="ne-f">
            <label className="field"><span>{t('pa_date')}</span><input className="input" name="value" type="date" required defaultValue={iso} max={kind === 'opening' ? undefined : iso} /></label>
            {kind === 'cm_date' && <label className="field"><span>{t('ne_decision')}</span>
              <select className="input" name="decision" required>{DECISIONS.map(x => <option key={x} value={x}>{t(`dec_${x}`)}</option>)}</select></label>}
            <button className="btn primary" type="submit" disabled={busy}>{t('ne_record')}</button>
          </div>
        </form>))}
      {error && <div className="pen"><span className="st late" role="alert">{error}</span></div>}
    </div>);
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
            <input name="value" type="date" required defaultValue={x.value} style={inputStyle} autoFocus aria-label={t(`dk_${x.kind}`)} />
            <input name="reason" placeholder={t('d_reason')} style={inputStyle} aria-label={t('d_reason')} />
            <button className="btn sm primary" type="submit" disabled={busy}>{t('d_save')}</button>
            <button className="btn sm ghost" type="button" aria-label={t('ex_cancel')} onClick={() => setFixing(false)}><Icon name="x" /></button>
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

function Suivi({ d, changed }) {
  const { t, lang, relD } = useApp();
  const [open, setOpen] = useState(new Set());
  const toggle = k => setOpen(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const ech = d.echeances.filter(e => e.alert || e.rule_id === 'j120').sort((a, b) => a.days - b.days);
  return (
    <div className="twocol">
      <div className="stackcol">
        <NextStep d={d} onChange={changed} />
        <div className="panel"><div className="panel-h"><h2>{t('rail_dl')}</h2><span className="muted">{t('d_tap')}</span></div>
          {!ech.length ? <p className="muted pad">{t('d_noech')}</p> : <ul className="dls">{ech.map(e => {
            const st = e.state === 'done' ? 'ok' : e.state, isOpen = open.has(e.rule_id);
            return [
              <li key={e.rule_id} tabIndex="0" role="button" aria-expanded={isOpen} style={{ cursor: 'pointer' }}
                onClick={() => toggle(e.rule_id)} onKeyDown={k => (k.key === 'Enter' || k.key === ' ') && (k.preventDefault(), toggle(e.rule_id))}>
                <span className={`sw ${e.provisional && e.state !== 'done' ? 'prov' : st}`} />
                <span><b>{lang === 'ar' ? e.label_ar : (e.note_fr || e.label_fr)}</b><small>{dmy(e.due)} · {t(`cat_${e.category}`)}{e.provisional ? ` · ${t('d_prov')}` : ''}</small></span>
                <span className={`st ${st}`}>{e.state === 'done' ? '✓' : relD(e.days)}</span>
              </li>,
              isOpen && <li key={`${e.rule_id}-steps`} className="steps-li">
                <small className="muted">{t('d_steps')}</small>
                <ol>{e.steps.map((x, i) => <li key={i}>{x.text} → <strong>{x.date}</strong></li>)}</ol>
              </li>];
          })}</ul>}
        </div>
        {d.phase >= 2 && <Transmissions dossierId={d.id} />}
      </div>
      <div className="stackcol">
        <Rappels id={d.id} />
        <div className="panel"><div className="panel-h"><h2>{t('rail_refs')}</h2></div>
          {!d.dates.some(x => x.value) ? <p className="muted pad">{t('d_nodates')}</p>
            : <ul className="dls">{d.dates.filter(x => x.value).map(x => <DateRow key={x.id} x={x} onChange={changed} />)}</ul>}
        </div>
        {d.flags.filter(f => f.level === 'info').map((f, i) => (
          <div key={`i${i}`} className="disc"><Icon name="info" /><span>{f.text}<small className="muted" style={{ display: 'block' }}>{f.source}</small></span></div>))}
        {d.flags.some(f => f.level !== 'info') && <div className="panel"><div className="panel-h"><h2>{t('fl_title')}</h2></div>
          <ul className="dls">{d.flags.filter(f => f.level !== 'info').map((f, i) => <li key={i}><span className="sw late" /><span><b>{f.text}</b><small>{f.source}</small></span><span /></li>)}</ul>
        </div>}
      </div>
    </div>);
}

/** Every change made to this dossier (audit log, append-only). */
function History({ id }) {
  const { t } = useApp();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api(`/api/dossiers/${id}/history`).then(setRows).catch(e => setError(e.message)); }, [id]);
  if (error) return <div className="disc"><Icon name="info" /><span>{error}</span></div>;
  if (!rows) return <p className="muted">{t('loading')}</p>;
  return (
    <div className="panel">
      <div className="panel-h"><h2>{t('h_title')}</h2><span className="muted">{t('h_sub')}</span></div>
      {!rows.length ? <p className="muted pad">{t('h_none')}</p> : (
        <div className="tscroll"><table className="data">
          <thead><tr><th>{t('h_at')}</th><th>{t('h_who')}</th><th>{t('h_what')}</th><th>{t('h_change')}</th></tr></thead>
          <tbody>{[...rows].reverse().map((r, i) => (
            <tr key={i}><td className="nowrap">{r.at.slice(0, 16).replace('T', ' ')}</td><td>{r.actor}</td>
              <td><b>{r.action}</b><small className="muted" style={{ display: 'block' }} dir="auto">{r.target}</small></td>
              <td dir="auto" className="h-chg">{r.before != null && <del>{r.before}</del>}{r.after != null && <ins>{r.after}</ins>}
                {r.reason && <small className="muted" style={{ display: 'block' }}>« {r.reason} »</small>}</td></tr>))}</tbody>
        </table></div>)}
    </div>);
}

export default function Dossier({ id, tab }) {
  const { t, relD, today, reload } = useApp();
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api(`/api/dossiers/${id}`).then(setD).catch(e => setError(e.message)); }, [id]);
  // module 29: a change anywhere (a colleague, the tick, Amine) refetches this dossier
  useEffect(() => onLive(() => { api(`/api/dossiers/${id}`).then(setD).catch(() => {}); }), [id]);
  if (error) return <div className="dz"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>;
  if (!d) return <div className="dz"><p className="muted">{t('loading')}</p></div>;

  const changed = v => { setD(v); reload(); };
  const dates = Object.fromEntries(d.dates.filter(x => x.value).map(x => [x.kind, x]));
  const since = SINCE[d.phase] && dates[SINCE[d.phase]];
  const j120 = d.echeances.find(e => e.rule_id === 'j120');
  const cur = TRACK_AT[d.phase];
  const current = TABS.some(([k]) => k === tab) || tab === 'historique' ? tab : 'suivi';

  return (
    <div className="dz">
      <Crumb>{[<span key="p">{t(`ph_${d.phase}`)}</span>, <span key="r">{d.ref}</span>]}</Crumb>
      <div className="dcart">
        <div className="dcart-top">
          <div><h1 className="refbig">{d.ref}</h1><div className="obj" dir="auto">{d.objet}</div></div>
          <div><small>{t('insp_phase')}</small><span className={`v ${d.state}`}>{t(`ph_${d.phase}`)}{since && <em>{t('d_since', { n: Math.round((today - new Date(`${since.value}T00:00:00`)) / 864e5) })}</em>}</span></div>
          <div><small>{t('insp_amt')}</small><span className="v">{d.amount == null ? t('d_noamt') : <>{fmtAmt(d.amount / 1e6)} <span>{t('mdt')}</span></>}<em>{t('d_lots', { n: d.lots.length })}</em></span></div>
          <div><small>{t('insp_owner')}</small><span className="v">{d.charge}<em>{t('ao_svc')}</em></span></div>
          <div><small>{t('ao_j120')}</small><span className="v">{j120 ? <>{dmy(j120.due)}<em>J120 · {relD(j120.days)}</em></> : '—'}</span></div>
        </div>
        <Track steps={WHEN.map((k, i) => {
          const f = d.forecast?.[i];
          return { k: `st_${i}`, d: k && dates[k] ? dmy(dates[k].value) : '', c: i === cur ? 'cur' : i > cur ? 'fut' : '',
            e: f?.estimate && dmy(f.estimate), late: f?.late, warn: f?.after_j120, title: f?.source };
        })} />
        {d.forecast?.some(f => f.estimate) && <details className="track-why">
          <summary>{t('fc_title')}</summary>
          <ul>{d.forecast.filter(f => f.estimate).map(f => (
            <li key={f.step}><b>{t(`st_${f.step}`)}</b> ≈ {dmy(f.estimate)}{f.late && <span className="st late"> · {t('fc_late')}</span>}
              {f.after_j120 && <span className="st late"> · {t('fc_j120')}</span>}<small className="muted">{f.source}</small></li>))}</ul>
          <p className="muted">{t('fc_note')}</p>
        </details>}
      </div>
      <div className="dtabs">
        <nav className="tabs" aria-label={t('tab_label')}>
          {TABS.map(([k, label]) => <a key={k} href={`#dossier/${d.id}/${k}`} aria-current={current === k ? 'page' : undefined}>{t(label)}</a>)}
          <a href={`#dossier/${d.id}/historique`} className="tab-aside" aria-current={current === 'historique' ? 'page' : undefined}><Icon name="redo" />{t('tab_hist')}</a>
        </nav>
        <button type="button" className="btn sm" onClick={openAgent}><Icon name="quote" />{t('ask_amine')}</button>
      </div>
      <div className="dtab">
        {current === 'suivi' && <Suivi d={d} changed={changed} />}
        {current === 'documents' && <DossierDocuments d={d} />}
        {current === 'execution' && <DossierExecution d={d} />}
        {current === 'historique' && <History id={d.id} />}
      </div>
    </div>);
}
