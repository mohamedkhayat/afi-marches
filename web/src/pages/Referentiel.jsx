import { useEffect, useState } from 'react';
import { CatTag, Crumb, Icon, api, squash, useApp } from '../lib.jsx';

export default function Referentiel() {
  const { t, lang } = useApp();
  const [rules, setRules] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => { api('/api/referentiel').then(setRules).catch(e => setError(e.message)); }, []);
  const name = r => (lang === 'ar' ? r.ar : r.fr);
  const hit = r => !q || squash([r.fr, r.ar, r.trigger, r.piece, r.source, t(`own_${r.owner}`)].join(' ')).includes(squash(q));
  const groups = ['reglementaire', 'contractuel', 'interne'].map(cat => ({ cat, rows: (rules ?? []).filter(r => r.category === cat && hit(r)) }));
  return (
    <div className="dz">
      <Crumb><span>{t('nav_ref')}</span></Crumb>
      <div className="pagehead"><h1>{t('ref_title')}</h1><p>{t('ref_sub2')}</p>
        <a className="btn sm" href="/api/referentiel.docx" download><Icon name="down" />{t('ref_docx')}</a></div>
      <label className="fsearch" style={{ maxWidth: 420, marginBottom: 14 }}><Icon name="search" /><span className="sr">{t('ref_filter')}</span>
        <input type="search" placeholder={t('ref_filter')} value={q} onChange={e => setQ(e.target.value)} /></label>
      {error && <div className="disc"><Icon name="info" /><span>{error}</span></div>}
      {!rules && !error && <p className="muted">{t('loading')}</p>}
      {rules && groups.every(g => !g.rows.length) && <p className="muted">{t('ref_none')}</p>}
      <div className="stackcol">
        {groups.filter(g => g.rows.length).map(({ cat, rows }) => (
          <section key={cat} className="panel" aria-labelledby={`c-${cat}`}>
            <div className="grp-h"><CatTag c={cat} /><h2 id={`c-${cat}`}>{t(`ref_cat_${cat}`)}</h2><span className="ct">{rows.length}</span></div>
            <table className="data dgt stack" style={{ tableLayout: 'fixed' }}>
              <colgroup><col style={{ width: '24%' }} /><col style={{ width: '24%' }} /><col style={{ width: '13%' }} /><col style={{ width: '25%' }} /><col style={{ width: '14%' }} /></colgroup>
              <thead><tr><th>{t('ref_rule')}</th><th>{t('ref_trig')}</th><th>{t('ref_meth')}</th><th>{t('ref_src')}</th><th>{t('ref_owner')}</th></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.id}>
                  <td><b>{name(r)}</b></td>
                  <td data-l={t('ref_trig')}>{r.trigger}<small className="muted" style={{ display: 'block' }}>{r.piece}</small></td>
                  <td data-l={t('ref_meth')} style={{ fontVariantNumeric: 'tabular-nums' }}>{r.days >= 0 ? '+' : '−'} {Math.abs(r.days)} {t(`mode_${r.mode}`)}</td>
                  <td data-l={t('ref_src')}>{r.source}{!r.source_confirmed && <span className="tag" style={{ marginInlineStart: 6 }}>{t('ref_tbc')}</span>}</td>
                  <td data-l={t('ref_owner')}>{t(`own_${r.owner}`)}</td></tr>))}</tbody>
            </table>
          </section>))}
      </div>
    </div>);
}
