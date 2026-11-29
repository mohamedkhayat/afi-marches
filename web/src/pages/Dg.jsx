import { useEffect, useState } from 'react';
import { Crumb, Icon, api, ddmm, dmy, useApp } from '../lib.jsx';

const KINDS = ['j120_expiree', 'j120_45', 'evaluation_retard', 'pv_attendu'];

function Simulation() {
  const { t, todayIso: iso } = useApp();
  const [sim, setSim] = useState(null);
  const [error, setError] = useState(null);
  const submit = e => { e.preventDefault(); setError(null); api('/api/simulate', { meeting: new FormData(e.target).get('meeting') }).then(setSim).catch(x => setError(x.message)); };
  const by = d => (d <= iso ? t('dg_today') : t('dg_by', { d: dmy(d) }));
  return (
    <div className="panel">
      <div className="panel-h"><h2>{t('sim_title')}</h2></div>
      <form className="pen" onSubmit={submit} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="field" style={{ flex: 1 }}><span>{t('sim_date')}</span><input className="input" name="meeting" type="date" min={iso} required /></label>
        <button className="btn primary" type="submit">{t('sim_go')}</button>
      </form>
      <div aria-live="polite">
        {error && <div className="pen"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>}
        {sim && (!sim.expiring.length ? <p className="muted" style={{ padding: '0 16px 14px', margin: 0 }}>{t('sim_none')}</p> : <>
          <p style={{ padding: '0 16px', margin: '0 0 6px' }}><b>{t('sim_n', { n: sim.expiring.length })}</b></p>
          <ul className="dls" style={{ paddingTop: 4 }}>{sim.expiring.map(x => (
            <li key={x.ref}><span className={`sw ${x.provisional ? 'prov' : 'soon'}`} />
              <span><b>{x.ref}</b><small>{t('sim_j120', { d: dmy(x.j120) })}</small></span>
              <span className="st soon" style={{ whiteSpace: 'nowrap' }}>{by(x.prorogation_by)}</span></li>))}</ul>
          <p className="muted" style={{ fontSize: 12.5, padding: '0 16px 14px', margin: 0 }}>{sim.assumptions.join(' · ')}</p>
        </>)}
        {sim && <p style={{ padding: '0 16px 8px', margin: 0 }}><a className="btn sm" href={`/api/simulate.docx?meeting=${sim.meeting}`} download><Icon name="down" />{t('sim_docx')}</a></p>}
        <p className="muted" style={{ fontSize: 12, padding: '0 16px 14px', margin: 0 }}>{t('sim_tag')}</p>
      </div>
    </div>);
}

export default function Dg() {
  const { t, relD, today } = useApp();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [only, setOnly] = useState(null);
  useEffect(() => { api('/api/dg/critical').then(setRows).catch(e => setError(e.message)); }, []);
  const groups = KINDS.map(k => ({ k, items: (rows ?? []).flatMap(x => x.reasons.filter(r => r.kind === k).map(r => ({ ...x, r }))) }));
  return (
    <div className="dz">
      <Crumb><span>{t('nav_dg')}</span></Crumb>
      <div className="cart">
        <div><h1>{t('dg_title')}</h1><div className="sub">{rows ? t('dg_sub2', { n: rows.length, d: today.toLocaleDateString('fr-FR') }) : t('loading')}</div>
          <a className="btn sm" href="/api/dg/synthese" download style={{ marginTop: 10 }}><Icon name="down" />{t('dg_docx')}</a></div>
        {groups.map(({ k, items }, i) => (
          <div key={k} className={only === k ? 'on' : ''}>
            <button type="button" className="k" aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>
              <small>{t(`dg_k${i + 1}`)}</small><span className="n late">{rows ? items.length : '…'}</span></button></div>))}
      </div>
      {error && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" /><span>{error}</span></div>}
      <div className="twocol">
        <div className="stackcol">
          {only && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOnly(null)}><Icon name="x" />{t('dg_all')}</button>}
          {rows && groups.filter(g => !only || g.k === only).map(({ k, items }) => (
            <section key={k} className="panel" aria-labelledby={`g-${k}`}>
              <div className="grp-h"><span className="sw late" /><h2 id={`g-${k}`}>{t(`r_${k}`)}</h2><span className="ct">{items.length}</span></div>
              {!items.length ? <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>{t('dg_none_k')}</p> : (
                <ul className="rows">{items.map(x => (
                  <li key={x.ref}><a href={`#dossier/${x.id}`}>
                    <span className="sw late" /><span className="ref">{x.ref}</span><span className="obj" dir="auto">{x.objet}</span>
                    <span className="d"><span className="st late">{relD(x.r.days)}</span><small className="muted" style={{ display: 'block' }}>{ddmm(x.r.echeance)}</small></span>
                    <span className="act">{t(`a_${k}`)} · {t(`own_${x.r.owner}`)}</span></a></li>))}</ul>)}
            </section>))}
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>{t('dg_note')}</p>
        </div>
        <Simulation />
      </div>
    </div>);
}
