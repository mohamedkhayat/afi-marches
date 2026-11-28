import { useState } from 'react';
import { CatTag, Crumb, Icon, Track, api, dmy, nf, useApp } from '../lib.jsx';

// B's pieces file cites article ids (« 2014-1039/art29 »); the stub already used the label form.
const artLabel = a => a.replace(/^(\d{4}-\d+)\/art(\d+)$/, 'Décret $1, art. $2');

const CATS = ['etudes_tic', 'fournitures_services', 'travaux', 'etudes_autres'];
const digits = v => v.replace(/\D/g, '');

/** The proposed procedure as a cartouche: what was asked, what the rules propose, and why. */
function Result({ r, need }) {
  const { t, lang, go } = useApp();
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const p = r.procedure, ar = lang === 'ar';
  const range = t(`pa_${p.position}`, { a: nf(p.floor_ttc), b: nf(p.ceiling_ttc) });
  const create = () => {
    setBusy(true); setError(null);
    api('/api/passation/dossiers', need).then(setSaved).catch(e => setError(e.message)).finally(() => setBusy(false));
  };
  return (
    <div className="stackcol">
      <div className="cart">
        <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>{r.object}</h2><div className="sub">{ar ? p.label_ar : p.label_fr}</div></div>
        <div><small>{t('pa_proc')}</small><span className="v">{ar ? p.procedure_ar : p.procedure}</span></div>
        <div><small>{t('pa_comm')}</small><span className="v">{(ar ? p.commission_ar : p.commission_fr) || t('pa_none')}<em>{p.commission_article}</em></span></div>
        <div><small>{t('pa_amount')}</small><span className="v">{nf(p.amount_ttc)} DT<em>TTC</em></span></div>
        <div><small>{t('pa_range')}</small><span className={`v ${p.position === 'in' ? 'ok' : ''}`}>{range}<em>{p.article}</em></span></div>
      </div>
      <details className="clause law">
        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>{t('pa_law')}</summary>
        <q style={{ marginTop: 8 }}>{p.quote}</q>
        <div className="src"><Icon name="file" />{p.article}</div>
      </details>

      {r.planning.length > 0 && <div className="panel">
        <div className="panel-h"><h2>{t('pa_cal')}</h2><span className="muted">{t('pa_prop')}</span></div>
        <ul className="dls" style={{ paddingTop: 12 }}>{r.planning.map(s => (
          <li key={s.label}><span className="sw prov" />
            <span><b>{ar ? s.label_ar : s.label}</b><small>{s.source}</small></span>
            <span style={{ textAlign: 'end' }}><b style={{ display: 'block' }}>{dmy(s.date)}</b><CatTag c={s.category} /></span></li>))}</ul>
      </div>}

      {r.pieces.length > 0 && <div className="panel">
        <div className="panel-h"><h2>{t('pa_pieces')}</h2><span className="muted">{r.pieces.length}</span></div>
        <ul className="dls" style={{ paddingTop: 12 }}>{r.pieces.map(x => (
          <li key={x.piece} title={x.quote}><span className="sw wait" /><span><b style={{ textTransform: 'none' }}>{x.piece.charAt(0).toUpperCase() + x.piece.slice(1)}</b>{x.required_when && <small>{x.required_when}</small>}</span><small>{artLabel(x.article)}</small></li>))}</ul>
        {r.modeles.length > 0 && <div className="imp-actions"><span className="muted">{t('pa_mods')} : {r.modeles.map(m => t(`mod_${m}`)).join(' · ')}</span></div>}
      </div>}

      {p.commission && <div className="panel" style={{ padding: '12px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        {saved ? <>
          <Icon name="check" style={{ color: 'var(--ok-t)' }} /><span style={{ flex: 1 }}>{t('pa_created', { r: saved.ref })}</span>
          <button className="btn primary" type="button" onClick={() => go(`dossier/${saved.id}`)}>{t('open_dos')}<Icon name="arrow" className="i flip" /></button>
        </> : <>
          <span className="muted" style={{ flex: 1 }}>{t('pa_prop')}</span>
          {error && <span className="st late">{error}</span>}
          <button className="btn primary" type="button" disabled={busy} onClick={create}><Icon name="plus" />{t('pa_create')}</button>
        </>}
      </div>}
    </div>);
}

export default function Passation() {
  const { t } = useApp();
  const [form, setForm] = useState({ object: 'Acquisition de 50 ordinateurs', category: 'etudes_tic', amount: '', urgent: false });
  const [r, setR] = useState(null);
  const [need, setNeed] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: k === 'urgent' ? e.target.checked : k === 'amount' ? digits(e.target.value) : e.target.value }));
  const submit = e => {
    e.preventDefault();
    const n = { object: form.object, category: form.category, amount_ttc: form.amount === '' ? null : +form.amount, urgent: form.urgent };
    setBusy(true); setError(null);
    api('/api/passation/prepare', n).then(x => { setR(x); setNeed(n); }).catch(x => { setR(null); setError(x.message); }).finally(() => setBusy(false));
  };
  const missing = r?.missing ?? [];
  return (
    <div className="dz">
      <Crumb><span>{t('nav_pass')}</span></Crumb>
      <div className="pagehead"><h1>{t('pa_title')}</h1><p>{t('pa_sub')}</p></div>
      <div className="twocol" style={{ gridTemplateColumns: 'minmax(260px,340px) minmax(0,1fr)', marginTop: 0 }}>
        <form className="panel" onSubmit={submit} style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label className="field"><span>{t('pa_obj')}</span><input className="input" required value={form.object} onChange={set('object')} /></label>
          <label className="field"><span>{t('pa_cat')}</span>
            <select className="input" value={form.category} onChange={set('category')}>{CATS.map(c => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select></label>
          <label className="field"><span>{t('pa_amt')}</span>
            <input className="input num" inputMode="numeric" placeholder="150 000" value={form.amount === '' ? '' : nf(+form.amount)} onChange={set('amount')}
              aria-invalid={missing.includes('amount_ttc') || undefined} style={missing.includes('amount_ttc') ? { borderColor: 'var(--late-line)' } : undefined} />
            {missing.includes('amount_ttc') && <small className="st late">{t('pa_missing', { f: t('f_amount_ttc') })}</small>}</label>
          <label className="check"><input type="checkbox" checked={form.urgent} onChange={set('urgent')} /><span>{t('pa_urg')}</span></label>
          <button className="btn primary" type="submit" disabled={busy} style={{ alignSelf: 'flex-start' }}>{busy ? t('loading') : t('pa_go')}</button>
          {error && <small className="st late">{error}</small>}
        </form>
        {r && !missing.length ? <Result key={JSON.stringify(need)} r={r} need={need} /> : (
          <div className="panel">
            <Track steps={['st_0', 'st_1', 'st_2', 'st_3', 'st_4', 'st_5'].map(k => ({ k, d: '', c: 'fut' }))} />
            <div className="pen"><div className="disc"><Icon name="info" /><span>{t('pa_empty')}</span></div></div>
          </div>)}
      </div>
    </div>);
}
