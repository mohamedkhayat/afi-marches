import { useEffect, useState } from 'react';
import { Crumb, Icon, api, ddmm, dmy, inputStyle, useApp } from '../lib.jsx';

const KINDS = ['j120_expiree', 'j120_45', 'evaluation_retard', 'pv_attendu'];

function Simulation() {
  const { t } = useApp();
  const [sim, setSim] = useState(null);
  const [error, setError] = useState(null);
  const submit = e => { e.preventDefault(); setError(null); api('/api/simulate', { meeting: new FormData(e.target).get('meeting') }).then(setSim).catch(x => setError(x.message)); };
  return (
    <div className="panel" style={{ marginTop: 14 }}>
      <div className="panel-h"><h3>{t('sim_title')}</h3><span className="tag int">{t('sim_tag')}</span></div>
      <form className="pen" onSubmit={submit} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="muted">{t('sim_date')}</span><input name="meeting" type="date" required style={inputStyle} /></label>
        <button className="btn primary" type="submit"><span>{t('sim_go')}</span></button>
      </form>
      <div aria-live="polite" style={{ padding: '0 16px 14px' }}>
        {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
        {sim && (!sim.expiring.length ? <p className="muted">{t('sim_none')}</p> : <>
          <p><b>{t('sim_n', { n: sim.expiring.length })}</b></p>
          <ul className="dls" style={{ padding: 0 }}>{sim.expiring.map(x => (
            <li key={x.ref}><span className={`sw ${x.provisional ? 'prov' : 'late'}`} />
              <span><b>{x.ref}</b><small dir="auto">{x.objet}</small></span>
              <span style={{ textAlign: 'end' }}><span className="st late">{t('sim_by', { d: dmy(x.prorogation_by) })}</span><small className="muted" style={{ display: 'block' }}>{t('sim_j120', { d: dmy(x.j120) })}</small></span></li>))}</ul>
          <ul className="muted" style={{ fontSize: 12.5, margin: '8px 0 0', paddingInlineStart: 18 }}>{sim.assumptions.map(a => <li key={a}>{a}</li>)}</ul>
        </>)}
      </div>
    </div>);
}

export default function Dg() {
  const { t, relD, today, go } = useApp();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api('/api/dg/critical').then(setRows).catch(e => setError(e.message)); }, []);
  const n = k => (rows ?? []).filter(x => x.reasons.some(r => r.kind === k)).length;
  return (
    <div className="dz">
      <Crumb><span>{t('nav_dg')}</span></Crumb>
      <div className="cart">
        <div><h1>{t('dg_title')}</h1><div className="sub">{rows && t('dg_sub', { n: rows.length, d: today.toLocaleDateString('fr-FR') })}</div></div>
        {KINDS.map((k, i) => <div key={k}><small>{t(`dg_k${i + 1}`)}</small><span className={`n ${i === 3 ? 'soon' : 'late'}`}>{rows ? n(k) : '–'}</span></div>)}
      </div>
      {error && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" /><span>{error}</span></div>}
      <div className="tscroll" style={{ marginTop: 14 }}><table className="data dgt">
        <thead><tr><th className="num">{t('th_rank')}</th><th>{t('th_ref')}</th><th>{t('th_obj')}</th><th>{t('th_reasons')}</th><th>{t('th_action')}</th><th className="num">{t('th_score')}</th></tr></thead>
        <tbody>{rows && (!rows.length ? <tr className="empty"><td colSpan="6">{t('dg_empty')}</td></tr> : rows.map((x, i) => (
          <tr key={x.ref} style={{ cursor: 'pointer' }} onClick={() => go(`dossier/${x.id}`)}>
            <td className="num">{i + 1}</td><td style={{ whiteSpace: 'nowrap' }}><b>{x.ref}</b></td><td dir="auto">{x.objet}</td>
            <td>{x.reasons.map(r => <div key={r.kind}><span className="st late">{t(`r_${r.kind}`)}</span> <span className="muted">{ddmm(r.echeance)} · {relD(r.days)}</span></div>)}</td>
            <td>{t(`a_${x.reasons[0].kind}`)}</td><td className="num"><b>{x.score}</b></td></tr>)))}</tbody>
      </table></div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>{t('dg_note')}</p>
      <Simulation />
    </div>);
}
