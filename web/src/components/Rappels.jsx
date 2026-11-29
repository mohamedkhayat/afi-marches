// « Rappels SMS et courriel » (SPEC module 30) on a dossier: for each open échéance, when each reminder level goes, by
// which channel, to whom, and what the outbox holds. Internal reminders to AFI staff, never a notification of the marché.
import { useCallback, useEffect, useState } from 'react';
import { Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const TONE = { sent: 'ok', preview: 'soon', queued: 'soon', failed: 'late' };

export default function Rappels({ id }) {
  const { t, lang, relD } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api(`/api/dossiers/${id}/rappels`).then(setData).catch(e => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(ev => { if (ev?.type !== 'agent') load(); }), [load]);
  const run = () => { setBusy(true); api('/api/alarmes/run', {}).then(load).catch(e => setError(e.message)).finally(() => setBusy(false)); };
  const who = p => `${p.user} (${t(`own_${p.role}`)})`;

  return (
    <section className="panel rappels" aria-labelledby={`rap-${id}`}>
      <div className="panel-h"><h2 id={`rap-${id}`}>{t('rp_title')}</h2>
        <button type="button" className="btn sm" style={{ marginInlineStart: 'auto' }} disabled={busy} onClick={run}><Icon name="redo" />{t('rp_run')}</button></div>
      {error && <p className="pad st late" role="alert">{error}</p>}
      {data && (!data.channels.email || !data.channels.sms) && <p className="pad-t muted">
        {t('rp_unconf', { c: [!data.channels.email && t('db_email'), !data.channels.sms && 'SMS'].filter(Boolean).join(', ') })}</p>}
      {!data ? <p className="pad muted">{t('loading')}</p> : !data.echeances.length ? <p className="pad muted">{t('rp_none')}</p> : <>
        <ul className="dls">{data.echeances.map(e => {
          // one line per échéance: the last reminder reached (and what the outbox did with it), or the next one planned
          const reached = e.levels.filter(x => x.reached), last = reached[reached.length - 1], next = e.levels.find(x => !x.reached);
          const out = last?.outbox || [];
          return <li key={e.rule_id}><span className={`sw ${e.state === 'done' ? 'ok' : e.state}`} />
            <span><b>{lang === 'ar' ? e.label_ar : e.label_fr}</b>
              <small>{dmy(e.due)} · {relD(e.days)}{next ? ` · ${t('rp_next', { l: next.level, d: dmy(next.on) })}` : ''}</small></span>
            <span className="st">{last ? <>{last.level} · {out.length ? out.map((o, i) => <span key={i} className={`tag ${TONE[o.status] || ''}`}>{o.canal === 'sms' ? 'SMS' : t('db_email')} · {t(`al_${o.status}`)}</span>)
              : <span className="muted">{t('rp_due')}</span>}</> : <span className="muted">{t('rp_planned')}</span>}</span></li>;
        })}</ul>
        <details className="pad"><summary className="muted">{t('rp_details')}</summary>
        <ul className="rp-list">{data.echeances.map(e => (
          <li key={e.rule_id}>
            <div className="rp-h"><b>{lang === 'ar' ? e.label_ar : e.label_fr}</b>
              <span className={`st ${e.state === 'done' ? 'ok' : e.state}`}>{dmy(e.due)} · {relD(e.days)}</span></div>
            <ol>{e.levels.map((lv, i) => {
              const out = lv.outbox, latest = e.levels.findLastIndex(x => x.reached) === i;
              return <li key={lv.level} className={lv.reached ? 'reached' : ''}>
                <span className="lv">{lv.level}</span>
                <span className="when">{dmy(lv.on)}</span>
                <span className="ch">{lv.canaux.map(c => (c === 'sms' ? 'SMS' : t('db_email'))).join(' + ')}</span>
                <span className="to">{lv.people.length ? lv.people.map(who).join(', ') : <span className="st late">{t('rp_nobody')}</span>}
                  {lv.people.length > 0 && lv.uncovered.length > 0 && <small className="muted"> · {t('rp_uncovered', { r: lv.uncovered.map(r => t(`own_${r}`)).join(', ') })}</small>}</span>
                <span className="stt">{out.length ? out.map((o, i) => <span key={i} className={`tag ${TONE[o.status] || ''}`}>{o.canal === 'sms' ? 'SMS' : t('db_email')} · {t(`al_${o.status}`)}</span>)
                  : <span className="muted">{t(!lv.reached ? 'rp_planned' : latest ? 'rp_due' : 'rp_skipped')}</span>}</span>
              </li>;
            })}</ol>
          </li>))}</ul></details></>}
      <p className="pad muted note">{t('db_alarms_note')}</p>
    </section>);
}
