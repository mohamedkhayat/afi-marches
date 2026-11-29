// The bell (stories 75–77, 128): my open alerts, late first; a provisional one confirms its date in one click;
// the 8:00 digest as the email preview it is (sent for real only when SMTP is configured, module 30).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, api, dmy, useApp } from '../lib.jsx';
import { onLive } from '../live.js';

const TEXT = {
  fr: { title: 'Mes alertes', none: 'Aucune alerte ouverte.', confirm: 'Confirmer la date', prov: 'date provisoire', digest: 'Récapitulatif de 8 h (aperçu)', hide: 'Masquer', more: '+{n} autres sur le tableau de bord' },
  ar: { title: 'تنبيهاتي', none: 'لا توجد تنبيهات مفتوحة.', confirm: 'تأكيد التاريخ', prov: 'تاريخ مؤقت', digest: 'ملخّص الساعة الثامنة (معاينة)', hide: 'إخفاء', more: '+{n} أخرى في لوحة القيادة' },
};
const SHOWN = 12;

export default function Bell() {
  const { lang, role, relD, reload } = useApp();
  const x = TEXT[lang] || TEXT.fr;
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [digest, setDigest] = useState(null);
  const box = useRef(null);
  const load = useCallback(() => api('/api/alertes' + (role === 'dg' ? '' : '?charge=' + encodeURIComponent('S. Ben Ali')))
    .then(setRows).catch(() => setRows([])), [role]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onLive(load), [load]);
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('mousedown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('mousedown', away); removeEventListener('keydown', esc); };
  }, [open]);
  const late = rows.filter(r => r.days < 0).length;
  const confirm = r => api(`/api/dates/${r.confirm.id}/confirm`, {}).then(() => { load(); reload(); });

  return (
    <div className="bell" ref={box}>
      <button type="button" className="tbtn" aria-expanded={open} aria-label={`${x.title} (${rows.length})`} title={x.title} onClick={() => setOpen(!open)}>
        <Icon name="bell" />{rows.length > 0 && <span className={`badge${late ? ' late' : ''}`}>{rows.length}</span>}</button>
      {open && <div className="bell-pop" role="dialog" aria-label={x.title}>
        <h3>{x.title}</h3>
        {!rows.length && <p className="muted">{x.none}</p>}
        <ul>{rows.slice(0, SHOWN).map(r => (
          <li key={`${r.dossier_id}-${r.rule_id}`}>
            <span className={`sw ${r.provisional ? 'prov' : r.state}`} />
            <a href={`#dossier/${r.dossier_id}`} onClick={() => setOpen(false)}>
              <b>{r.ref}</b><small>{lang === 'ar' ? r.label_ar : r.label_fr} · {dmy(r.due)}{r.provisional ? ` · ${x.prov}` : ''}</small></a>
            <span className={`st ${r.state}`}>{relD(r.days)}</span>
            {r.confirm && <button type="button" className="btn sm" onClick={() => confirm(r)}>{x.confirm} ({dmy(r.confirm.value)})</button>}
          </li>))}</ul>
        {rows.length > SHOWN && <a className="muted" href="#tableau" onClick={() => setOpen(false)}>{x.more.replace('{n}', rows.length - SHOWN)}</a>}
        <button type="button" className="btn sm ghost" onClick={() => digest ? setDigest(null) : api('/api/alarmes/digest').then(setDigest)}>
          <Icon name="file" />{digest ? x.hide : x.digest}</button>
        {digest && <div className="mail"><b>{digest.subject}</b><pre dir="ltr">{digest.body}</pre></div>}
      </div>}
    </div>);
}
