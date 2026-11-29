// « Planification des marchés » (v3): the annual plan, and preparing a new marché from a need to its plan line and dossier.
// Préparer un marché merges the old passation page (procedure, commission, pieces: POST /api/passation/prepare) and the
// plan's « Nouveau projet » (back-planned jalons: POST /api/plan/propose). Nothing is written until a person clicks.
import { useState } from 'react';
import { Icon, api, dmy, nf, useApp } from '../lib.jsx';
import PlanAnnuel, { MILESTONES } from './Plan.jsx';

const CATS = ['etudes_tic', 'fournitures_services', 'travaux', 'etudes_autres'];
const digits = v => v.replace(/\D/g, '');
const artLabel = a => a.replace(/^(\d{4}-\d+)\/art(\d+)$/, 'Décret $1, art. $2');
const kdt = n => (n == null ? '—' : `${String(n).replace('.', ',')} mDT`);

function Preparer({ prefillRef }) {
  const { t, lang, go, todayIso } = useApp();
  const ar = lang === 'ar';
  const year = Number(todayIso.slice(0, 4));
  const [form, setForm] = useState({ object: prefillRef ? `${t('pl_prefill')} ${prefillRef}` : '', category: 'fournitures_services', amount: '',
    financement: `budget AFI ${year + 1}`, debut_souhaite: '', urgent: false });
  const [res, setRes] = useState(null);  // {need, prep, line}
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [planned, setPlanned] = useState(null);
  const [created, setCreated] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: k === 'urgent' ? e.target.checked : k === 'amount' ? digits(e.target.value) : e.target.value }));

  const submit = e => {
    e.preventDefault();
    const need = { object: form.object, category: form.category, amount_ttc: form.amount === '' ? null : +form.amount, urgent: form.urgent };
    setBusy(true); setError(null); setPlanned(null); setCreated(null);
    Promise.all([api('/api/passation/prepare', need),
      api('/api/plan/propose', { ...need, financement: form.financement || null, debut_souhaite: form.debut_souhaite || null, dossier_ref: prefillRef || null })])
      .then(([prep, line]) => setRes({ need, prep, line })).catch(x => { setRes(null); setError(x.message); }).finally(() => setBusy(false));
  };
  const addToPlan = async () => {
    setError(null);
    try {
      const ligne = res.line.ligne, lineYear = Number(ligne.jalons.publication.slice(0, 4));
      const plan = await api(`/api/plan?year=${lineYear}`);
      const version = plan.draft || await api('/api/plan/revisions', { year: lineYear, reason: t('pl_reason_new') });
      await api(`/api/plan/revisions/${version.id}/lignes`, { ligne, reason: t('pl_reason_new') });
      setPlanned(lineYear);
    } catch (x) { setError(x.message); }
  };
  const createDossier = () => api('/api/passation/dossiers', res.need).then(setCreated).catch(x => setError(x.message));

  const missing = [...new Set([...(res?.prep.missing ?? []), ...(res?.line.missing ?? [])])];
  const p = res && !res.prep.missing.length ? res.prep.procedure : null;
  const line = res && !res.line.missing.length ? res.line.ligne : null;
  return (
    <div className="prep">
      <form className="panel prep-form" onSubmit={submit} aria-labelledby="prep-h">
        <div className="panel-h"><h2 id="prep-h">{t('pr_need')}</h2></div>
        <div className="pen">
          <label className="field"><span>{t('pa_obj')}</span><input className="input" required value={form.object} onChange={set('object')} /></label>
          <label className="field"><span>{t('pa_cat')}</span>
            <select className="input" value={form.category} onChange={set('category')}>{CATS.map(c => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select></label>
          <label className="field"><span>{t('pa_amt')}</span>
            <input className="input num" inputMode="numeric" placeholder="150 000" value={form.amount === '' ? '' : nf(+form.amount)} onChange={set('amount')}
              aria-invalid={missing.includes('amount_ttc') || undefined} /></label>
          <label className="field"><span>{t('pl_fin')}</span><input className="input" value={form.financement} onChange={set('financement')} /></label>
          <label className="field"><span>{t('pl_start')}</span><input className="input" type="date" required value={form.debut_souhaite} onChange={set('debut_souhaite')} /></label>
          <label className="check"><input type="checkbox" checked={form.urgent} onChange={set('urgent')} /><span>{t('pa_urg')}</span></label>
          <button className="btn primary" type="submit" disabled={busy}>{busy ? t('loading') : t('pr_go')}</button>
        </div>
      </form>

      <div className="stackcol" aria-live="polite">
        {error && <div className="disc" role="alert"><Icon name="info" /><span>{error}</span></div>}
        {!res && !error && <div className="panel empty-state"><Icon name="edit" /><div><b>{t('pr_empty_t')}</b><p>{t('pa_empty')}</p></div></div>}
        {res && missing.length > 0 && <div className="disc"><Icon name="info" /><span>{t('pl_missing', { f: missing.map(m => t(`plf_${m}`)).join(', ') })}</span></div>}
        {p && <>
          <div className="cart prep-cart">
            <div><h2 className="prep-obj" dir="auto">{res.prep.object}</h2><div className="sub">{ar ? p.label_ar : p.label_fr}</div></div>
            <div><small>{t('pa_proc')}</small><span className="v">{ar ? p.procedure_ar : p.procedure}</span></div>
            <div><small>{t('pa_comm')}</small><span className="v">{(ar ? p.commission_ar : p.commission_fr) || t('pa_none')}<em>{p.commission_article}</em></span></div>
            <div><small>{t('pa_range')}</small><span className={`v ${p.position === 'in' ? 'ok' : ''}`}>{t(`pa_${p.position}`, { a: nf(p.floor_ttc), b: nf(p.ceiling_ttc) })}<em>{p.range_article}</em></span></div>
          </div>
          <section className="panel" aria-labelledby="prep-law">
            <div className="panel-h"><h2 id="prep-law">{t('pr_law')}</h2><span className="muted">{t('pr_law_sub')}</span></div>
            <ul className="law-list">{p.basis.map((b, i) => (
              <li key={b.id}><details open={i === 0}>
                <summary><b>{b.label}</b>{b.path_fr[0] && <small className="muted">{b.path_fr[0]}</small>}</summary>
                <q dir="auto">{ar && b.quote_ar ? b.quote_ar : b.quote}</q>
              </details></li>))}</ul>
          </section>
        </>}
        {line && <section className="panel" aria-labelledby="prep-cal">
          <div className="panel-h"><h2 id="prep-cal">{t('pa_cal')}</h2><span className="muted">{line.mode} · {line.procedure} · {kdt(line.cout_estime_kdt)}</span></div>
          <ul className="dls">{MILESTONES.map(m => (
            <li key={m}><span className="sw prov" /><span><b>{t(`ms_${m}`)}</b><small>{line.sources[m]}</small></span>
              <span className="st">{dmy(line.jalons[m])}</span></li>))}</ul>
          {res.line.warnings.map(w => <div key={w} className="disc"><Icon name="info" /><span>{w}</span></div>)}
        </section>}
        {p && res.prep.pieces.length > 0 && <section className="panel" aria-labelledby="prep-pc">
          <div className="panel-h"><h2 id="prep-pc">{t('pa_pieces')}</h2><span className="muted">{res.prep.pieces.length}</span></div>
          <ul className="dls">{res.prep.pieces.map(x => (
            <li key={x.piece} title={x.quote}><span className="sw wait" /><span><b>{x.piece.charAt(0).toUpperCase() + x.piece.slice(1)}</b>{x.required_when && <small>{x.required_when}</small>}</span><small>{artLabel(x.article)}</small></li>))}</ul>
          {res.prep.modeles.length > 0 && <p className="muted pad">{t('pa_mods')} : {res.prep.modeles.map(m => t(`mod_${m}`)).join(' · ')}</p>}
        </section>}
        {(p || line) && <section className="panel prep-acts" aria-labelledby="prep-next">
          <div className="panel-h"><h2 id="prep-next">{t('pr_next')}</h2><span className="muted">{t('pa_prop')}</span></div>
          <div className="prep-step">
            <div><b>{t('pr_plan')}</b><p className="muted">{t('pl_add_note')}</p></div>
            {planned ? <a className="btn" href="#planification/plan"><Icon name="check" />{t('pr_planned', { y: planned })}</a>
              : <button type="button" className="btn primary" disabled={!line} onClick={addToPlan}><Icon name="plus" />{t('pl_add')}</button>}
          </div>
          {!prefillRef && <div className="prep-step">
            <div><b>{t('pr_dossier')}</b><p className="muted">{t('pr_dossier_note')}</p></div>
            {created ? <button type="button" className="btn" onClick={() => go(`dossier/${created.id}`)}><Icon name="check" />{t('pr_created', { r: created.ref })}</button>
              : <button type="button" className="btn primary" disabled={!p?.commission} onClick={createDossier}><Icon name="plus" />{t('pa_create')}</button>}
          </div>}
        </section>}
      </div>
    </div>);
}

export default function Planification({ tab, prefillRef }) {
  const { t } = useApp();
  const tabs = [['plan', 'pt_plan'], ['preparer', 'pt_prep']];
  const cur = tab === 'preparer' ? 'preparer' : 'plan';
  return (
    <div className="dz">
      <div className="pagehead"><div><h1>{t('nav_planif')}</h1><p>{t('planif_sub')}</p></div></div>
      <nav className="tabs page-tabs" aria-label={t('nav_planif')}>
        {tabs.map(([k, label]) => <a key={k} href={`#planification/${k}`} aria-current={cur === k ? 'page' : undefined}>{t(label)}</a>)}
      </nav>
      {cur === 'plan' ? <PlanAnnuel /> : <Preparer key={prefillRef} prefillRef={prefillRef} />}
    </div>);
}
