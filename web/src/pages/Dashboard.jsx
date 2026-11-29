// Tableau de bord (SPEC module 27, stories 159–166): the home page. Every figure comes from GET /api/dashboard.
import { useCallback, useEffect, useState } from 'react';
import { Crumb, Icon, api, ddmm, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';
import SweepInbox from '../components/SweepInbox.jsx';

const STATE = { late: 'late', soon: 'soon', ok: 'ok', done: 'ok' };

export default function Dashboard() {
  const { t, lang, role, relD } = useApp();
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [test, setTest] = useState(null);
  const apiRole = role === 'dg' ? 'dg' : 'charge';
  const load = useCallback(() => api(`/api/dashboard?role=${apiRole}`).then(b => { setBoard(b); setError(null); }).catch(e => setError(e.message)), [apiRole]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(() => load()), [load]);  // module 29: refetch on any change

  const testChannels = () => api('/api/canaux/test', { user: 'S. Ben Ali' })
    .then(r => setTest(t('db_test_ok', { n: r.delivered.length, s: r.delivered.map(d => `${d.canal} : ${t(`al_${d.status}`)}`).join(', ') })))
    .catch(e => setTest(e.message));

  if (!board) return <div className="dz"><Crumb><span>{t('nav_home')}</span></Crumb>{error ? <div className="disc"><Icon name="info" /><span>{error}</span></div> : <p className="muted">{t('loading')}</p>}</div>;
  const { kpis } = board;
  const label = x => (lang === 'ar' ? x.label_ar : x.label_fr);
  const tiles = [['db_late', kpis.en_retard, 'late'], ['db_7', kpis.sous_7j, 'soon'], ['db_30', kpis.sous_30j, ''],
    ['db_exp', kpis.offres_expirant, 'late'],
    ['db_plan', kpis.execution_plan.taux == null ? '—' : `${kpis.execution_plan.taux} %`, '']];
  const critical = board.a_traiter.critiques;
  const drafts = board.a_traiter.brouillons;
  const months = board.plan_execution.mois;
  const maxMonth = Math.max(1, ...months.map(m => m.prevues));

  return (
    <div className="dz">
      <Crumb><span>{t('nav_home')}</span></Crumb>
      <div className="cart">
        <div><h1>{t('db_title')}</h1>
          <div className="sub">{t(role === 'dg' ? 'db_sub_dg' : 'db_sub_chg')} · {t('live_upd', { h: board.updated_at.slice(11, 16) })}</div>
          <div className="sub">{kpis.par_phase.map(p => `${t(`ph_${p.phase}`)} ${p.n}`).join(' · ')}</div></div>
        {tiles.map(([k, n, tone]) => (
          <div key={k}><div className="k"><small>{t(k)}</small><span className={`n ${tone}`}>{n}</span></div></div>))}
      </div>
      {error && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" /><span>{error}</span></div>}
      <div className="twocol">
        <div className="stackcol">
          {role === 'dg' && <TraiterPanel t={t} critical={critical} drafts={drafts} relD={relD} dg />}
          <section className="panel" aria-labelledby="db-ech">
            <div className="panel-h"><h2 id="db-ech">{t('db_ech')}</h2><span className="muted">{t('db_ech_sub')}</span></div>
            {!board.echeancier.length ? <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>{t('db_ech_none')}</p>
              : board.echeancier.map(w => (
                <div key={w.semaine}>
                  <div className="grp-h"><h3 style={{ fontSize: 13 }}>{t('db_week', { d: dmy(w.semaine) })}</h3><span className="ct">{w.items.length}</span></div>
                  <ul className="rows">{w.items.map(x => (
                    <li key={`${x.dossier_id}-${x.rule_id}`}><a href={`#dossier/${x.dossier_id}`}>
                      <span className={`sw ${STATE[x.state] || ''}`} /><span className="ref">{x.ref}</span>
                      <span className="obj" dir="auto">{label(x)}</span>
                      <span className="d"><span className={`st ${STATE[x.state] || ''}`}>{relD(x.days)}</span><small className="muted" style={{ display: 'block' }}>{ddmm(x.due)}</small></span>
                      <span className="act"><span className={`tag ${x.category === 'interne' ? 'int' : 'legal'}`}>{t(`cat_${x.category}`)}</span></span></a></li>))}</ul>
                </div>))}
          </section>
          <section className="panel" aria-labelledby="db-plan">
            <div className="panel-h"><h2 id="db-plan">{t('db_plan_title')}</h2>
              <a className="muted" href="#plan-previsionnel">{t('db_plan_open')}</a></div>
            {!months.length ? <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>{t('db_plan_none')}</p> : <>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', padding: '14px 16px 4px', minHeight: 96 }} role="img"
                aria-label={t('db_plan_chart')}>
                {months.map(m => (
                  <div key={m.mois} style={{ flex: 1, textAlign: 'center', fontSize: 11 }} title={t('db_plan_bar', { p: m.prevues, l: m.lancees })}>
                    <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', justifyContent: 'center', height: 64 }}>
                      <span style={{ width: 10, height: `${(m.prevues / maxMonth) * 64}px`, background: 'var(--line)' }} />
                      <span style={{ width: 10, height: `${(m.lancees / maxMonth) * 64}px`, background: 'var(--navy)' }} />
                    </div>{m.mois.slice(5)}/{m.mois.slice(2, 4)}</div>))}
              </div>
              <p className="muted" style={{ fontSize: 12, padding: '0 16px 6px', margin: 0 }}>{t('db_plan_legend')}</p>
              <ul className="rows">{board.plan_execution.lignes.filter(l => l.slippage_days).slice(0, 5).map(l => (
                <li key={l.numero}><a href={l.dossier_ref ? '#plan' : '#plan-previsionnel'}>
                  <span className={`sw ${l.slippage_days > 30 ? 'late' : 'soon'}`} /><span className="ref">{l.dossier_ref || `L${l.numero}`}</span>
                  <span className="obj" dir="auto">{l.objet}</span>
                  <span className="d"><span className={`st ${l.slippage_days > 30 ? 'late' : 'soon'}`}>{t('db_slip', { n: l.slippage_days })}</span></span>
                  <span className="act">{t(l.launched ? 'db_launched' : 'db_not_launched')}</span></a></li>))}</ul>
            </>}
          </section>
        </div>
        <div className="stackcol">
          {role !== 'dg' && <TraiterPanel t={t} critical={critical} drafts={drafts} relD={relD} />}
          <SweepInbox />
          <section className="panel" aria-labelledby="db-al">
            <div className="panel-h"><h2 id="db-al">{t('db_alarms')}</h2>
              <button type="button" className="btn sm" style={{ marginInlineStart: 'auto' }} onClick={testChannels}><Icon name="info" />{t('db_test')}</button></div>
            <p className="muted" style={{ fontSize: 12.5, padding: '10px 16px 0', margin: 0 }}>
              {['sent', 'queued', 'failed', 'preview'].map(s => `${t(`al_${s}`)} ${board.alarmes.counts[s]}`).join(' · ')}</p>
            {test && <p style={{ fontSize: 12.5, padding: '6px 16px 0', margin: 0 }} role="status">{test}</p>}
            {!board.alarmes.items.length ? <p className="muted" style={{ padding: '10px 16px 14px', margin: 0 }}>{t('db_alarms_none')}</p>
              : <ul className="dls">{board.alarmes.items.map(a => (
                <li key={a.id}><span className={`sw ${a.status === 'failed' ? 'late' : a.status === 'sent' ? 'ok' : 'soon'}`} />
                  <span><b>{a.canal === 'sms' ? 'SMS' : t('db_email')} · {a.level}</b><small dir="auto">{a.subject}</small></span>
                  <span className="st">{t(`al_${a.status}`)} · {t(`own_${a.role}`)}</span></li>))}</ul>}
            <p className="muted" style={{ fontSize: 12, padding: '0 16px 14px', margin: 0 }}>{t('db_alarms_note')}</p>
          </section>
          {!!board.non_programmes.length && (
            <section className="panel" aria-labelledby="db-np">
              <div className="panel-h"><h2 id="db-np">{t('db_np')}</h2><span className="ct">{board.non_programmes.length}</span></div>
              <ul className="rows">{board.non_programmes.map(x => (
                <li key={x.ref}><a href={`#plan-previsionnel/${encodeURIComponent(x.ref)}`}>
                  <span className="sw soon" /><span className="ref">{x.ref}</span><span className="obj" dir="auto">{x.objet}</span>
                  <span className="act">{t('db_np_act')}</span></a></li>))}</ul>
            </section>)}
        </div>
      </div>
    </div>);
}

function TraiterPanel({ t, critical, drafts, relD, dg }) {
  return (
    <section className="panel" aria-labelledby="db-todo">
      <div className="panel-h"><h2 id="db-todo">{t('db_todo')}</h2>
        {dg && <a className="btn sm" href="/api/dg/synthese" download style={{ marginInlineStart: 'auto' }}><Icon name="down" />{t('dg_docx')}</a>}</div>
      {!critical.length ? <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>{t('db_todo_none')}</p> : (
        <ul className="rows">{critical.map(x => (
          <li key={x.ref}><a href={`#dossier/${x.id}`}>
            <span className="sw late" /><span className="ref">{x.ref}</span><span className="obj" dir="auto">{x.reasons[0]?.detail}</span>
            <span className="d"><span className="st late">{x.reasons[0] ? relD(x.reasons[0].days) : ''}</span></span>
            <span className="act">{t('db_score', { n: x.score })}</span></a></li>))}</ul>)}
      {!!drafts.length && <>
        <div className="grp-h"><h3 style={{ fontSize: 13 }}>{t('db_drafts')}</h3><span className="ct">{drafts.length}</span></div>
        <ul className="rows">{drafts.map(d => (
          <li key={d.id}><a href={`#dossier/${d.dossier_id}`}>
            <span className="sw soon" /><span className="ref">{d.ref}</span><span className="obj">{d.label}</span>
            <span className="act">{t('db_draft_open')}</span></a></li>))}</ul></>}
    </section>);
}
