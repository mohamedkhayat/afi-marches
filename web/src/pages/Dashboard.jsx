// Tableau de bord (v3; SPEC module 27, stories 159–166). Two views of the same data (GET /api/dashboard, the same KPIs):
// the chargé's workload and one task list with filters; the DG's priorities (GET /api/dg/critical, one row per dossier),
// planned against launched procedures, the meeting simulation and the Word summary. The old #dg page lands here.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon, api, ddmm, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';
import SweepInbox from '../components/SweepInbox.jsx';

const STATE = { late: 'late', soon: 'soon', ok: 'ok', done: 'ok' };
const KINDS = ['j120_expiree', 'j120_45', 'evaluation_retard', 'pv_attendu'];

function Kpis({ board }) {
  const { t } = useApp();
  const k = board.kpis;
  const tiles = [['db_late', k.en_retard, 'late'], ['db_7', k.sous_7j, 'soon'], ['db_30', k.sous_30j, ''],
    ['db_exp', k.offres_expirant, 'late'], ['db_plan', k.execution_plan.taux == null ? '—' : `${k.execution_plan.taux} %`, '']];
  return (
    <div className="kpis" role="list">
      {tiles.map(([key, n, tone]) => <div key={key} role="listitem"><small>{t(key)}</small><span className={`n ${tone}`}>{n}</span></div>)}
    </div>);
}

/** The chargé's one task list: deadlines of the next 30 days, critical dossiers, drafts to validate, dossiers outside the plan. */
function Tasks({ board }) {
  const { t, lang, relD } = useApp();
  const [only, setOnly] = useState('all');
  const label = x => (lang === 'ar' ? x.label_ar : x.label_fr);
  const items = useMemo(() => [
    ...board.a_traiter.critiques.map(x => ({ key: `c${x.id}`, kind: 'crit', ref: x.ref, href: `#dossier/${x.id}`, text: x.reasons[0]?.detail,
      days: x.reasons[0]?.days ?? 0, state: 'late', side: t('db_score', { n: x.score }) })),
    ...board.echeancier.flatMap(w => w.items).map(x => ({ key: `e${x.dossier_id}-${x.rule_id}`, kind: 'ech', ref: x.ref, href: `#dossier/${x.dossier_id}`,
      text: label(x), days: x.days, due: x.due, state: STATE[x.state] || '', cat: x.category })),
    ...board.a_traiter.brouillons.map(d => ({ key: `d${d.id}`, kind: 'draft', ref: d.ref, href: `#dossier/${d.dossier_id}/documents`, text: d.label,
      state: 'soon', side: t('db_draft_open') })),
    ...board.non_programmes.map(x => ({ key: `n${x.ref}`, kind: 'np', ref: x.ref, href: `#planification/preparer/${encodeURIComponent(x.ref)}`, text: x.objet,
      state: 'soon', side: t('db_np_act') })),
  ].sort((a, b) => (a.days ?? 999) - (b.days ?? 999)), [board, lang]);  // eslint-disable-line react-hooks/exhaustive-deps
  const filters = [['all', 'tk_all', () => true], ['late', 'tk_late', x => x.state === 'late'], ['week', 'tk_week', x => x.kind === 'ech' && x.days >= 0 && x.days <= 7],
    ['draft', 'tk_drafts', x => x.kind === 'draft'], ['np', 'tk_np', x => x.kind === 'np']];
  const match = filters.find(([k]) => k === only)[2];
  const shown = items.filter(match);
  return (
    <section className="panel" aria-labelledby="db-tasks">
      <div className="panel-h"><h2 id="db-tasks">{t('tk_title')}</h2><span className="muted">{t('db_ech_sub')}</span></div>
      <div className="chips" role="group" aria-label={t('tk_filter')}>
        {filters.map(([k, lab, fn]) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)}>
          {t(lab)}<b className="ct">{items.filter(fn).length}</b></button>)}
      </div>
      {!shown.length ? <p className="muted pad">{t(only === 'all' ? 'db_todo_none' : 'tk_none')}</p> : (
        <ul className="rows">{shown.map(x => (
          <li key={x.key}><a href={x.href}>
            <span className={`sw ${x.state}`} /><span className="ref">{x.ref}</span>
            <span className="obj" dir="auto">{x.text}</span>
            <span className="d">{x.days != null && <span className={`st ${x.state}`}>{relD(x.days)}</span>}
              {x.due && <small className="muted" style={{ display: 'block' }}>{ddmm(x.due)}</small>}</span>
            <span className="act">{x.cat ? <span className={`tag ${x.cat === 'interne' ? 'int' : 'legal'}`}>{t(`cat_${x.cat}`)}</span> : x.side}</span></a></li>))}</ul>)}
    </section>);
}

function Alarms({ board }) {
  const { t } = useApp();
  const [test, setTest] = useState(null);
  const testChannels = () => api('/api/canaux/test', { user: 'S. Ben Ali' })
    .then(r => setTest(t('db_test_ok', { n: r.delivered.length, s: r.delivered.map(d => `${d.canal} : ${t(`al_${d.status}`)}`).join(', ') })))
    .catch(e => setTest(e.message));
  return (
    <section className="panel" aria-labelledby="db-al">
      <div className="panel-h"><h2 id="db-al">{t('db_alarms')}</h2>
        <button type="button" className="btn sm" style={{ marginInlineStart: 'auto' }} onClick={testChannels}><Icon name="info" />{t('db_test')}</button></div>
      <p className="muted pad-t">{['sent', 'queued', 'failed', 'preview'].map(s => `${t(`al_${s}`)} ${board.alarmes.counts[s]}`).join(' · ')}</p>
      {test && <p className="pad-t" role="status">{test}</p>}
      {!board.alarmes.items.length ? <p className="muted pad">{t('db_alarms_none')}</p>
        : <ul className="dls">{board.alarmes.items.map(a => (
          <li key={a.id}><span className={`sw ${a.status === 'failed' ? 'late' : a.status === 'sent' ? 'ok' : 'soon'}`} />
            <span><b>{a.canal === 'sms' ? 'SMS' : t('db_email')} · {a.level}</b><small dir="auto">{a.subject}</small></span>
            <span className="st">{t(`al_${a.status}`)} · {t(`own_${a.role}`)}</span></li>))}</ul>}
      <p className="muted pad note">{t('db_alarms_note')}</p>
    </section>);
}

/** Planned openings against launched procedures, per month (the plan's execution). One axis, two series, a legend. */
function PlanChart({ months, lignes }) {
  const { t, pf } = useApp();
  const idOf = ref => pf?.items.find(i => i.ref === ref)?.id;
  const [tip, setTip] = useState(null);
  if (!months.length) return <section className="panel"><div className="panel-h"><h2>{t('db_plan_title')}</h2></div><p className="muted pad">{t('db_plan_none')}</p></section>;
  const max = Math.max(1, ...months.map(m => Math.max(m.prevues, m.lancees)));
  const H = 140, bw = 12, gap = 2, slot = Math.max(44, bw * 2 + gap + 18), W = slot * months.length;
  const y = v => H - (v / max) * (H - 8);
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  const bar = (x, v, cls) => v > 0 && <path className={cls} d={`M${x},${H} V${y(v) + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${H} Z`} />;
  return (
    <section className="panel" aria-labelledby="db-plan">
      <div className="panel-h"><h2 id="db-plan">{t('db_plan_title')}</h2><a className="muted" href="#planification/plan">{t('db_plan_open')}</a></div>
      <div className="legend-row" aria-hidden="true"><span><i className="k-plan" />{t('ch_planned')}</span><span><i className="k-real" />{t('ch_launched')}</span></div>
      <div className="chart" onMouseLeave={() => setTip(null)}>
        <svg viewBox={`-26 -4 ${W + 30} ${H + 24}`} role="img" aria-label={t('db_plan_chart')} style={{ minWidth: Math.min(W + 30, 640) }}>
          {ticks.map(v => <g key={v}><line className="grid" x1="0" x2={W} y1={y(v)} y2={y(v)} /><text className="ax" x="-6" y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          {months.map((m, i) => {
            const x0 = i * slot + (slot - bw * 2 - gap) / 2;
            return <g key={m.mois} onMouseEnter={() => setTip({ i, m })} onFocus={() => setTip({ i, m })} tabIndex="0">
              <rect className="hit" x={i * slot} y="0" width={slot} height={H} />
              {bar(x0, m.prevues, 'b-plan')}{bar(x0 + bw + gap, m.lancees, 'b-real')}
              <text className="ax" x={i * slot + slot / 2} y={H + 16} textAnchor="middle">{m.mois.slice(5)}/{m.mois.slice(2, 4)}</text>
            </g>;
          })}
        </svg>
        {tip && <div className="tip" style={{ insetInlineStart: `${((tip.i + 0.5) / months.length) * 100}%` }}>
          <b>{tip.m.mois.slice(5)}/{tip.m.mois.slice(0, 4)}</b>{t('db_plan_bar', { p: tip.m.prevues, l: tip.m.lancees })}</div>}
      </div>
      <details className="pad"><summary className="muted">{t('ch_table')}</summary>
        <table className="data"><thead><tr><th>{t('ch_month')}</th><th className="num">{t('ch_planned')}</th><th className="num">{t('ch_launched')}</th></tr></thead>
          <tbody>{months.map(m => <tr key={m.mois}><td>{m.mois.slice(5)}/{m.mois.slice(0, 4)}</td><td className="num">{m.prevues}</td><td className="num">{m.lancees}</td></tr>)}</tbody></table>
      </details>
      {lignes.some(l => l.slippage_days > 0) && <>
        <h3 className="sub-h">{t('ch_slips')}</h3>
        <ul className="rows">{lignes.filter(l => l.slippage_days > 0).slice(0, 5).map(l => (
          <li key={l.numero}><a href={idOf(l.dossier_ref) ? `#dossier/${idOf(l.dossier_ref)}` : '#planification/plan'}>
            <span className={`sw ${l.slippage_days > 30 ? 'late' : 'soon'}`} /><span className="ref">{l.dossier_ref || `L${l.numero}`}</span>
            <span className="obj" dir="auto">{l.objet}</span>
            <span className="d"><span className={`st ${l.slippage_days > 30 ? 'late' : 'soon'}`}>{t('db_slip', { n: l.slippage_days })}</span></span>
            <span className="act">{t(l.launched ? 'db_launched' : 'db_not_launched')}</span></a></li>))}</ul></>}
    </section>);
}

function Simulation() {
  const { t, todayIso: iso } = useApp();
  const [sim, setSim] = useState(null);
  const [error, setError] = useState(null);
  const submit = e => { e.preventDefault(); setError(null); api('/api/simulate', { meeting: new FormData(e.target).get('meeting') }).then(setSim).catch(x => setError(x.message)); };
  const by = d => (d <= iso ? t('dg_today') : t('dg_by', { d: dmy(d) }));
  return (
    <section className="panel" aria-labelledby="db-sim">
      <div className="panel-h"><h2 id="db-sim">{t('sim_title')}</h2><span className="tag">{t('sim_tag')}</span></div>
      <form className="pen sim-f" onSubmit={submit}>
        <label className="field"><span>{t('sim_date')}</span><input className="input" name="meeting" type="date" min={iso} required /></label>
        <button className="btn primary" type="submit">{t('sim_go')}</button>
      </form>
      <div aria-live="polite">
        {error && <div className="pen"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>}
        {sim && (!sim.expiring.length ? <p className="muted pad">{t('sim_none')}</p> : <>
          <p className="pad-t"><b>{t('sim_n', { n: sim.expiring.length })}</b></p>
          <ul className="dls">{sim.expiring.map(x => (
            <li key={x.ref}><span className={`sw ${x.provisional ? 'prov' : 'soon'}`} />
              <span><b>{x.ref}</b><small>{t('sim_j120', { d: dmy(x.j120) })}</small></span>
              <span className="st soon nowrap">{by(x.prorogation_by)}</span></li>))}</ul>
          <p className="muted pad note">{sim.assumptions.join(' · ')}</p></>)}
        {sim && <p className="pad"><a className="btn sm" href={`/api/simulate.docx?meeting=${sim.meeting}`} download><Icon name="down" />{t('sim_docx')}</a></p>}
      </div>
    </section>);
}

/** The DG's priorities: one row per critical dossier, all its reasons on that row, filterable by reason. */
function Priorities() {
  const { t, relD } = useApp();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [only, setOnly] = useState(null);
  const load = useCallback(() => api('/api/dg/critical').then(setRows).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(load), [load]);
  const count = k => (rows ?? []).filter(x => x.reasons.some(r => r.kind === k)).length;
  const shown = (rows ?? []).filter(x => !only || x.reasons.some(r => r.kind === only));
  return (
    <section className="panel" aria-labelledby="db-prio">
      <div className="panel-h"><h2 id="db-prio">{t('dg_title')}</h2>
        <a className="btn sm" href="/api/dg/synthese" download style={{ marginInlineStart: 'auto' }}><Icon name="down" />{t('dg_docx')}</a></div>
      <div className="chips" role="group" aria-label={t('tk_filter')}>
        <button type="button" aria-pressed={!only} onClick={() => setOnly(null)}>{t('dg_all')}<b className="ct">{rows?.length ?? '…'}</b></button>
        {KINDS.map((k, i) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>
          {t(`dg_k${i + 1}`)}<b className="ct">{rows ? count(k) : '…'}</b></button>)}
      </div>
      {error && <div className="pen"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>}
      {rows && (!shown.length ? <p className="muted pad">{t('dg_none_k')}</p> : (
        <ul className="rows prio">{shown.map(x => {
          const first = [...x.reasons].sort((a, b) => a.days - b.days)[0];
          return <li key={x.ref}><a href={`#dossier/${x.id}`}>
            <span className="sw late" /><span className="ref">{x.ref}</span>
            <span className="obj"><span dir="auto">{x.objet}</span>
              <small>{x.reasons.map(r => `${t(`r_${r.kind}`)} (${t(`own_${r.owner}`)})`).join(' · ')}</small></span>
            <span className="d"><span className="st late">{relD(first.days)}</span><small className="muted" style={{ display: 'block' }}>{ddmm(first.echeance)}</small></span>
            <span className="act">{t('db_score', { n: x.score })}</span></a></li>;
        })}</ul>))}
      <p className="muted pad note">{t('dg_note')}</p>
    </section>);
}

export default function Dashboard() {
  const { t, role } = useApp();
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const apiRole = role === 'dg' ? 'dg' : 'charge';
  const load = useCallback(() => api(`/api/dashboard?role=${apiRole}`).then(b => { setBoard(b); setError(null); }).catch(e => setError(e.message)), [apiRole]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(() => load()), [load]);

  if (!board) return <div className="dz">{error ? <div className="disc"><Icon name="info" /><span>{error}</span></div> : <p className="muted">{t('loading')}</p>}</div>;
  const dg = role === 'dg';
  return (
    <div className="dz">
      <div className="pagehead">
        <div><h1>{t('db_title')}</h1>
          <p>{t(dg ? 'db_sub_dg' : 'db_sub_chg')} · {t('live_upd', { h: board.updated_at.slice(11, 16) })} · {board.kpis.par_phase.map(p => `${t(`ph_${p.phase}`)} ${p.n}`).join(' · ')}</p></div>
      </div>
      {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
      <Kpis board={board} />
      {dg ? (
        <div className="twocol">
          <div className="stackcol"><Priorities /></div>
          <div className="stackcol"><PlanChart months={board.plan_execution.mois} lignes={board.plan_execution.lignes} /><Simulation /></div>
        </div>
      ) : (
        <div className="twocol">
          <div className="stackcol"><Tasks board={board} /></div>
          <div className="stackcol"><SweepInbox /><Alarms board={board} /></div>
        </div>)}
    </div>);
}
