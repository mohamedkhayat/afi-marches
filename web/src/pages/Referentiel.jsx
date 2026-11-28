import { useEffect, useState } from 'react';
import { Crumb, Icon, api, useApp } from '../lib.jsx';

export default function Referentiel() {
  const { t, lang } = useApp();
  const [rules, setRules] = useState([]);
  const [error, setError] = useState(null);
  useEffect(() => { api('/api/referentiel').then(setRules).catch(e => setError(e.message)); }, []);
  return (
    <div className="dz">
      <Crumb><span>{t('nav_ref')}</span></Crumb>
      <h1 style={{ fontSize: 24, fontWeight: 600, margin: '2px 0 4px' }}>{t('ref_title')}</h1>
      <p className="muted" style={{ margin: '0 0 12px' }}>{t('ref_sub')}</p>
      {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {['reglementaire', 'contractuel', 'interne'].map(cat => {
          const rows = rules.filter(r => r.category === cat);
          return rows.length > 0 && (
            <div key={cat} className="panel"><div className="panel-h"><h3>{t(`ref_cat_${cat}`)}</h3><span className="muted">{rows.length}</span></div>
              <div style={{ overflowX: 'auto' }}><table className="data dgt">
                <thead><tr><th>{t('ref_rule')}</th><th>{t('ref_trig')}</th><th>{t('ref_meth')}</th><th>{t('ref_src')}</th><th>{t('ref_owner')}</th></tr></thead>
                <tbody>{rows.map(r => (
                  <tr key={r.id}><td><b>{lang === 'ar' ? r.ar : r.fr}</b></td>
                    <td>{r.trigger}<small className="muted" style={{ display: 'block' }}>{r.piece}</small></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r.days >= 0 ? '+' : '−'} {Math.abs(r.days)} {t(`mode_${r.mode}`)}</td>
                    <td>{r.source}{!r.source_confirmed && <> <span className="tag int">{t('ref_tbc')}</span></>}</td>
                    <td>{t(`own_${r.owner}`)}</td></tr>))}</tbody>
              </table></div></div>);
        })}
      </div>
    </div>);
}
