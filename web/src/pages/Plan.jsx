// Plan prévisionnel annuel (SPEC module 28, stories 167–178): versions, draft révision with its diff, validation,
// publication date, two-sheet export, a new project back-planned by the rules, and the art. 8 / 11 / 12 checks.
import { useCallback, useEffect, useState } from 'react';
import { Crumb, Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const MILESTONES = ['cdc_pret', 'avis_commission_cdc', 'publication', 'ouverture', 'evaluation', 'avis_commission_eval', 'attribution', 'signature', 'commencement'];
const CATEGORIES = ['etudes_tic', 'fournitures_services', 'travaux', 'etudes_autres'];
const kdt = n => (n == null ? '—' : `${String(n).replace('.', ',')} mDT`);

export default function Plan({ prefillRef }) {
  const { t, todayIso, role } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [year, setYear] = useState(null);  // null: the app's year
  const load = useCallback(() => api(`/api/plan${year ? `?year=${year}` : ''}`).then(d => { setData(d); setError(null); }).catch(e => setError(e.message)), [year]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(ev => { if (ev.type === 'plan' || ev.type === 'dossier') load(); }), [load]);
  const act = p => p.then(load).catch(e => setError(e.message));

  if (!data) return <div className="dz"><Crumb><span>{t('nav_planp')}</span></Crumb><p className="muted">{error || t('loading')}</p></div>;
  const { current, draft, diff } = data;
  const lines = (draft || current)?.lignes ?? [];
  const slip = Object.fromEntries(data.execution.map(r => [r.numero, r]));
  return (
    <div className="dz">
      <Crumb><span>{t('nav_planp')}</span></Crumb>
      <div className="cart">
        <div><h1>{t('pl_title', { y: data.year })}</h1>
          <div className="seg" role="group" aria-label={t('pl_year')} style={{ margin: '6px 0' }}>
            {[Number(todayIso.slice(0, 4)), Number(todayIso.slice(0, 4)) + 1].map(y => (
              <button key={y} type="button" aria-pressed={data.year === y} onClick={() => setYear(y)}>{y}</button>))}
          </div>
          <div className="sub">{current ? t('pl_current', { r: current.revision, v: dmy(current.validated_on), p: current.published_on ? dmy(current.published_on) : t('pl_unpub') }) : t('pl_none')}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {current && <a className="btn sm" href={`/api/plan/versions/${current.id}/export`} download><Icon name="down" />{t('pl_export')}</a>}
            {!draft && <button type="button" className="btn sm" onClick={() => act(api('/api/plan/revisions', { year: data.year, reason: t('pl_reason_default') }))}><Icon name="edit" />{t('pl_open')}</button>}
          </div></div>
        {data.echeances.map(e => (
          <div key={e.rule_id}><div className="k"><small>{e.label_fr}</small>
            <span className={`n ${e.state === 'late' ? 'late' : e.state === 'done' ? '' : 'soon'}`} style={{ fontSize: 18 }}>{dmy(e.due)}</span>
            <small className="muted">{e.source}</small></div></div>))}
      </div>
      {error && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" /><span>{error}</span></div>}
      {!!data.warnings.length && <div className="disc" style={{ marginTop: 14 }}><Icon name="info" />
        <span>{data.warnings.map(w => `${w.ref} : ${w.detail}`).join(' · ')}</span></div>}
      <div className="twocol">
        <div className="stackcol">
          {draft && <DraftPanel t={t} data={data} draft={draft} diff={diff} act={act} role={role} />}
          <section className="panel" aria-labelledby="pl-lines">
            <div className="panel-h"><h2 id="pl-lines">{t(draft ? 'pl_lines_draft' : 'pl_lines', { r: (draft || current)?.revision ?? 0 })}</h2>
              <span className="muted">{lines.length}</span></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data"><thead><tr><th>N°</th><th>{t('pl_objet')}</th><th>{t('pl_type')}</th><th>{t('pl_cost')}</th>
                <th>{t('pl_fin')}</th><th>{t('pl_pub')}</th><th>{t('pl_open_d')}</th><th>{t('pl_dossier')}</th><th>{t('pl_slip')}</th></tr></thead>
                <tbody>{lines.map(l => (
                  <tr key={l.numero} style={l.status === 'annulée' ? { textDecoration: 'line-through' } : undefined}>
                    <td>{l.numero}</td><td dir="auto">{l.objet}</td><td>{l.type}</td><td>{kdt(l.cout_estime_kdt)}</td><td>{l.financement}</td>
                    <td>{dmy(l.jalons?.publication)}</td><td>{dmy(l.jalons?.ouverture)}</td><td>{l.dossier_ref || '—'}{/à confirmer/.test(l.sources?.dossier_ref || '') && <>
                      <small className="muted" style={{ display: 'block' }}>{l.sources.dossier_ref}</small>
                      <button type="button" className="btn sm" onClick={() => api(`/api/plan/lignes/${l.id}/dossier`, {}).then(load)}>{t('pl_link_ok')}</button></>}</td>
                    <td>{slip[l.numero]?.slippage_days ? <span className={`st ${slip[l.numero].slippage_days > 30 ? 'late' : 'soon'}`}>
                      {t('db_slip', { n: slip[l.numero].slippage_days })}</span> : '—'}</td></tr>))}</tbody></table>
            </div>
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
          <Timeline t={t} rows={data.execution} todayIso={todayIso} />
        </div>
        <div className="stackcol"><NewProject t={t} act={act} draft={draft} year={data.year} prefillRef={prefillRef} onYear={setYear} /></div>
      </div>
    </div>);
}

/** Story 178: each line's nine planned jalons against the dossier's real dates, filterable by type, financing and state. */
function Timeline({ t, rows, todayIso }) {
  const [type, setType] = useState('');
  const [fin, setFin] = useState('');
  const [state, setState] = useState('');
  const types = [...new Set(rows.map(r => r.type).filter(Boolean))], fins = [...new Set(rows.map(r => r.financement).filter(Boolean))];
  const stateOf = r => r.slippage_days > 30 ? 'late' : r.slippage_days > 0 ? 'soon' : r.launched ? 'ok' : 'wait';
  const shown = rows.filter(r => (!type || r.type === type) && (!fin || r.financement === fin) && (!state || stateOf(r) === state));
  const all = rows.flatMap(r => [...Object.values(r.jalons || {}), ...Object.values(r.reels || {})]).filter(Boolean).sort();
  if (!all.length) return null;
  const start = new Date(all[0]), end = new Date(all[all.length - 1] > todayIso ? all[all.length - 1] : todayIso);
  const span = Math.max(1, end - start), pos = d => `${((new Date(d) - start) / span) * 100}%`;
  return (
    <section className="panel" aria-labelledby="pl-tl">
      <div className="panel-h"><h2 id="pl-tl">{t('pl_tl')}</h2>
        <span style={{ marginInlineStart: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <select className="input" aria-label={t('pl_type')} value={type} onChange={e => setType(e.target.value)}>
            <option value="">{t('pl_type')} : {t('pl_tl_all')}</option>{types.map(x => <option key={x}>{x}</option>)}</select>
          <select className="input" aria-label={t('pl_fin')} value={fin} onChange={e => setFin(e.target.value)}>
            <option value="">{t('pl_fin')} : {t('pl_tl_all')}</option>{fins.map(x => <option key={x}>{x}</option>)}</select>
          <select className="input" aria-label={t('pl_tl_state')} value={state} onChange={e => setState(e.target.value)}>
            <option value="">{t('pl_tl_state')} : {t('pl_tl_all')}</option>
            {['late', 'soon', 'ok', 'wait'].map(x => <option key={x} value={x}>{t(`pl_tl_${x}`)}</option>)}</select></span></div>
      <p className="muted" style={{ fontSize: 12, padding: '8px 16px 0', margin: 0 }}>{t('pl_tl_legend')}</p>
      <ul className="dls">{shown.map(r => (
        <li key={r.numero} style={{ display: 'block' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><span className={`sw ${stateOf(r) === 'wait' ? '' : stateOf(r)}`} />
            <b>{r.dossier_ref || `L${r.numero}`}</b><small dir="auto" style={{ flex: 1 }}>{r.objet}</small>
            {r.slippage_days ? <span className={`st ${stateOf(r)}`}>{t('db_slip', { n: r.slippage_days })}</span> : null}</div>
          <div style={{ position: 'relative', height: 26, margin: '6px 0 2px', borderBottom: '1px solid var(--hair)' }}
            role="img" aria-label={MILESTONES.map(m => `${t(`ms_${m}`)} ${dmy(r.jalons?.[m])}${r.reels?.[m] ? ' / ' + dmy(r.reels[m]) : ''}`).join(' · ')}>
            <span style={{ position: 'absolute', insetInlineStart: pos(todayIso), top: 0, bottom: 0, borderInlineStart: '1px dashed var(--late-line)' }} />
            {MILESTONES.map(m => r.jalons?.[m] && (
              <span key={m} title={`${t(`ms_${m}`)} : ${dmy(r.jalons[m])}`}
                style={{ position: 'absolute', insetInlineStart: pos(r.jalons[m]), top: 4, width: 8, height: 8, marginInlineStart: -4, borderRadius: 2, background: 'var(--line)', border: '1px solid var(--ink-3)' }} />))}
            {Object.entries(r.reels || {}).map(([m, d]) => d && (
              <span key={`r${m}`} title={`${t(`ms_${m}`)} (${t('pl_tl_real')}) : ${dmy(d)}`}
                style={{ position: 'absolute', insetInlineStart: pos(d), top: 14, width: 9, height: 9, marginInlineStart: -4.5, borderRadius: '50%', background: 'var(--navy)' }} />))}
          </div>
        </li>))}</ul>
    </section>);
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

function NewProject({ t, act, draft, year, prefillRef, onYear }) {
  const [proposal, setProposal] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ object: prefillRef ? `${t('pl_prefill')} ${prefillRef}` : '', category: 'fournitures_services', amount_ttc: '',
    financement: `budget AFI ${year + 1}`, debut_souhaite: '', urgent: false, dossier_ref: prefillRef || '' });
  const set = k => e => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const propose = e => {
    e.preventDefault(); setError(null);
    api('/api/plan/propose', { ...form, amount_ttc: form.amount_ttc ? Number(form.amount_ttc) : null, debut_souhaite: form.debut_souhaite || null,
      dossier_ref: form.dossier_ref || null }).then(setProposal).catch(x => setError(x.message));
  };
  const add = async () => {
    const lineYear = Number(proposal.ligne.jalons.publication.slice(0, 4));
    const version = draft && lineYear === year ? draft : await api('/api/plan/revisions', { year: lineYear, reason: t('pl_reason_new') });
    await act(api(`/api/plan/revisions/${version.id}/lignes`, { ligne: proposal.ligne, reason: t('pl_reason_new') }));
    setProposal(null);
    onYear(lineYear);  // show the révision the line went into
  };
  return (
    <section className="panel" aria-labelledby="pl-new">
      <div className="panel-h"><h2 id="pl-new">{t('pl_new')}</h2></div>
      <form className="pen" onSubmit={propose}>
        <label className="field"><span>{t('pa_obj')}</span><input className="input" value={form.object} onChange={set('object')} required /></label>
        <label className="field"><span>{t('pa_cat')}</span><select className="input" value={form.category} onChange={set('category')}>
          {CATEGORIES.map(c => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select></label>
        <label className="field"><span>{t('pa_amt')}</span><input className="input" type="number" min="0" value={form.amount_ttc} onChange={set('amount_ttc')} /></label>
        <label className="field"><span>{t('pl_fin')}</span><input className="input" value={form.financement} onChange={set('financement')} /></label>
        <label className="field"><span>{t('pl_start')}</span><input className="input" type="date" value={form.debut_souhaite} onChange={set('debut_souhaite')} /></label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={form.urgent} onChange={set('urgent')} />{t('pa_urg')}</label>
        <button type="submit" className="btn primary">{t('pl_propose')}</button>
      </form>
      {error && <div className="pen"><div className="disc"><Icon name="info" /><span>{error}</span></div></div>}
      {proposal && (proposal.missing.length ? <p style={{ padding: '0 16px 14px', margin: 0 }}>{t('pl_missing', { f: proposal.missing.map(m => t(`plf_${m}`)).join(', ') })}</p> : (
        <div style={{ padding: '0 16px 14px' }}>
          <p style={{ margin: '0 0 6px' }}><b>{proposal.ligne.mode}</b> · {proposal.ligne.procedure} · {kdt(proposal.ligne.cout_estime_kdt)}</p>
          <ul className="dls" style={{ padding: 0 }}>{MILESTONES.map(m => (
            <li key={m}><span className="sw ok" /><span><b>{t(`ms_${m}`)}</b><small>{proposal.ligne.sources[m]}</small></span>
              <span className="st">{dmy(proposal.ligne.jalons[m])}</span></li>))}</ul>
          {proposal.warnings.map(w => <div key={w} className="disc" style={{ marginTop: 6 }}><Icon name="info" /><span>{w}</span></div>)}
          <button type="button" className="btn primary" style={{ marginTop: 10 }} onClick={add}><Icon name="check" />{t('pl_add')}</button>
          <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>{t('pl_add_note')}</p>
        </div>))}
    </section>);
}
