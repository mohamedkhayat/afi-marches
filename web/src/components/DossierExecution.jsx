// « Exécution » (v3): one lot at a time. On the data saved for the lot (PUT /api/lots/{id}/execution): avancement and
// delays (afi.execution.analyse), penalties, the décomptes with the decree's deadlines (art. 101, 103), the ordres de
// service, guarantees and receptions. Every value is entered or confirmed by a person; an ordre d'arrêt can be tried
// without saving.
import { useCallback, useEffect, useState } from 'react';
import { Icon, api, dmy, nf, pc, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const dt = n => (n == null ? '—' : `${nf(n)} DT`);
const KINDS = ['commencement', 'arret', 'reprise', 'autre'];
const STATE = { done: 'ok', late: 'late', soon: 'soon', ok: '' };

const str = v => (v == null ? '' : String(v));
const toForm = (s, amount) => (s ? {
  type_prestation: s.type_prestation, duration_days: str(s.duration_days), amount_ttc: str(s.amount_ttc),
  physical_pct: str(s.physical_pct), penalty_permille: String(+(s.penalty_per_day * 1000).toFixed(4)),
  penalty_cap_pct: String(+(s.penalty_cap * 100).toFixed(4)), ordres_service: s.ordres_service, decomptes: s.decomptes,
  caution_definitive: s.caution_definitive ?? '', retenue_garantie: s.retenue_garantie ?? '', garantie_mois: str(s.garantie_mois),
  reception_provisoire: s.reception_provisoire ?? '', reception_definitive: s.reception_definitive ?? '',
} : {
  type_prestation: 'travaux', duration_days: '', amount_ttc: amount ? String(amount) : '', physical_pct: '', penalty_permille: '1',
  penalty_cap_pct: '5', ordres_service: [{ n: 'OS 1', date: '', kind: 'commencement', objet: '' }], decomptes: [],
  caution_definitive: '', retenue_garantie: '', garantie_mois: '12', reception_provisoire: '', reception_definitive: '',
});
const opt = v => (v === '' || v == null ? null : v);
const toBody = f => ({
  type_prestation: f.type_prestation, duration_days: +f.duration_days, amount_ttc: +f.amount_ttc, physical_pct: +f.physical_pct,
  penalty_per_day: +f.penalty_permille / 1000, penalty_cap: +f.penalty_cap_pct / 100,
  ordres_service: f.ordres_service.map(o => ({ ...o, objet: o.objet || '' })),
  decomptes: f.decomptes.map(d => ({ n: +d.n, periode: d.periode || '', montant: +d.montant, recu_le: d.recu_le, constate_le: opt(d.constate_le), paye_le: opt(d.paye_le) })),
  caution_definitive: opt(f.caution_definitive) == null ? null : +f.caution_definitive,
  retenue_garantie: opt(f.retenue_garantie) == null ? null : +f.retenue_garantie,
  garantie_mois: +f.garantie_mois, reception_provisoire: opt(f.reception_provisoire), reception_definitive: opt(f.reception_definitive),
});

/** Story 124: an ordre d'arrêt / de reprise tried on the saved data; nothing is saved. */
function Simulation({ marche }) {
  const { t } = useApp();
  const [extra, setExtra] = useState({ from: '', to: '' });
  const [a, setA] = useState(null);
  const [error, setError] = useState(null);
  const run = e => {
    e.preventDefault(); setError(null);
    api('/api/execution/analyse', { ...marche, suspensions: [...marche.suspensions, extra] }).then(setA).catch(x => setError(x.message));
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

function Due({ e }) {
  const { relD } = useApp();
  if (!e) return <td>—</td>;
  return <td title={`${e.source}${e.note ? ` · ${e.note}` : ''}`}>
    <span className={`st ${STATE[e.state]}`}>{dmy(e.due)}</span>
    <small className="muted" style={{ display: 'block' }}>{e.state === 'done' ? '✓' : `${relD(e.days)}${e.estimated ? ' · ≈' : ''}`}</small></td>;
}

function LotView({ lot }) {
  const { t, relD } = useApp();
  const { saved: s, analysis: a, receptions: r } = lot;
  const row = (k, v) => [<span key={`${k}l`}>{t(k)}</span>, <b key={`${k}v`}>{v}</b>];
  const by = (n, rule) => lot.echeances.find(e => e.decompte === n && e.rule_id.startsWith(rule));
  const rd = lot.echeances.find(e => e.rule_id === 'rd_soumission');
  return (
    <div className="ex-view">
      <div className="ex-cols">
        <section className="sub-panel">
          <h3>{t('xa_title')}</h3>
          <div className="calc">
            {row('xa_time', `${pc(a.time_pct)} %`)}{row('xa_physl', `${pc(a.physical_pct)} %`)}
            {a.financial_pct != null && row('xa_fin', `${pc(a.financial_pct)} %`)}{row('xa_gap', `${pc(a.gap_pts)} ${t('xa_pts')}`)}
            <span className="line" />{row('xa_cend', `${dmy(a.contractual_end)}${a.suspended_days ? ` (+${a.suspended_days} j)` : ''}`)}
            {row('xa_end', dmy(a.projected_end))}{row('xa_late', a.delay_days == null ? '—' : relD(-a.delay_days))}
          </div>
          {!!a.actions.length && <><h4>{t('xa_actions')}</h4><ul>{a.actions.map(x => <li key={x}>{x}</li>)}</ul></>}
          <details><summary className="muted">{t('xa_steps')}</summary><ol>{a.steps.map(x => <li key={x}>{x}</li>)}</ol></details>
          <Simulation marche={lot.marche} />
        </section>
        <section className="sub-panel">
          <h3>{t('x_pen')} <span className="tag int">{t('x_ind')}</span></h3>
          <div className="calc">
            {row('ex_pen', `${pc(+(s.penalty_per_day * 1000).toFixed(4))} ‰ · ${dt(s.amount_ttc * s.penalty_per_day)}`)}
            {row('ex_cap', `${pc(+(s.penalty_cap * 100).toFixed(4))} % · ${dt(s.amount_ttc * s.penalty_cap)}`)}
            {row('x_c1', a.delay_days == null ? '—' : relD(-a.delay_days))}
            <span className="line" /><span>{t('x_c4')}{a.penalty_capped ? ` · ${t('xa_capped')}` : ''}</span><span className="tot">{dt(a.penalty_indicative)}</span>
          </div>
          <div className="disc"><Icon name="info" /><span>{t('ex_disc')}</span></div>
          <h3>{t('x_gar')}</h3>
          <div className="calc">
            {row('ex_caution', dt(s.caution_definitive))}{row('ex_retenue', dt(s.retenue_garantie))}
            <span className="line" />
            {row('x_rp', `${r.provisoire_estimee ? '≈ ' : ''}${dmy(r.provisoire)}`)}
            {row('x_rd', `${r.definitive_estimee ? '≈ ' : ''}${dmy(r.definitive)}`)}
            {rd && row('ex_rd_sub', dmy(rd.due))}
          </div>
          <p className="muted note">{t('ex_rec_note', { m: s.garantie_mois })}</p>
        </section>
      </div>
      <section className="sub-panel">
        <h3>{t('x_dec')} <span className="muted">{t('ex_dec_sub', { n: s.type_prestation === 'travaux' ? 8 : 15 })}</span></h3>
        {!s.decomptes.length ? <p className="muted">{t('ex_dec_none')}</p> : <div className="tscroll"><table className="data">
          <thead><tr><th>N°</th><th>{t('x_period')}</th><th className="num">{t('x_amt')}</th><th>{t('x_recv')}</th>
            <th>{t('ex_constat')}</th><th>{t('ex_mandat')}</th><th>{t('ex_paiement')}</th><th>{t('th_state')}</th></tr></thead>
          <tbody>{s.decomptes.map(d => (
            <tr key={d.n}><td className="ref">{d.n}</td><td>{d.periode || '—'}</td><td className="num">{nf(d.montant)}</td><td>{dmy(d.recu_le)}</td>
              <Due e={by(d.n, 'constat')} /><Due e={by(d.n, 'mandatement')} /><Due e={by(d.n, 'paiement')} />
              <td>{d.paye_le ? <span className="st ok">{t('ex_paid_on', { d: dmy(d.paye_le) })}</span> : d.constate_le ? t('ex_constated') : t('ex_received')}</td></tr>))}</tbody>
        </table></div>}
      </section>
      <section className="sub-panel">
        <h3>{t('x_os')} <span className="muted">{s.ordres_service.length}</span></h3>
        <div className="tscroll"><table className="data">
          <thead><tr><th>N°</th><th>{t('x_date')}</th><th>{t('ex_os_kind')}</th><th>{t('th_obj')}</th></tr></thead>
          <tbody>{[...s.ordres_service].sort((x, y) => x.date.localeCompare(y.date)).map(o => (
            <tr key={`${o.n}${o.date}`}><td className="ref">{o.n}</td><td>{dmy(o.date)}</td><td>{t(`ex_k_${o.kind}`)}</td><td dir="auto">{o.objet || '—'}</td></tr>))}</tbody>
        </table></div>
      </section>
    </div>);
}

/** A lot with nothing saved: what the app already knows (tracker, the dossier's calendar, art. 171), dashed « à confirmer »,
 * in the same layout as the saved view; the person checks it, adds the avancement and saves. */
function ProposedView({ lot, onConfirm }) {
  const { t } = useApp();
  const p = lot.proposed, v = p.values, src = p.sources;
  const os1 = v.ordres_service[0];
  const prov = (val, source) => <b className="prov-v" title={source || ''}>{val}</b>;
  const row = (k, val, source) => [<span key={`${k}l`}>{t(k)}</span>, val == null ? <b key={`${k}v`} className="st late">{t('ex_to_fill')}</b>
    : <span key={`${k}v`}>{prov(val, source)}</span>];
  const plus = (iso, months) => { const d = new Date(`${iso}T00:00:00`); d.setMonth(d.getMonth() + months); return d; };
  return (
    <div className="ex-view">
      <div className="disc prop-banner"><Icon name="info" /><span><b>{t('ex_prop_t')}</b>{t('ex_prop_s')}</span>
        <button type="button" className="btn sm primary" onClick={onConfirm}><Icon name="check" />{t('ex_prop_go')}</button></div>
      <div className="ex-cols">
        <section className="sub-panel">
          <h3>{t('xa_title')} <span className="tag">{t('ex_tbc')}</span></h3>
          <div className="calc">
            {row('ex_start', os1 && `≈ ${dmy(os1.date)}`, src.commencement)}
            {row('ex_duration', v.duration_days && `${v.duration_days} j`, src.duration_days)}
            {row('xa_cend', p.contractual_end && `≈ ${dmy(p.contractual_end)}`, src.duration_days)}
            {row('xa_time', p.time_pct != null ? `${pc(p.time_pct)} %` : null)}
            {row('xa_physl', null)}
          </div>
          <p className="muted note">{t('ex_prop_calc')}</p>
        </section>
        <section className="sub-panel">
          <h3>{t('x_pen')} <span className="tag int">{t('x_ind')}</span></h3>
          <div className="calc">
            {row('ex_pen', `1 ‰${v.amount_ttc ? ` · ${dt(v.amount_ttc * v.penalty_per_day)}` : ''}`, src.penalty_per_day)}
            {row('ex_cap', `5 %${v.amount_ttc ? ` · ${dt(v.amount_ttc * v.penalty_cap)}` : ''}`, src.penalty_cap)}
            {row('ex_amount', v.amount_ttc && dt(v.amount_ttc), src.amount_ttc)}
          </div>
          <h3>{t('x_gar')}</h3>
          <div className="calc">
            {row('ex_caution', null)}
            {row('x_rp', p.contractual_end && `≈ ${dmy(p.contractual_end)}`, src.duration_days)}
            {row('x_rd', p.contractual_end && `≈ ${plus(p.contractual_end, 12).toLocaleDateString('fr-FR')}`, src.garantie_mois)}
          </div>
        </section>
      </div>
      <section className="sub-panel">
        <h3>{t('x_dec')} <span className="muted">{t('ex_dec_sub', { n: v.type_prestation === 'travaux' ? 8 : 15 })}</span></h3>
        <p className="muted">{t('ex_dec_none')}</p>
      </section>
      <section className="sub-panel">
        <h3>{t('x_os')}</h3>
        {os1 ? <div className="tscroll"><table className="data">
          <thead><tr><th>N°</th><th>{t('x_date')}</th><th>{t('ex_os_kind')}</th><th>{t('th_obj')}</th></tr></thead>
          <tbody><tr><td className="ref">{os1.n}</td><td>{prov(`≈ ${dmy(os1.date)}`, src.commencement)}</td><td>{t('ex_k_commencement')}</td><td className="muted">{src.commencement}</td></tr></tbody>
        </table></div> : <p className="muted">{t('ex_no_start')}</p>}
      </section>
    </div>);
}

function Rows({ label, items, onChange, blank, cols }) {
  const { t } = useApp();
  const set = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <fieldset className="ex-os"><legend>{label}</legend>
      {items.map((x, i) => (
        <div key={i} className="ex-row">
          {cols.map(([k, lab, type, extra]) => (
            <label key={k} className="field"><span>{t(lab)}</span>
              {type === 'kind' ? <select className="input" value={x[k]} onChange={e => set(i, k, e.target.value)}>
                {KINDS.map(o => <option key={o} value={o}>{t(`ex_k_${o}`)}</option>)}</select>
                : <input className={`input${type === 'number' ? ' num' : ''}`} type={type} value={x[k] ?? ''} onChange={e => set(i, k, e.target.value)} {...extra} />}
            </label>))}
          <button type="button" className="btn sm ghost" aria-label={t('os_rm')} title={t('os_rm')} onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="x" /></button>
        </div>))}
      <button type="button" className="btn sm" onClick={() => onChange([...items, blank(items)])}><Icon name="plus" />{t('ex_add')}</button>
    </fieldset>);
}

function LotForm({ lot, onSaved, onCancel }) {
  const { t } = useApp();
  const [f, setF] = useState(toForm(lot.saved || lot.proposed?.values, lot.amount));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = e => {
    e.preventDefault(); setBusy(true); setError(null);
    api(`/api/lots/${lot.lot_id}/execution`, toBody(f), 'PUT').then(onSaved).catch(x => setError(x.message)).finally(() => setBusy(false));
  };
  const num = (k, label, props = {}) => (
    <label className="field"><span>{t(label)}</span><input className="input num" type="number" value={f[k]} onChange={set(k)} {...props} /></label>);
  return (
    <form className="ex-form" onSubmit={save}>
      <fieldset className="ex-os"><legend>{t('ex_sec_marche')}</legend>
        <div className="ex-fields">
          <label className="field"><span>{t('ex_type')}</span><select className="input" value={f.type_prestation} onChange={set('type_prestation')}>
            <option value="travaux">{t('ex_travaux')}</option><option value="fournitures">{t('ex_fournitures')}</option></select></label>
          {num('duration_days', 'ex_duration', { required: true, min: 1, step: 1 })}
          {num('amount_ttc', 'ex_amount', { required: true, min: 0.001, step: 'any' })}
          {num('physical_pct', 'xa_phys', { required: true, min: 0, max: 100, step: 'any' })}
          {num('penalty_permille', 'ex_pen', { required: true, min: 0, step: 'any' })}
          {num('penalty_cap_pct', 'ex_cap', { required: true, min: 0, step: 'any' })}
        </div>
      </fieldset>
      <Rows label={t('ex_sec_os')} items={f.ordres_service} onChange={v => setF({ ...f, ordres_service: v })}
        blank={l => ({ n: `OS ${l.length + 1}`, date: '', kind: 'arret', objet: '' })}
        cols={[['n', 'ex_os_n', 'text', { required: true, style: { width: 90 } }], ['date', 'x_date', 'date', { required: true }],
          ['kind', 'ex_os_kind', 'kind'], ['objet', 'th_obj', 'text']]} />
      <Rows label={t('ex_sec_dec')} items={f.decomptes} onChange={v => setF({ ...f, decomptes: v })}
        blank={l => ({ n: l.length + 1, periode: '', montant: '', recu_le: '', constate_le: '', paye_le: '' })}
        cols={[['n', 'ex_dec_n', 'number', { required: true, min: 1, style: { width: 70 } }], ['periode', 'x_period', 'text'],
          ['montant', 'x_amt', 'number', { required: true, min: 0.001, step: 'any' }], ['recu_le', 'x_recv', 'date', { required: true }],
          ['constate_le', 'ex_constate_le', 'date'], ['paye_le', 'ex_paye_le', 'date']]} />
      <fieldset className="ex-os"><legend>{t('x_gar')}</legend>
        <div className="ex-fields">
          {num('caution_definitive', 'ex_caution', { min: 0, step: 'any' })}
          {num('retenue_garantie', 'ex_retenue', { min: 0, step: 'any' })}
          {num('garantie_mois', 'ex_gar_mois', { required: true, min: 0, max: 120, step: 1 })}
          <label className="field"><span>{t('x_rp')}</span><input className="input" type="date" value={f.reception_provisoire} onChange={set('reception_provisoire')} /></label>
          <label className="field"><span>{t('x_rd')}</span><input className="input" type="date" value={f.reception_definitive} onChange={set('reception_definitive')} /></label>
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

export default function DossierExecution({ d }) {
  const { t } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [sel, setSel] = useState(null);
  const [editing, setEditing] = useState(false);
  const load = useCallback(() => api(`/api/dossiers/${d.id}/execution`).then(setData).catch(e => setError(e.message)), [d.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(ev => { if (ev?.type !== 'agent') load(); }), [load]);
  if (error) return <div className="disc"><Icon name="info" /><span>{error}</span></div>;
  if (!data) return <p className="muted">{t('loading')}</p>;
  if (!data.lots.length) return <div className="disc"><Icon name="info" /><span>{t('ex_nolots')}</span></div>;
  const lot = data.lots.find(l => l.lot_id === sel) || data.lots[0];
  const form = editing || !lot.saved;
  return (
    <div className="ex">
      {!data.phase_execution && <div className="disc"><Icon name="info" /><span>{t('ex_unsigned')}</span></div>}
      {data.lots.length > 1 && <div className="chips lot-chips" role="group" aria-label={t('ex_lots')}>
        {data.lots.map(l => (
          <button key={l.lot_id} type="button" aria-pressed={l.lot_id === lot.lot_id} onClick={() => { setSel(l.lot_id); setEditing(false); }}>
            <span className={`sw ${l.analysis ? (l.analysis.risk === 'critique' || l.analysis.risk === 'élevé' ? 'late' : 'ok') : 'wait'}`} />
            {t('ex_lot', { n: l.num })}<b className="ct">{l.saved ? t('ex_saved') : t('ex_todo')}</b></button>))}
      </div>}
      <section className="panel ex-lot" aria-labelledby={`lot-${lot.lot_id}`}>
        <div className="panel-h">
          <h2 id={`lot-${lot.lot_id}`}>{t('ex_lot', { n: lot.num })}{lot.attributaire ? <span className="muted"> · {lot.attributaire}</span> : null}</h2>
          {lot.analysis && <span className={`tag ${lot.analysis.risk === 'critique' || lot.analysis.risk === 'élevé' ? 'int' : 'legal'}`}>{t(`risk_${lot.analysis.risk}`)}</span>}
          {lot.saved && !form && <span className="muted ex-by">{t('ex_by', { a: lot.saved.updated_by, d: lot.saved.updated_at.replace('T', ' ') })}</span>}
          {lot.saved && !form && <button type="button" className="btn sm" onClick={() => setEditing(true)}><Icon name="edit" />{t('ex_edit')}</button>}
        </div>
        <div className="pen">
          {editing && !lot.saved && <p className="muted">{t('ex_empty')}</p>}
          {!lot.saved && !editing ? <ProposedView lot={lot} onConfirm={() => setEditing(true)} />
            : form ? <LotForm key={lot.lot_id} lot={lot} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />
            : <LotView lot={lot} />}
        </div>
      </section>
    </div>);
}
