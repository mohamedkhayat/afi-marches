// Shared helpers: translations, formats, API calls, icons, the app context.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onLive } from './live.js';
import { I18N } from './i18n.js';
import { V3 } from './i18n-v3.js';
import { UI } from './i18n-ui.js';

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
  dg_sub2: '{n} dossiers à traiter au {d}', dg_docx: 'Synthèse pour la DG (.docx)', dg_all: 'Tous les motifs', dg_today: 'aujourd’hui', dg_by: 'avant le {d}', dg_none_k: 'Aucun dossier pour ce motif.',
  ref_sub2: 'Chaque délai calculé par l’application, avec son déclencheur, sa méthode et son fondement.', ref_filter: 'Filtrer les délais…', ref_none: 'Aucun délai ne correspond.',
  ne_title: 'Prochaine étape', ne_done: 'Le marché est signé : le suivi passe à l’exécution.', ne_record: 'Enregistrer', ne_decision: 'Décision de la commission',
  dk_dossier_complet: 'Dossier complet reçu par la commission de contrôle', dk_cm_date: 'Avis de la commission de contrôle', dk_signature: 'Signature du marché',
  ne_tunepsInsertion: 'Publication de l’avis sur TUNEPS : le dossier passe en Publication.',
  ne_opening: 'Séance d’ouverture des plis (le PV fait foi) : démarre J60, J90 et J120.',
  ne_eval_sent: 'Envoi à la commission d’évaluation : le dossier passe en Évaluation, rapport attendu sous 15 j.',
  ne_eval_received: 'Date de réception du rapport signé : le dossier passe en Contrôle.',
  ne_dossier_complet: 'Date à laquelle la commission a reçu un dossier complet : l’avis est dû sous 20 j (art. 72).',
  ne_cm_date: 'Avis de la commission : s’il est favorable, le dossier passe en Signature.',
  ne_signature: 'Signature du marché par les deux parties : le dossier passe en Exécution.',
  dec_approuvé: 'Avis favorable', 'dec_approuvé avec réserves': 'Avis favorable avec réserves', dec_ajourné: 'Ajourné (compléments demandés)', dec_refusé: 'Avis défavorable',
  docs_title: 'Documents et brouillons', docs_none: 'Aucun document pour l’instant. Les PV, rapports et brouillons de lettres apparaîtront ici avec le module documents (workstream B).',
  pl_tl: 'Chronologie des lignes', pl_tl_all: 'tous', pl_tl_state: 'État', pl_tl_late: 'glissement > 30 j', pl_tl_soon: 'glissement', pl_tl_ok: 'à l’heure', pl_tl_wait: 'non lancée',
  pl_tl_real: 'réel', pl_tl_legend: 'Carrés gris : jalons prévus au plan · ronds bleus : dates réelles du dossier · trait rouge : aujourd’hui.',
  pl_rev_counts: '+{a} ajoutée(s), {c} modifiée(s), −{d} retirée(s)',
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
  dg_sub2: '{n} ملفات للمعالجة بتاريخ {d}', dg_docx: 'ملخّص للإدارة العامة (.docx)', dg_all: 'كل الأسباب', dg_today: 'اليوم', dg_by: 'قبل {d}', dg_none_k: 'لا يوجد ملف لهذا السبب.',
  ref_sub2: 'كل أجل تحتسبه المنظومة، مع الحدث المنشئ وطريقة الحساب والسند.', ref_filter: 'تصفية الآجال…', ref_none: 'لا يوجد أجل مطابق.',
  ne_title: 'المرحلة الموالية', ne_done: 'تم إمضاء الصفقة: تنتقل المتابعة إلى التنفيذ.', ne_record: 'تسجيل', ne_decision: 'قرار اللجنة',
  dk_dossier_complet: 'استلام لجنة المراقبة لملف كامل', dk_cm_date: 'رأي لجنة المراقبة', dk_signature: 'إمضاء الصفقة',
  ne_tunepsInsertion: 'نشر الإعلان على تونيبس: ينتقل الملف إلى النشر.',
  ne_opening: 'جلسة فتح العروض (المحضر هو المرجع): تنطلق آجال 60 و90 و120 يوما.',
  ne_eval_sent: 'الإحالة على لجنة التقييم: ينتقل الملف إلى التقييم، والتقرير منتظر في أجل 15 يوما.',
  ne_eval_received: 'تاريخ استلام التقرير الممضى: ينتقل الملف إلى الرقابة.',
  ne_dossier_complet: 'تاريخ استلام اللجنة لملف كامل: الرأي مستوجب في أجل 20 يوما (الفصل 72).',
  ne_cm_date: 'رأي اللجنة: إن كان إيجابيا ينتقل الملف إلى الإمضاء.',
  ne_signature: 'إمضاء الصفقة من الطرفين: ينتقل الملف إلى التنفيذ.',
  dec_approuvé: 'رأي إيجابي', 'dec_approuvé avec réserves': 'رأي إيجابي مع تحفظات', dec_ajourné: 'تأجيل (طلب وثائق إضافية)', dec_refusé: 'رأي سلبي',
  docs_title: 'الوثائق والمسودات', docs_none: 'لا توجد وثائق حاليا. ستظهر هنا المحاضر والتقارير ومسودات الرسائل مع وحدة الوثائق (الفريق ب).',
  pl_tl: 'التسلسل الزمني للأسطر', pl_tl_all: 'الكل', pl_tl_state: 'الحالة', pl_tl_late: 'تأخير > 30 يوما', pl_tl_soon: 'تأخير', pl_tl_ok: 'في الموعد', pl_tl_wait: 'لم تنطلق',
  pl_tl_real: 'فعلي', pl_tl_legend: 'مربعات رمادية: المراحل المبرمجة · دوائر زرقاء: التواريخ الفعلية للملف · خط أحمر: اليوم.',
  pl_rev_counts: '+{a} مضافة، {c} معدلة، −{d} محذوفة',
});

Object.assign(I18N.fr, V3.fr);
Object.assign(I18N.ar, V3.ar);
Object.assign(I18N.fr, UI.fr);
Object.assign(I18N.ar, UI.ar);

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const translate = (lang, k, v = {}) => (I18N[lang][k] ?? I18N.fr[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
export const fmtAmt = a => (a == null ? '—' : a.toFixed(a < 1 ? 3 : 1).replace('.', ','));
export const dmy = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export const ddmm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const nf = n => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
export const pc = n => String(n).replace('.', ',');
export const squash = x => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s/.\-'’]/g, '');

/** fetch JSON; body given → POST, or `method` (JSON or FormData). Throws with the server's message. */
export async function api(path, body, method = 'POST') {
  const init = body === undefined ? {} : body instanceof FormData ? { method, body }
    : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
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
    <div key={i} className={`stp ${s.c || ''}`}><i /><b>{t(s.k)}</b><span>{s.d}</span>
      {s.e && <span className={`est${s.late ? ' late' : ''}${s.warn ? ' warn' : ''}`} title={s.title}>≈ {s.e}</span>}</div>))}</div>;
}

export const Crumb = ({ children }) => {
  const { t } = useApp();
  return <div className="crumb"><a href="#portefeuille">{t('nav_plan')}</a>{[].concat(children).map((c, i) => <span key={i} style={{ display: 'contents' }}><Icon name="chev" />{c}</span>)}</div>;
};

/** Category of a deadline as the design system shows it: legal/contractual navy, internal orange. */
export const CatTag = ({ c }) => { const { t } = useApp(); return <span className={`tag ${c === 'interne' ? 'int' : 'legal'}`}>{t(`cat_${c}`)}</span>; };

export const inputStyle = { font: 'inherit', padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6, background: 'var(--surface)', color: 'var(--ink)' };

/** GET a URL, refetch on live events; returns { data, error, reload }. */
export function useFetch(url, { live = true } = {}) {
  const [state, setState] = useState({ data: null, error: null });
  const reload = useCallback(() => (url ? api(url).then(data => setState({ data, error: null })).catch(e => setState(s => ({ ...s, error: e.message }))) : Promise.resolve()), [url]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => (live ? onLive(() => { reload(); }) : undefined), [reload, live]);
  return { ...state, reload };
}

export const mdt = a => (a == null ? '—' : (a / 1e6).toLocaleString('fr-FR', { minimumFractionDigits: a < 1e6 ? 3 : 1, maximumFractionDigits: a < 1e6 ? 3 : 1 }));
