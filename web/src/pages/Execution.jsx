import { useEffect, useState } from 'react';
import { Crumb, Icon, Track, api, dmy, nf, pc, useApp } from '../lib.jsx';

// The example marché M-04 (synthetic figures, as in the prototype): the tracker stops before execution.
const MARCHE = { start: '2026-01-15', duration_days: 425, amount_ttc: 6800000, penalty_per_day: 0.001,
  penalty_cap: 0.05, paid_ttc: 3780000, suspensions: [{ from: '2026-03-03', to: '2026-03-24' }] };
const dt = n => `${nf(n)} DT`;
const Ok = ({ k }) => { const { t } = useApp(); return <span className="st ok"><Icon name="check" style={{ width: 14, height: 14 }} /><span>{t(k)}</span></span>; };

export default function Execution() {
  const { t, relD } = useApp();
  const [phys, setPhys] = useState(50);
  const [a, setA] = useState(null);
  const [error, setError] = useState(null);
  const [clauseOk, setClauseOk] = useState(false);
  const [toast, setToast] = useState(null);
  // story 124: ordres d'arrêt / de reprise tried here only; the real marché is not changed
  const [simOs, setSimOs] = useState([]);
  const [osForm, setOsForm] = useState({ from: '', to: '' });
  useEffect(() => {
    if (!(phys >= 0 && phys <= 100)) return;
    setError(null);
    api('/api/execution/analyse', { ...MARCHE, physical_pct: phys, suspensions: [...MARCHE.suspensions, ...simOs] }).then(setA).catch(e => { setA(null); setError(e.message); });
  }, [phys, simOs]);
  useEffect(() => { if (!toast) return undefined; const h = setTimeout(() => setToast(null), 2600); return () => clearTimeout(h); }, [toast]);
  const row = (k, v) => [<span key={`${k}l`}>{t(k)}</span>, <b key={`${k}v`}>{v}</b>];
  const late = d => (d == null ? '—' : relD(-d));

  return (
    <div className="dz">
      <Crumb>{[<span key="p">{t('ph_5')}</span>, <span key="r">M-04/2025</span>]}</Crumb>
      <div className="dcart">
        <div className="dcart-top">
          <div><span className="refbig">M-04/2025</span><div className="obj">{t('m_obj')}</div></div>
          <div><small>{t('m_holder')}</small><span className="v">Sté Travaux du Sahel<em>{t('m_since')}</em></span></div>
          <div><small>{t('insp_amt')}</small><span className="v">6 800 000 DT<em>{t('m_ttc')}</em></span></div>
          <div><small>{t('m_delay')}</small><span className="v"><span>{t('m_delay_v')}</span><em>{t('d21os')}</em></span></div>
          <div><small>{t('m_prog')}</small><span className="v">55,6 %<em>{t('m_prog_v')}</em></span></div>
        </div>
        <Track steps={[{ k: 'xs_0', d: '15/01/2026' }, { k: 'xs_1', d: '10/04/2026' }, { k: 'xs_2', d: '08/07/2026' }, { k: 'xs_3', d: t('xs_due'), c: 'cur' }, { k: 'xs_4', d: '~05/04/2027', c: 'fut' }, { k: 'xs_5', d: '~05/04/2028', c: 'fut' }]} />
      </div>
      <div className="xgrid">
        <div className="xcol">
          <div className="panel">
            <div className="panel-h"><h3>{t('x_dec')}</h3><span className="muted">{t('x_dec_r')}</span></div>
            <div style={{ overflowX: 'auto' }}><table className="data">
              <thead><tr><th>N°</th><th>{t('x_period')}</th><th className="num">{t('x_amt')}</th><th>{t('x_recv')}</th><th>{t('x_lim')}</th><th>{t('th_state')}</th></tr></thead>
              <tbody>
                <tr><td className="ref">1</td><td>{t('x_p1')}</td><td className="num">1 020 000</td><td>10/04/2026</td><td>08/05/2026</td><td><Ok k="x_paid" /></td></tr>
                <tr><td className="ref">2</td><td>{t('x_p2')}</td><td className="num">1 450 000</td><td>08/07/2026</td><td>05/08/2026</td><td><Ok k="x_paid2" /></td></tr>
                <tr className="due"><td className="ref">3</td><td>{t('x_p3')}</td><td className="num">1 310 000</td><td>04/11/2026</td><td><b>02/12/2026</b></td><td><span className="st soon">{t('x_in5')}</span></td></tr>
              </tbody></table></div>
            <div className="imp-actions"><span className="muted">{t('x_d3')}</span><span style={{ flex: 1 }} /><button className="btn sm primary" type="button" onClick={() => setToast(t('t_mand'))}>{t('x_prep')}</button></div>
          </div>
          <div className="panel">
            <div className="panel-h"><h3>{t('x_os')}</h3><span className="muted">3</span></div>
            <div style={{ overflowX: 'auto' }}><table className="data">
              <thead><tr><th>N°</th><th>{t('th_obj')}</th><th>{t('x_date')}</th><th>{t('x_eff')}</th></tr></thead>
              <tbody>
                <tr><td className="ref">OS 1</td><td>{t('x_os1')}</td><td>15/01/2026</td><td>{t('x_os1e')}</td></tr>
                <tr><td className="ref">OS 2</td><td>{t('x_os2')}</td><td>03/03/2026</td><td>{t('x_os2e')}</td></tr>
                <tr><td className="ref">OS 3</td><td>{t('x_os3')}</td><td>24/03/2026</td><td><b>{t('d21')}</b> · <span>{t('x_os3e')}</span></td></tr>
              </tbody></table></div>
          </div>
          <div className="panel">
            <div className="panel-h"><Icon name="shield" /><h3>{t('x_gar')}</h3></div>
            <div className="gar">
              <div><small className="muted">{t('x_caution')}</small><b>204 000 DT</b><span className="muted">{t('x_caution_r')}</span></div>
              <div><small className="muted">{t('x_ret')}</small><b>378 000 DT</b><span className="muted">{t('x_ret_r')}</span></div>
              <div style={{ borderTop: '1px solid var(--hair)' }}><small className="muted">{t('x_rp')}</small><b style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="sw prov" />05/04/2027</b><span className="muted">{t('x_prov')}</span></div>
              <div style={{ borderTop: '1px solid var(--hair)' }}><small className="muted">{t('x_rd')}</small><b style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="sw prov" />05/04/2028</b><span className="muted">{t('x_rd_r')}</span></div>
            </div>
          </div>
        </div>
        <div className="xcol">
          <div className="panel">
            <div className="panel-h"><h3>{t('xa_title')}</h3>{a && <span className={`tag ${a.risk === 'critique' || a.risk === 'élevé' ? 'int' : 'legal'}`}>{t(`risk_${a.risk}`)}</span>}</div>
            <div className="pen">
              <label className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span>{t('xa_phys')}</span>
                <input type="number" min="0" max="100" step="1" value={phys} onChange={e => setPhys(e.target.value === '' ? '' : +e.target.value)}
                  style={{ width: 72, font: 'inherit', padding: '4px 6px', border: '1px solid var(--line)', borderRadius: 6, background: 'var(--surface)', color: 'var(--ink)' }} /></label>
              {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
              {a && <>
                <div className="calc">
                  {row('xa_time', `${pc(a.time_pct)} %`)}{row('xa_physl', `${pc(a.physical_pct)} %`)}
                  {a.financial_pct != null && row('xa_fin', `${pc(a.financial_pct)} %`)}{row('xa_gap', `${pc(a.gap_pts)} ${t('xa_pts')}`)}
                  <span className="line" />{row('xa_cend', `${dmy(a.contractual_end)}${a.suspended_days ? ` (+${a.suspended_days} j)` : ''}`)}{row('xa_end', dmy(a.projected_end))}{row('xa_late', late(a.delay_days))}
                </div>
                <div className="sim">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><b>{t('os_title')}</b><span className="tag">{t('sim_tag')}</span></div>
                  {simOs.map((s, i) => <div key={i} className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span>{t('os_line', { a: dmy(s.from), b: dmy(s.to) })}</span>
                    <button type="button" className="btn sm ghost" onClick={() => setSimOs(l => l.filter((_, j) => j !== i))}>{t('os_rm')}</button></div>)}
                  <form style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}
                    onSubmit={e => { e.preventDefault(); if (osForm.from && osForm.to > osForm.from) { setSimOs(l => [...l, osForm]); setOsForm({ from: '', to: '' }); } }}>
                    <label className="field"><span>{t('os_from')}</span><input className="input" type="date" required value={osForm.from} onChange={e => setOsForm({ ...osForm, from: e.target.value })} /></label>
                    <label className="field"><span>{t('os_to')}</span><input className="input" type="date" required min={osForm.from} value={osForm.to} onChange={e => setOsForm({ ...osForm, to: e.target.value })} /></label>
                    <button type="submit" className="btn sm">{t('os_add')}</button>
                  </form>
                </div>
                <div><b>{t('xa_actions')}</b><ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>{a.actions.map(x => <li key={x}>{x}</li>)}</ul></div>
                <details><summary className="muted">{t('xa_steps')}</summary><ol style={{ margin: '6px 0 0', paddingInlineStart: 18, fontSize: 13 }}>{a.steps.map(x => <li key={x}>{x}</li>)}</ol></details>
              </>}
            </div>
          </div>
          <div className="panel">
            <div className="panel-h"><Icon name="scale" /><h3>{t('x_pen')}</h3><span className="tag int">{t('x_ind')}</span></div>
            <div className="pen">
              <div className={`clause${clauseOk ? ' ok' : ''}`}>
                <div className="muted" style={{ marginBottom: 6, fontWeight: 600, color: clauseOk ? 'var(--ok-t)' : undefined }}>{t(clauseOk ? 'x_cl_ok' : 'x_cl_st')}</div>
                <q>En cas de retard dans l'exécution des travaux, il sera appliqué une pénalité de 1/1000 du montant du marché par jour calendaire de retard, plafonnée à 5 % de ce montant.</q>
                <div className="src"><Icon name="file" />CCAP · art. 34 · p. 18</div>
              </div>
              {!clauseOk && <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn sm primary" type="button" onClick={() => setClauseOk(true)}><Icon name="check" /><span>{t('x_confirm')}</span></button>
                <button className="btn sm" type="button" onClick={() => setToast(t('t_fix'))}><Icon name="edit" /><span>{t('x_fix')}</span></button></div>}
              {a && <div className={`calc${clauseOk ? '' : ' prov'}`}>
                {row('x_c1', late(a.delay_days))}{row('x_c2', dt(MARCHE.amount_ttc * MARCHE.penalty_per_day))}{row('x_c3', dt(MARCHE.amount_ttc * MARCHE.penalty_cap))}
                <span className="line" /><span>{t('x_c4')}{a.penalty_capped ? ` · ${t('xa_capped')}` : ''}</span><span className="tot">{dt(a.penalty_indicative)}</span>
              </div>}
              <div className="disc"><Icon name="info" /><span>{t('x_disc')}</span></div>
            </div>
          </div>
        </div>
      </div>
      <div className={`toast${toast ? ' on' : ''}`} role="status">{toast}</div>
    </div>);
}
