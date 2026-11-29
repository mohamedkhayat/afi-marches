// Plan prévisionnel annuel (SPEC module 28, stories 167–178): versions, draft révision with its diff, validation,
// publication date, two-sheet export, the import of the adopted plan, and the art. 8 / 11 / 12 checks.
// v3: the « Plan annuel » tab of Planification; a new project is prepared in « Préparer un marché ».
import { useCallback, useEffect, useState } from 'react';
import { Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

export const MILESTONES = ['cdc_pret', 'avis_commission_cdc', 'publication', 'ouverture', 'evaluation', 'avis_commission_eval', 'attribution', 'signature', 'commencement'];
const kdt = n => (n == null ? '—' : `${String(n).replace('.', ',')} mDT`);

export default function PlanAnnuel() {
  const { t, todayIso, role } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [year, setYear] = useState(null);  // null: the app's year
  const [view, setView] = useState('tl');  // the lines as a timeline (default) or a table
  const load = useCallback(() => api(`/api/plan${year ? `?year=${year}` : ''}`).then(d => { setData(d); setError(null); }).catch(e => setError(e.message)), [year]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(ev => { if (ev.type === 'plan' || ev.type === 'dossier') load(); }), [load]);
  const act = p => p.then(load).catch(e => setError(e.message));

  if (!data) return <p className="muted">{error || t('loading')}</p>;
  const { current, draft, diff } = data;
  const lines = (draft || current)?.lignes ?? [];
  const slip = Object.fromEntries(data.execution.map(r => [r.numero, r]));
  return (
    <>
      <section className="panel plan-head" aria-labelledby="pl-head">
        <div className="ph-main">
          <div className="ph-title"><h2 id="pl-head">{t('pl_title', { y: data.year })}</h2>
            <div className="seg" role="group" aria-label={t('pl_year')}>
              {[Number(todayIso.slice(0, 4)), Number(todayIso.slice(0, 4)) + 1].map(y => (
                <button key={y} type="button" aria-pressed={data.year === y} onClick={() => setYear(y)}>{y}</button>))}
            </div></div>
          <p className="muted">{current ? t('pl_current', { r: current.revision, v: dmy(current.validated_on), p: current.published_on ? dmy(current.published_on) : t('pl_unpub') }) : t('pl_none')}</p>
        </div>
        <div className="ph-acts" role="group" aria-label={t('pl_actions')}>
          {current && <a className="btn sm" href={`/api/plan/versions/${current.id}/export`} download><Icon name="down" />{t('pl_export')}</a>}
          {!draft && <button type="button" className="btn sm" onClick={() => act(api('/api/plan/revisions', { year: data.year, reason: t('pl_reason_default') }))}><Icon name="edit" />{t('pl_open')}</button>}
          <ImportPlan t={t} year={data.year} act={act} />
        </div>
        {data.echeances.length > 0 && <ul className="ph-dates">{data.echeances.map(e => (
          <li key={e.rule_id}><small>{e.label_fr}</small>
            <b className={`st ${e.state === 'late' ? 'late' : e.state === 'done' ? 'ok' : 'soon'}`}>{dmy(e.due)}</b>
            <small className="muted">{e.source}</small></li>))}</ul>}
      </section>
      {error && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" /><span>{error}</span></div>}
      {!!data.warnings.length && <details className="disc warns" style={{ marginTop: 14 }}>
        <summary><Icon name="info" /><b>{t('pl_warns', { n: data.warnings.length })}</b></summary>
        <ul>{data.warnings.map(w => <li key={`${w.ref}${w.detail}`}><b>{w.ref}</b> : {w.detail}</li>)}</ul></details>}
      <div className="stackcol plan-col">
          {draft && <DraftPanel t={t} data={data} draft={draft} diff={diff} act={act} role={role} />}
          <section className="panel" aria-labelledby="pl-lines">
            <div className="panel-h"><h2 id="pl-lines">{t(draft ? 'pl_lines_draft' : 'pl_lines', { r: (draft || current)?.revision ?? 0 })} <span className="muted">· {lines.length}</span></h2>
              <div className="seg" role="group" aria-label={t('pl_view')} style={{ marginInlineStart: 'auto' }}>
                {[['tl', 'pl_v_tl'], ['tab', 'pl_v_tab']].map(([k, label]) => (
                  <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{t(label)}</button>))}
              </div></div>
            {view === 'tl' ? <Timeline t={t} rows={data.execution} todayIso={todayIso} /> : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data"><thead><tr><th>N°</th><th>{t('pl_objet')}</th><th>{t('pl_type')}</th><th>{t('pl_cost')}</th>
                <th>{t('pl_fin')}</th><th>{t('pl_pub')}</th><th>{t('pl_open_d')}</th><th>{t('pl_dossier')}</th><th>{t('pl_slip')}</th></tr></thead>
                <tbody>{lines.map(l => (
                  <tr key={l.numero} style={l.status === 'annulée' ? { textDecoration: 'line-through' } : undefined}>
                    <td>{l.numero}</td><td dir="auto">{l.objet}</td><td>{l.type}</td><td>{kdt(l.cout_estime_kdt)}</td><td>{l.financement}</td>
                    <td>{dmy(l.jalons?.publication)}</td><td>{dmy(l.jalons?.ouverture)}</td><td>{l.dossier_ref || '—'}{/à confirmer/.test(l.sources?.dossier_ref || '') && <>
                      <small className="muted" style={{ display: 'block' }}>{l.sources.dossier_ref}</small>
                      <button type="button" className="btn sm" onClick={() => api(`/api/plan/lignes/${l.id}/dossier`, {}).then(load)}>{t('pl_link_ok')}</button></>}</td>
                    <td>{slip[l.numero]?.slippage_days > 0 ? <span className={`st ${slip[l.numero].slippage_days > 30 ? 'late' : 'soon'}`}>
                      {t('db_slip', { n: slip[l.numero].slippage_days })}</span> : '—'}</td></tr>))}</tbody></table>
            </div>)}
          </section>
          <section className="panel" aria-labelledby="pl-revs">
            <div className="panel-h"><h2 id="pl-revs">{t('pl_revs')}</h2></div>
            <ul className="dls">{data.versions.map(v => (
              <li key={v.id}><span className={`sw ${v.status === 'validé' ? 'ok' : 'soon'}`} />
                <span><b>{t('pl_rev', { r: v.revision })}</b><small>{v.reason || ''}</small></span>
                <span className="st">{v.status === 'validé' ? t('pl_validated', { d: dmy(v.validated_on) }) : t('pl_draft')}
                  {v.published_on ? ` · ${t('pl_published', { d: dmy(v.published_on) })}` : ''} · {t('pl_nlines', { n: v.lignes })}
                  {(() => { const r = (data.revisions || []).find(x => x.revision === v.revision);
                    return r && v.revision > 0 ? ` · ${t('pl_rev_counts', { a: r.added, c: r.changed, d: r.removed })}` : ''; })()}</span>
                {v.status === 'validé' && !v.published_on && <PublishForm t={t} version={v} act={act} min={v.validated_on} max={todayIso} />}
              </li>))}</ul>
          </section>
      </div>
    </>);
}

/** Story 167: the plan adopted by the AFI (its own Excel file), imported as révision 0 of the year. */
function ImportPlan({ t, year, act }) {
  const pick = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const body = new FormData(); body.append('file', f); body.append('year', String(year));
    act(api('/api/plan/import', body));
  };
  return <label className="btn sm"><Icon name="upload" />{t('pl_import', { y: year })}<input type="file" accept=".xlsx" hidden onChange={pick} /></label>;
}

/** Story 178: each line's planned jalons against the dossier's real dates, on one month axis. A planned jalon (hollow
 * square) is linked to its real date (filled dot) when it exists, so the slip of every milestone reads as a segment;
 * the red line is today. Filters by type, financing and state; the figures are also given as a table. */
function Timeline({ t, rows, todayIso }) {
  const [type, setType] = useState('');
  const [fin, setFin] = useState('');
  const [state, setState] = useState('');
  const [tip, setTip] = useState(null);
  const types = [...new Set(rows.map(r => r.type).filter(Boolean))], fins = [...new Set(rows.map(r => r.financement).filter(Boolean))];
  const stateOf = r => (r.slippage_days > 30 ? 'late' : r.slippage_days > 0 ? 'soon' : r.launched ? 'ok' : 'wait');
  const shown = rows.filter(r => (!type || r.type === type) && (!fin || r.financement === fin) && (!state || stateOf(r) === state));
  const all = rows.flatMap(r => [...Object.values(r.jalons || {}), ...Object.values(r.reels || {})]).filter(Boolean).sort();
  if (!all.length) return null;
  const day = d => new Date(`${d}T00:00:00`).getTime();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const first = new Date(`${all[0]}T00:00:00`), lastIso = all[all.length - 1] > todayIso ? all[all.length - 1] : todayIso;
  const start = new Date(first.getFullYear(), first.getMonth(), 1).getTime();
  const lastD = new Date(`${lastIso}T00:00:00`), end = new Date(lastD.getFullYear(), lastD.getMonth() + 1, 1).getTime();
  const LW = 230, RW = 64, W = 1100, PW = W - LW - RW, RH = 40, TOP = 28;
  const x = d => LW + ((day(d) - start) / (end - start)) * PW;
  const months = [];
  for (let m = new Date(start); m.getTime() < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
  const fmtM = m => m.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') + (m.getMonth() === 0 || months[0] === m ? ` ${String(m.getFullYear()).slice(2)}` : '');
  const H = TOP + shown.length * RH + 8;
  const gap = (p, r) => Math.round((day(r) - day(p)) / 864e5);
  const slipCls = n => (n > 30 ? 'late' : n > 0 ? 'soon' : 'ok');
  const show = (e, row, m) => {
    const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    setTip({ left: e.clientX - box.left, top: e.clientY - box.top, row, m });
  };
  return (
    <>
      <div className="tl-bar">
        <span className="tl-filters">
          <select className="input" aria-label={t('pl_type')} value={type} onChange={e => setType(e.target.value)}>
            <option value="">{t('pl_type')} : {t('pl_tl_all')}</option>{types.map(v => <option key={v}>{v}</option>)}</select>
          <select className="input" aria-label={t('pl_fin')} value={fin} onChange={e => setFin(e.target.value)}>
            <option value="">{t('pl_fin')} : {t('pl_tl_all')}</option>{fins.map(v => <option key={v}>{v}</option>)}</select>
          <select className="input" aria-label={t('pl_tl_state')} value={state} onChange={e => setState(e.target.value)}>
            <option value="">{t('pl_tl_state')} : {t('pl_tl_all')}</option>
            {['late', 'soon', 'ok', 'wait'].map(v => <option key={v} value={v}>{t(`pl_tl_${v}`)}</option>)}</select></span></div>
      <div className="tl-legend" aria-hidden="true">
        <span><i className="k-planned" />{t('tl_planned')}</span><span><i className="k-real" />{t('tl_real')}</span>
        <span><i className="k-slip soon" />{t('tl_slip_s')}</span><span><i className="k-slip late" />{t('tl_slip_l')}</span>
        <span><i className="k-today" />{t('tl_today')}</span></div>
      {!shown.length ? <p className="muted pad">{t('tk_none')}</p> : (
        <div className="tl-chart" onMouseLeave={() => setTip(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('pl_tl')} style={{ minWidth: 760 }}>
            {months.map(m => <g key={m.getTime()}>
              <line className="tl-grid" x1={x(iso(m))} x2={x(iso(m))} y1={TOP - 6} y2={H} />
              <text className="tl-ax" x={x(iso(new Date(m.getFullYear(), m.getMonth(), 16)))} y={14} textAnchor="middle">{fmtM(m)}</text></g>)}
            {shown.map((r, i) => {
              const y = TOP + i * RH + RH / 2, planned = MILESTONES.filter(m => r.jalons?.[m]);
              const ends = planned.map(m => r.jalons[m]).sort();
              return <g key={r.numero} className="tl-row">
                <rect className="tl-band" x="0" y={TOP + i * RH} width={W} height={RH} />
                <text className="tl-ref" x="8" y={y - 3}>{r.dossier_ref || `L${r.numero}`}</text>
                <text className="tl-obj" x="8" y={y + 12}>{(r.objet || '').length > 34 ? `${r.objet.slice(0, 33)}…` : r.objet}</text>
                {ends.length > 1 && <line className="tl-span" x1={x(ends[0])} x2={x(ends[ends.length - 1])} y1={y} y2={y} />}
                {planned.map(m => {
                  const real = r.reels?.[m], n = real ? gap(r.jalons[m], real) : 0;
                  return <g key={m} onMouseMove={e => show(e, r, m)} tabIndex="0" onFocus={e => show(e, r, m)}>
                    {real && <line className={`tl-slip ${slipCls(n)}`} x1={x(r.jalons[m])} x2={x(real)} y1={y} y2={y} />}
                    <rect className="tl-planned" x={x(r.jalons[m]) - 4} y={y - 4} width="8" height="8" />
                    {real && <circle className="tl-real" cx={x(real)} cy={y} r="4.5" />}
                    <rect className="tl-hit" x={Math.min(x(r.jalons[m]), real ? x(real) : x(r.jalons[m])) - 7} y={y - 10}
                      width={Math.abs((real ? x(real) : x(r.jalons[m])) - x(r.jalons[m])) + 14} height="20" />
                  </g>;
                })}
                <text className={`tl-badge ${stateOf(r)}`} x={W - 8} y={y + 4} textAnchor="end">
                  {r.slippage_days > 0 ? t('db_slip', { n: r.slippage_days }) : r.slippage_days < 0 ? t('tl_ahead', { n: -r.slippage_days }) : t(`pl_tl_${stateOf(r)}`)}</text>
              </g>;
            })}
            <line className="tl-today" x1={x(todayIso)} x2={x(todayIso)} y1={TOP - 8} y2={H} />
          </svg>
          {tip && <div className="tip" style={{ left: tip.left + 12, top: tip.top + 12 }}>
            <b>{tip.row.dossier_ref || `L${tip.row.numero}`} · {t(`ms_${tip.m}`)}</b>
            <div className="row"><span>{t('tl_planned')}</span><span>{dmy(tip.row.jalons[tip.m])}</span></div>
            <div className="row"><span>{t('tl_real')}</span><span>{tip.row.reels?.[tip.m] ? dmy(tip.row.reels[tip.m]) : t('tl_none')}</span></div>
            {tip.row.reels?.[tip.m] && <div className="row"><span>{t('tl_gap')}</span>
              <span className={`st ${slipCls(gap(tip.row.jalons[tip.m], tip.row.reels[tip.m]))}`}>{gap(tip.row.jalons[tip.m], tip.row.reels[tip.m])} j</span></div>}
          </div>}
        </div>)}
      <details className="pad"><summary className="muted">{t('ch_table')}</summary>
        <div className="tscroll"><table className="data">
          <thead><tr><th>{t('pl_dossier')}</th>{MILESTONES.map(m => <th key={m}>{t(`ms_${m}`)}</th>)}</tr></thead>
          <tbody>{shown.map(r => <tr key={r.numero}><td className="ref">{r.dossier_ref || `L${r.numero}`}</td>
            {MILESTONES.map(m => <td key={m}>{dmy(r.jalons?.[m])}{r.reels?.[m] && <small className="muted" style={{ display: 'block' }}>{t('tl_real')} {dmy(r.reels[m])}</small>}</td>)}</tr>)}</tbody>
        </table></div>
      </details>
    </>);
}


function DraftPanel({ t, data, draft, diff, act, role }) {
  const fin = data.financement;
  const sources = Array.from(new Set([...Object.keys(fin.avant || {}), ...Object.keys(fin.apres || {})]));
  return (
    <section className="panel" aria-labelledby="pl-draft">
      <div className="panel-h"><h2 id="pl-draft">{t('pl_draft_title', { r: draft.revision })}</h2>
        <button type="button" className="btn sm primary" style={{ marginInlineStart: 'auto' }} disabled={role !== 'dg' && false}
          onClick={() => act(api(`/api/plan/revisions/${draft.id}/validation`, {}))}><Icon name="check" />{t('pl_validate')}</button></div>
      <p className="muted" style={{ fontSize: 12.5, padding: '10px 16px 0', margin: 0 }}>{t('pl_draft_note')}</p>
      <ul className="dls">
        {diff.added.map(l => <li key={`a${l.numero}`}><span className="sw ok" /><span><b>{t('pl_added', { n: l.numero })}</b><small dir="auto">{l.objet}</small></span><span className="st">{l.change_reason}</span></li>)}
        {diff.changed.map(c => <li key={`c${c.numero}${c.field}`}><span className="sw soon" /><span><b>{t('pl_changed', { n: c.numero, f: c.field })}</b>
          <small>{JSON.stringify(c.before)} → {JSON.stringify(c.after)}</small></span><span className="st">{c.reason}</span></li>)}
        {diff.removed.map(l => <li key={`r${l.numero}`}><span className="sw late" /><span><b>{t('pl_removed', { n: l.numero })}</b><small dir="auto">{l.objet}</small></span></li>)}
        {!diff.added.length && !diff.changed.length && !diff.removed.length && <li><span className="muted">{t('pl_nodiff')}</span></li>}
      </ul>
      <div style={{ padding: '0 16px 14px' }}>
        <h3 style={{ fontSize: 12.5, margin: '4px 0' }}>{t('pl_fin_title')}</h3>
        {sources.map(s => <div key={s} style={{ fontSize: 12.5 }}>{s} : {kdt(fin.avant?.[s] ?? 0)} → <b>{kdt(fin.apres?.[s] ?? 0)}</b>
          {(fin.avant?.[s] ?? 0) !== (fin.apres?.[s] ?? 0) && <span className="tag int" style={{ marginInlineStart: 6 }}>{t('pl_fin_flag')}</span>}</div>)}
      </div>
    </section>);
}

function PublishForm({ t, version, act, min, max }) {
  const submit = e => { e.preventDefault(); act(api(`/api/plan/versions/${version.id}/publication`, { day: new FormData(e.target).get('day') })); };
  return (
    <form onSubmit={submit} style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
      <label className="muted" style={{ fontSize: 12 }}>{t('pl_pub_on')} <input className="input" type="date" name="day" min={min} max={max} required /></label>
      <button type="submit" className="btn sm">{t('d_save')}</button></form>);
}
