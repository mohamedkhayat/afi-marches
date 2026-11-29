import { useState } from 'react';
import { Crumb, Icon, api, dmy, useApp } from '../lib.jsx';

// The importer knows AFI's tracker layout (header on row 7); the mapping shown is the one it applies.
const MAP = [['C', 'f_ref'], ['D', 'f_obj'], ['N', 'f_pub'], ['O', 'f_open'], ['Q', 'f_eval']];  // tracker columns, as afi/importer.py reads them
const hasDoubt = d => Object.values(d.dates).some(x => x.status === 'orange');

function Cell({ x }) {
  if (!x || !x.value) return <td>—</td>;
  if (x.status === 'green') return <td className="c-ok">{dmy(x.value)}</td>;
  return <td className="c-doubt" title={x.reason || ''}>{dmy(x.value)}<small>{x.raw}</small></td>;
}

export default function Import() {
  const { t, reload } = useApp();
  const [file, setFile] = useState(null);
  const [prev, setPrev] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const pick = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const fd = new FormData(); fd.append('file', f);
    setFile(f.name); setPrev(null); setDone(null); setError(null);
    api('/api/import/preview', fd).then(setPrev).catch(x => setError(x.message));
  };
  const commit = green => api(`/api/import/${prev.id}/commit`, { confirm_green: green }).then(r => { setDone(r); reload(); }).catch(x => setError(x.message));
  const sm = prev?.summary, stage = done ? 4 : prev ? 2 : 0;

  return (
    <div className="dz">
      <Crumb><span>{t('nav_import')}</span></Crumb>
      <h1 style={{ fontSize: 24, fontWeight: 600, margin: '2px 0 12px' }}>{t('im_title')}</h1>
      <ol className="steps" style={{ padding: 0 }}>{['im_s1', 'im_s2', 'im_s3', 'im_s4'].map((k, n) => (
        <li key={k} className={n < stage ? 'done' : n === stage ? 'cur' : ''}><b>{n + 1}</b><span>{t(k)}</span></li>))}</ol>
      {(done || error) && <div className="okmsg"><Icon name={error ? 'info' : 'check'} />
        <span>{error || t('imp_done', { d: done.dossiers, l: done.lots, c: done.confirmed, p: done.provisional })}</span>
        {done && <a className="btn sm" href="#portefeuille">{t('im_see')}</a>}</div>}
      <div className="imp">
        <div className="panel">
          <label className="file" style={{ cursor: 'pointer' }}><span className="ic"><Icon name="sheet" /></span>
            <span><b>{file || t('imp_pick')}</b><small>{sm ? t('imp_meta', { s: prev.sheet, n: sm.dossiers, l: sm.lots }) : t('imp_hint')}</small></span>
            <input type="file" accept=".xlsx" hidden onChange={pick} /></label>
          <div className="panel-h" style={{ borderBottom: 0, paddingBottom: 4 }}><h3 style={{ fontSize: 13.5 }}>{t('im_map')}</h3></div>
          <ul className="maps">{MAP.map(([col, k]) => (
            <li key={k}><span className="col">{t('imp_col', { c: col })}</span><Icon name="arrow" className="i flip" /><select disabled><option>{t(k)}</option></select></li>))}</ul>
        </div>
        <div className="panel">
          <div className="cnt">
            <span><span className="sw ok" /><b>{sm ? sm.green : '–'}</b><span>{t('im_ok')}</span></span>
            <span><span className="sw late" style={{ background: 'var(--late)' }} /><b>{sm ? sm.orange : '–'}</b><span>{t('im_dbt')}</span></span>
            <span className="sp" /><span className="muted">{t('im_hover')}</span>
          </div>
          <div style={{ overflowX: 'auto' }}><table className="data">
            <thead><tr><th>{t('f_ref')}</th><th>{t('f_obj')}</th><th>{t('f_pub')}</th><th>{t('f_open')}</th><th>{t('f_eval')}</th></tr></thead>
            <tbody>{prev && [...prev.dossiers].sort((a, b) => hasDoubt(b) - hasDoubt(a)).map(d => (
              <tr key={d.ref}><td className="ref" style={{ whiteSpace: 'nowrap' }}>{d.ref}</td><td dir="auto">{d.objet}</td>
                <Cell x={d.dates.tunepsInsertion} /><Cell x={d.dates.opening} /><Cell x={d.dates.eval_sent} /></tr>))}</tbody>
          </table></div>
          <div className="imp-actions">
            <span className="muted">{sm?.flags ? t('imp_flags', { n: sm.flags }) : ''}</span><span style={{ flex: 1 }} />
            <button className="btn sm primary" type="button" disabled={!prev || !!done} onClick={() => commit(true)}><Icon name="check" /><span>{t('imp_ok', { n: sm ? sm.green : 0 })}</span></button>
            <button className="btn sm" type="button" disabled={!prev || !!done} onClick={() => commit(false)}><span className="sw prov" /><span>{t('imp_allprov')}</span></button>
          </div>
        </div>
      </div>
    </div>);
}
