// « Exécution » (v3): the execution data saved per lot (PUT /api/lots/{id}/execution), analysed by the rules
// (afi.execution.analyse). Every value is entered or confirmed by a person; an ordre d'arrêt can be tried without saving.
import { useCallback, useEffect, useState } from 'react';
import { Icon, api, dmy, nf, pc, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const dt = n => `${nf(n)} DT`;
const EMPTY = { start: '', duration_days: '', amount_ttc: '', penalty_permille: '1', penalty_cap_pct: '5', physical_pct: '', paid_ttc: '', suspensions: [] };
const toForm = (s, amount) => (s ? { start: s.start, duration_days: String(s.duration_days), amount_ttc: String(s.amount_ttc),
  penalty_permille: String(s.penalty_per_day * 1000), penalty_cap_pct: String(s.penalty_cap * 100), physical_pct: String(s.physical_pct),
  paid_ttc: s.paid_ttc == null ? '' : String(s.paid_ttc), suspensions: s.suspensions || [] } : { ...EMPTY, amount_ttc: amount ? String(amount) : '' });
const toBody = f => ({ start: f.start, duration_days: +f.duration_days, amount_ttc: +f.amount_ttc, physical_pct: +f.physical_pct,
  penalty_per_day: +f.penalty_permille / 1000, penalty_cap: +f.penalty_cap_pct / 100, paid_ttc: f.paid_ttc === '' ? null : +f.paid_ttc,
  suspensions: f.suspensions });

function Analysis({ a, saved }) {
  const { t, relD } = useApp();
  const row = (k, v) => [<span key={`${k}l`}>{t(k)}</span>, <b key={`${k}v`}>{v}</b>];
  const late = d => (d == null ? '—' : relD(-d));
  return (
    <div className="ex-analysis">
      <div className="calc">
        {row('xa_time', `${pc(a.time_pct)} %`)}{row('xa_physl', `${pc(a.physical_pct)} %`)}
        {a.financial_pct != null && row('xa_fin', `${pc(a.financial_pct)} %`)}{row('xa_gap', `${pc(a.gap_pts)} ${t('xa_pts')}`)}
        <span className="line" />{row('xa_cend', `${dmy(a.contractual_end)}${a.suspended_days ? ` (+${a.suspended_days} j)` : ''}`)}
        {row('xa_end', dmy(a.projected_end))}{row('xa_late', late(a.delay_days))}
        <span className="line" />{row('x_c2', dt(saved.amount_ttc * saved.penalty_per_day))}{row('x_c3', dt(saved.amount_ttc * saved.penalty_cap))}
        <span>{t('x_c4')}{a.penalty_capped ? ` · ${t('xa_capped')}` : ''}</span><span className="tot">{dt(a.penalty_indicative)}</span>
      </div>
      {!!a.actions.length && <div><b>{t('xa_actions')}</b><ul>{a.actions.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <details><summary className="muted">{t('xa_steps')}</summary><ol>{a.steps.map(x => <li key={x}>{x}</li>)}</ol></details>
      <div className="disc"><Icon name="info" /><span>{t('x_disc')}</span></div>
    </div>);
}

/** Story 124: an ordre d'arrêt / de reprise tried on the saved data; nothing is saved. */
function Simulation({ saved }) {
  const { t } = useApp();
  const [extra, setExtra] = useState({ from: '', to: '' });
  const [a, setA] = useState(null);
  const [error, setError] = useState(null);
  const run = e => {
    e.preventDefault(); setError(null);
    const { updated_by: _u, updated_at: _a, ...body } = saved;
    api('/api/execution/analyse', { ...body, suspensions: [...(saved.suspensions || []), extra] }).then(setA).catch(x => setError(x.message));
  };
  return (
    <details className="ex-sim">
      <summary><b>{t('os_title')}</b> <span className="tag">{t('sim_tag')}</span></summary>
      <form onSubmit={run} className="ex-row">
        <label className="field"><span>{t('os_from')}</span><input className="input" type="date" required value={extra.from} onChange={e => setExtra({ ...extra, from: e.target.value })} /></label>
        <label className="field"><span>{t('os_to')}</span><input className="input" type="date" required min={extra.from} value={extra.to} onChange={e => setExtra({ ...extra, to: e.target.value })} /></label>
        <button type="submit" className="btn sm">{t('ex_try')}</button>
      </form>
      {error && <p className="st late">{error}</p>}
      {a && <p className="muted">{t('ex_sim_res', { e: dmy(a.contractual_end), p: dmy(a.projected_end), n: nf(a.penalty_indicative) })}</p>}
    </details>);
}

function LotForm({ lot, onSaved, onCancel }) {
  const { t } = useApp();
  const [f, setF] = useState(toForm(lot.saved, lot.amount));
  const [stop, setStop] = useState({ from: '', to: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = e => {
    e.preventDefault(); setBusy(true); setError(null);
    api(`/api/lots/${lot.lot_id}/execution`, toBody(f), 'PUT').then(onSaved).catch(x => setError(x.message)).finally(() => setBusy(false));
  };
  const num = (k, label, props = {}) => (
    <label className="field"><span>{t(label)}</span><input className="input num" type="number" required value={f[k]} onChange={set(k)} {...props} /></label>);
  return (
    <form className="ex-form" onSubmit={save}>
      <div className="ex-fields">
        <label className="field"><span>{t('ex_start')}</span><input className="input" type="date" required value={f.start} onChange={set('start')} /></label>
        {num('duration_days', 'ex_duration', { min: 1, step: 1 })}
        {num('amount_ttc', 'ex_amount', { min: 0.001, step: 'any' })}
        {num('physical_pct', 'xa_phys', { min: 0, max: 100, step: 'any' })}
        {num('penalty_permille', 'ex_pen', { min: 0, step: 'any' })}
        {num('penalty_cap_pct', 'ex_cap', { min: 0, step: 'any' })}
        <label className="field"><span>{t('ex_paid')}</span><input className="input num" type="number" min="0" step="any" value={f.paid_ttc} onChange={set('paid_ttc')} /></label>
      </div>
      <fieldset className="ex-os"><legend>{t('ex_os')}</legend>
        {!f.suspensions.length && <p className="muted">{t('ex_os_none')}</p>}
        {f.suspensions.map((s, i) => <div key={i} className="ex-row"><span>{t('os_line', { a: dmy(s.from), b: dmy(s.to) })}</span>
          <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, suspensions: f.suspensions.filter((_, j) => j !== i) })}>{t('os_rm')}</button></div>)}
        <div className="ex-row">
          <label className="field"><span>{t('os_from')}</span><input className="input" type="date" value={stop.from} onChange={e => setStop({ ...stop, from: e.target.value })} /></label>
          <label className="field"><span>{t('os_to')}</span><input className="input" type="date" min={stop.from} value={stop.to} onChange={e => setStop({ ...stop, to: e.target.value })} /></label>
          <button type="button" className="btn sm" disabled={!stop.from || !(stop.to > stop.from)}
            onClick={() => { setF({ ...f, suspensions: [...f.suspensions, stop] }); setStop({ from: '', to: '' }); }}>{t('ex_os_add')}</button>
        </div>
      </fieldset>
      <p className="muted ex-note">{t('ex_note')}</p>
      {error && <p className="st late" role="alert">{error}</p>}
      <div className="ex-row">
        <button type="submit" className="btn primary" disabled={busy}><Icon name="check" />{t('ex_save')}</button>
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>{t('ex_cancel')}</button>}
      </div>
    </form>);
}

function LotCard({ lot, onSaved }) {
  const { t } = useApp();
  const [editing, setEditing] = useState(!lot.saved);
  const a = lot.analysis;
  return (
    <section className="panel ex-lot" aria-labelledby={`lot-${lot.lot_id}`}>
      <div className="panel-h">
        <h2 id={`lot-${lot.lot_id}`}>{t('ex_lot', { n: lot.num })}{lot.attributaire ? <span className="muted"> · {lot.attributaire}</span> : null}</h2>
        {a && <span className={`tag ${a.risk === 'critique' || a.risk === 'élevé' ? 'int' : 'legal'}`}>{t(`risk_${a.risk}`)}</span>}
        {lot.saved && !editing && <button type="button" className="btn sm" style={{ marginInlineStart: 'auto' }} onClick={() => setEditing(true)}><Icon name="edit" />{t('ex_edit')}</button>}
      </div>
      <div className="pen">
        {!lot.saved && <p className="muted">{t('ex_empty')}</p>}
        {editing || !lot.saved ? <LotForm lot={lot} onCancel={lot.saved ? () => setEditing(false) : null} onSaved={x => { setEditing(false); onSaved(x); }} />
          : <>
            <p className="muted ex-by">{t('ex_by', { a: lot.saved.updated_by, d: lot.saved.updated_at.replace('T', ' ') })}</p>
            <Analysis a={a} saved={lot.saved} />
            <Simulation saved={lot.saved} />
          </>}
      </div>
    </section>);
}

export default function DossierExecution({ d }) {
  const { t } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => api(`/api/dossiers/${d.id}/execution`).then(setData).catch(e => setError(e.message)), [d.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(load), [load]);
  if (error) return <div className="disc"><Icon name="info" /><span>{error}</span></div>;
  if (!data) return <p className="muted">{t('loading')}</p>;
  return (
    <div className="ex">
      {!data.phase_execution && <div className="disc"><Icon name="info" /><span>{t('ex_unsigned')}</span></div>}
      {!data.lots.length ? <div className="disc"><Icon name="info" /><span>{t('ex_nolots')}</span></div>
        : data.lots.map(l => <LotCard key={`${l.lot_id}-${l.saved?.updated_at ?? ''}`} lot={l} onSaved={load} />)}
    </div>);
}
