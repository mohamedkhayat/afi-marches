// Shared helpers: translations, formats, API calls, icons, the app context.
import { createContext, useContext } from 'react';
import { I18N } from './i18n.js';

// Keys the React port adds to the prototype's strings.
Object.assign(I18N.fr, {
  plan_next: 'Lancement prévu au plan annuel', cart_sub2: 'Situation au {d} · calculée par les règles',
  load_err: 'Impossible de charger les dossiers depuis le serveur.', docs_soon: 'Les documents et l’agent arrivent avec le module documents (workstream B).',
  open_dos: 'Ouvrir le dossier', fl_title: 'Alertes du tracker', imp_col: 'Colonne {c}',
  nav_exec: 'Exécution', nav_delais: 'Délais', loading: 'Chargement…',
  pa_sub: 'Procédure, commission et calendrier calculés par les règles ; la décision revient à l’acheteur public.',
  pa_empty: 'Indiquez l’objet, la nature et le montant estimé : la procédure, la commission et le calendrier s’affichent ici.',
  pa_create: 'Créer le dossier', pa_created: 'Dossier {r} créé dans « Programmé ». La date de publication reste provisoire jusqu’à confirmation.',
  pa_amount: 'Montant estimé', pa_range: 'Fourchette art. 50', pa_in: 'dans la fourchette {a} – {b} DT', pa_above: 'au-dessus du plafond de {b} DT', pa_below: 'sous le plancher de {a} DT',
  pa_law: 'Texte de l’article 50', pa_cal: 'Calendrier prévisionnel', pa_mods: 'Modèles prêts pour la suite',
  mod_convocation: 'Convocation de la commission', mod_prorogation: 'Demande de prorogation', mod_relance_evaluation: 'Relance de la commission d’évaluation',
  dg_sub2: '{n} dossiers à traiter au {d}', dg_all: 'Tous les motifs', dg_today: 'aujourd’hui', dg_by: 'avant le {d}', dg_none_k: 'Aucun dossier pour ce motif.',
  ref_sub2: 'Chaque délai calculé par l’application, avec son déclencheur, sa méthode et son fondement.', ref_filter: 'Filtrer les délais…', ref_none: 'Aucun délai ne correspond.',
});
Object.assign(I18N.ar, {
  plan_next: 'انطلاق مبرمج في المخطط السنوي', cart_sub2: 'الوضعية بتاريخ {d} · محسوبة بالقواعد',
  load_err: 'تعذّر تحميل الملفات من الخادم.', docs_soon: 'الوثائق والمساعد يصلان مع وحدة الوثائق (الفريق ب).',
  open_dos: 'فتح الملف', fl_title: 'تنبيهات ملف المتابعة', imp_col: 'العمود {c}',
  nav_exec: 'التنفيذ', nav_delais: 'الآجال', loading: 'جارٍ التحميل…',
  pa_sub: 'الإجراء واللجنة والرزنامة محسوبة بالقواعد؛ القرار للمشتري العمومي.',
  pa_empty: 'حدّدوا الموضوع والصنف والكلفة التقديرية: يظهر هنا الإجراء واللجنة والرزنامة.',
  pa_create: 'إنشاء الملف', pa_created: 'تم إنشاء الملف {r} في «مبرمج». يبقى تاريخ النشر وقتيا إلى حين تأكيده.',
  pa_amount: 'الكلفة التقديرية', pa_range: 'مجال الفصل 50', pa_in: 'داخل المجال {a} – {b} د', pa_above: 'فوق السقف {b} د', pa_below: 'دون الحدّ الأدنى {a} د',
  pa_law: 'نص الفصل 50', pa_cal: 'الرزنامة التقديرية', pa_mods: 'النماذج الجاهزة للمرحلة الموالية',
  mod_convocation: 'استدعاء اللجنة', mod_prorogation: 'طلب التمديد', mod_relance_evaluation: 'تذكير لجنة التقييم',
  dg_sub2: '{n} ملفات للمعالجة بتاريخ {d}', dg_all: 'كل الأسباب', dg_today: 'اليوم', dg_by: 'قبل {d}', dg_none_k: 'لا يوجد ملف لهذا السبب.',
  ref_sub2: 'كل أجل تحتسبه المنظومة، مع الحدث المنشئ وطريقة الحساب والسند.', ref_filter: 'تصفية الآجال…', ref_none: 'لا يوجد أجل مطابق.',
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

/** Category of a deadline as the design system shows it: legal/contractual navy, internal orange. */
export const CatTag = ({ c }) => { const { t } = useApp(); return <span className={`tag ${c === 'interne' ? 'int' : 'legal'}`}>{t(`cat_${c}`)}</span>; };

export const inputStyle = { font: 'inherit', padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6, background: 'var(--surface)', color: 'var(--ink)' };
