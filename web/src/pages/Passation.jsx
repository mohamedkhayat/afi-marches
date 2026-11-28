import { useState } from 'react';
import { Crumb, Icon, api, dmy, inputStyle, nf, useApp } from '../lib.jsx';

const CATS = ['etudes_tic', 'fournitures_services', 'travaux', 'etudes_autres'];
const field = { display: 'flex', flexDirection: 'column', gap: 4 };

export default function Passation() {
  const { t } = useApp();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const submit = e => {
    e.preventDefault();
    const f = new FormData(e.target), amt = f.get('amount');
    setError(null);
    api('/api/passation/prepare', { object: f.get('object'), category: f.get('category'), amount_ttc: amt === '' ? null : +amt, urgent: f.get('urgent') === 'on' })
      .then(setR).catch(x => { setR(null); setError(x.message); });
  };
  const p = r?.procedure;
  return (
    <div className="dz">
      <Crumb><span>{t('nav_pass')}</span></Crumb>
      <h1 style={{ fontSize: 24, fontWeight: 600, margin: '2px 0 12px' }}>{t('pa_title')}</h1>
      <form className="panel" onSubmit={submit} style={{ padding: '14px 16px', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
        <label style={{ ...field, flex: '2 1 260px' }}><span className="muted">{t('pa_obj')}</span><input name="object" required defaultValue="Acquisition de 50 ordinateurs" style={inputStyle} /></label>
        <label style={{ ...field, flex: '2 1 260px' }}><span className="muted">{t('pa_cat')}</span>
          <select name="category" style={inputStyle}>{CATS.map(c => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select></label>
        <label style={{ ...field, flex: '1 1 160px' }}><span className="muted">{t('pa_amt')}</span><input name="amount" type="number" min="0" step="1" style={inputStyle} /></label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><input name="urgent" type="checkbox" /><span>{t('pa_urg')}</span></label>
        <button className="btn primary" type="submit"><span>{t('pa_go')}</span></button>
      </form>
      <div aria-live="polite" style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
        {r && r.missing.length > 0 && <div className="disc"><Icon name="info" /><span>{t('pa_missing', { f: r.missing.map(f => t(`f_${f}`)).join(', ') })}</span></div>}
        {p && <>
          <div className="panel"><div className="panel-h"><h3>{t('pa_proc')}</h3><span className="tag int">{t('pa_prop')}</span></div>
            <div className="pen">
              <div className="calc"><span>{t('pa_proc')}</span><b>{p.procedure}</b><span>{t('pa_comm')}</span><b>{p.commission_fr || t('pa_none')}{p.commission_article ? ` · ${p.commission_article}` : ''}</b></div>
              <div className="clause"><q>{p.quote}</q><div className="src"><Icon name="file" />{p.article} · {t('pa_range', { a: nf(p.floor_ttc), b: nf(p.ceiling_ttc) })}</div></div>
            </div></div>
          {r.planning.length > 0 && <div className="panel"><div className="panel-h"><h3>{t('pa_plan')}</h3></div>
            <div style={{ overflowX: 'auto' }}><table className="data dgt"><thead><tr><th>{t('pa_step')}</th><th>{t('pa_date')}</th><th>{t('pa_src')}</th></tr></thead>
              <tbody>{r.planning.map(s => <tr key={s.label}><td>{s.label}</td><td style={{ whiteSpace: 'nowrap' }}><b>{dmy(s.date)}</b></td><td className="muted">{s.source}</td></tr>)}</tbody></table></div></div>}
          {r.pieces.length > 0 && <div className="panel"><div className="panel-h"><h3>{t('pa_pieces')}</h3></div>
            <ul style={{ margin: 0, padding: '12px 16px 14px 34px' }}>{r.pieces.map(x => <li key={x.piece}>{x.piece} <span className="muted">· {x.article}</span></li>)}</ul></div>}
          {r.modeles.length > 0 && <div className="muted">{t('pa_mod')} : {r.modeles.join(', ')}</div>}
        </>}
      </div>
    </div>);
}
