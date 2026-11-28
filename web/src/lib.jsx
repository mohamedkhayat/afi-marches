// Shared helpers: translations, formats, API calls, icons, the app context.
import { createContext, useContext } from 'react';
import { I18N } from './i18n.js';

// Keys the React port adds to the prototype's strings.
Object.assign(I18N.fr, {
  plan_next: 'Lancement prévu au plan annuel', cart_sub2: 'Situation au {d} · calculée par les règles',
  load_err: 'Impossible de charger les dossiers depuis le serveur.', docs_soon: 'Les documents et l’agent arrivent avec le module documents (workstream B).',
  open_dos: 'Ouvrir le dossier', fl_title: 'Alertes du tracker', imp_col: 'Colonne {c}',
});
Object.assign(I18N.ar, {
  plan_next: 'انطلاق مبرمج في المخطط السنوي', cart_sub2: 'الوضعية بتاريخ {d} · محسوبة بالقواعد',
  load_err: 'تعذّر تحميل الملفات من الخادم.', docs_soon: 'الوثائق والمساعد يصلان مع وحدة الوثائق (الفريق ب).',
  open_dos: 'فتح الملف', fl_title: 'تنبيهات ملف المتابعة', imp_col: 'العمود {c}',
});

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const translate = (lang, k, v = {}) => (I18N[lang][k] ?? I18N.fr[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
export const fmtAmt = a => (a == null ? '—' : a.toFixed(a < 1 ? 3 : 1).replace('.', ','));
export const dmy = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export const ddmm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const nf = n => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
export const pc = n => String(n).replace('.', ',');
export const squash = x => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s/.\-'’]/g, '');

/** fetch JSON; body given → POST (JSON or FormData). Throws with the server's message. */
export async function api(path, body) {
  const init = body === undefined ? {} : body instanceof FormData ? { method: 'POST', body }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(path, init);
  let data = null;
  try { data = await r.json(); } catch { /* non-JSON error page */ }
  if (!r.ok) throw new Error((data && (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail))) || r.statusText);
  return data;
}

export const Icon = ({ name, className = 'i', style }) => <svg className={className} style={style}><use href={`#i-${name}`} /></svg>;

export function Track({ steps }) {
  const { t } = useApp();
  return <div className="track">{steps.map((s, i) => (
    <div key={i} className={`stp ${s.c || ''}`}><i /><b>{t(s.k)}</b><span>{s.d}</span></div>))}</div>;
}

export const Crumb = ({ children }) => {
  const { t } = useApp();
  return <div className="crumb"><a href="#plan">{t('nav_plan')}</a>{[].concat(children).map((c, i) => <span key={i} style={{ display: 'contents' }}><Icon name="chev" />{c}</span>)}</div>;
};

export const inputStyle = { font: 'inherit', padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6, background: 'var(--surface)', color: 'var(--ink)' };
