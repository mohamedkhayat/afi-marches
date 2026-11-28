import { useEffect, useState } from 'react';
import { Crumb, Icon, Track, api, dmy, fmtAmt, inputStyle, useApp } from '../lib.jsx';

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
  if (error) return <div className="dz"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>;
  if (!d) return <div className="dz" />;

  const changed = v => { setD(v); reload(); };
  const dates = Object.fromEntries(d.dates.filter(x => x.value).map(x => [x.kind, x]));
  const since = SINCE[d.phase] && dates[SINCE[d.phase]];
  const j120 = d.echeances.find(e => e.rule_id === 'j120');
  const cur = TRACK_AT[d.phase];
  const toggle = k => setOpen(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const ech = d.echeances.filter(e => e.alert || e.rule_id === 'j120').sort((a, b) => a.days - b.days);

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

      <div className="xgrid">
        <div className="xcol">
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
          <div className="panel"><div className="panel-h"><h3>{t('rail_docs')}</h3></div>
            <div className="pen"><div className="disc"><Icon name="info" /><span>{t('docs_soon')}</span></div></div>
          </div>
        </div>
        <div className="xcol">
          <div className="panel"><div className="panel-h"><h3>{t('rail_refs')}</h3></div>
            <ul className="dls" style={{ paddingTop: 12 }}>{d.dates.filter(x => x.value).map(x => <DateRow key={x.id} x={x} onChange={changed} />)}</ul>
          </div>
          {!!d.flags.length && <div className="panel"><div className="panel-h"><h3>{t('fl_title')}</h3></div>
            <ul className="dls" style={{ paddingTop: 12 }}>{d.flags.map((f, i) => <li key={i}><span className="sw late" /><span><b>{f.text}</b><small>{f.source}</small></span><span /></li>)}</ul>
          </div>}
        </div>
      </div>
    </div>);
}
