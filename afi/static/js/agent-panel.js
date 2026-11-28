// Assistant marchés: the docked agent panel (DESIGN.md « Agent Panel and Edit Cards »).
// Colours come from the host page's tokens (--surface, --ink…), so light, dark, FR and AR follow the app.
// Every text from the user, the model or a document is set with textContent, never parsed as HTML.

const labels = {
  fr: {
    title:'Assistant marchés', sees:"L'assistant voit", global:'Tout le portefeuille', docsPill:'Documents',
    send:'Envoyer', placeholder:"Demander à l'assistant, ou dicter en derja…", kbd:'Entrée pour envoyer · Maj+Entrée : nouvelle ligne',
    attach:'Joindre', record:'Dicter', stop:'Arrêter', recording:'Écoute…', recLang:'transcription locale', transcript:'Transcription à vérifier avant envoi.',
    new:'Nouvelle conversation', busy:'Traitement en cours…', error:'Opération impossible', you:'Vous', agent:'Assistant',
    thinking:"L'assistant consulte les règles et les documents…",
    model:{ready:'Modèle local · prêt', busy:'Modèle local · GPU occupé', unconfigured:'Modèle local · non configuré', unreachable:'Modèle local · injoignable', unknown:'Modèle local'},
    down:{missing_api_key:"Le modèle local n'est pas configuré sur ce poste.", gpu_busy:'Le GPU partagé est occupé (autre projet ou entraînement).',
      default:'Le modèle local ne répond pas pour le moment.'},
    downHint:'Les calculs, les documents et les brouillons restent disponibles.',
    welcome:'Je prépare, vérifie et explique les marchés publics de l’AFI.',
    welcomeSub:'Chaque chiffre vient des règles de l’application ou d’un document cité. Rien n’est envoyé, signé ou attribué sans vous.',
    tryThis:'Essayez', outOfScope:'Hors périmètre', toSpecify:'À préciser', team:'Assistants spécialisés',
    steps:"Étapes de l'assistant", rawData:'Données brutes', reused:'Résultats réutilisés', toolOk:'fait', toolMissing:'à compléter',
    toolPending:'en préparation (workstream A)', toolDown:'indisponible',
    officialText:'Texte officiel copié du décret 2014-1039', readArticle:"Lire l'article", hideArticle:"Masquer l'article", articles:'Articles proches',
    resources:'Documents et brouillons', toReview:'à vérifier', documents:'Documents du dossier', noDocuments:'Aucun document. Glissez un fichier ici ou utilisez « Joindre ».',
    useDoc:'Utiliser', extract:'Extraire les dates', ocr_unavailable:'OCR indisponible', proposals:'Valeurs à vérifier', noProposals:'Aucune valeur proposée.',
    accept:'Confirmer', correct:'Corriger', refuse:'Refuser', regenerate:'Régénérer', save:'Enregistrer', cancel:'Annuler',
    value:'Valeur', reason:'Motif (facultatif)', dateFormat:'AAAA-MM-JJ', page:'p.', wholeDocument:'document',
    drafts:'Brouillons', create:'Préparer', validate:'Valider', unresolved:'À compléter', rewrite:'Reformuler', instruction:'Quelle modification ?',
    propose:'Proposer', docx:'Word', pdf:'PDF', slotsLeft:'{n} champ(s) à compléter', draftEdit:'Brouillon',
    dropTitle:'Déposer les fichiers ici', dropSub:"Ils restent sur le serveur de l'AFI.", needDossier:'Choisissez un dossier avant de joindre un document.',
    footer:'Les propositions attendent votre validation.', remove:'Retirer', close:'Fermer',
    attendus:'Documents attendus à cette phase', noAttendus:'Aucun document attendu à cette phase.', aProduire:'à produire',
    brouillon:'brouillon', valide:'validé', mentions:'Mentions obligatoires', checkMentions:'Vérifier les mentions',
    presente:'présente', aCompleter:'à compléter', absente:'absente', mentionsNote:'Vérification par le code sur le texte du projet ; relisez-le avant de valider.',
    tuneps:'À saisir dans TUNEPS', copy:'Copier', copied:'Copié', coverMail:"Préparer le courriel d'accompagnement",
    mail:'Courriel', toRoles:'Destinataires', ccRoles:'Copie', attachments:'Pièce jointe', subject:'Objet',
    validateMail:'Valider le courriel', openMail:'Ouvrir dans ma messagerie', eml:'Télécharger (.eml)', copyMail:'Copier le texte',
    mailNote:"L'application n'envoie rien : vous envoyez le courriel depuis votre propre messagerie.",
  },
  ar: {
    title:'مساعد الصفقات العمومية', sees:'يطّلع المساعد على', global:'كل الملفات', docsPill:'الوثائق',
    send:'إرسال', placeholder:'اسأل المساعد أو أملِ سؤالك بالدارجة…', kbd:'Entrée للإرسال',
    attach:'إرفاق', record:'إملاء', stop:'إيقاف', recording:'جارٍ الاستماع…', recLang:'نسخ محلي', transcript:'تحقّق من النص قبل الإرسال.',
    new:'محادثة جديدة', busy:'جار المعالجة…', error:'تعذرت العملية', you:'أنت', agent:'المساعد',
    thinking:'يطّلع المساعد على القواعد والوثائق…',
    model:{ready:'النموذج المحلي · جاهز', busy:'النموذج المحلي · المعالج مشغول', unconfigured:'النموذج المحلي · غير مهيأ', unreachable:'النموذج المحلي · لا يستجيب', unknown:'النموذج المحلي'},
    down:{missing_api_key:'النموذج المحلي غير مهيأ على هذا الجهاز.', gpu_busy:'المعالج المشترك مشغول حاليا.', default:'النموذج المحلي لا يستجيب حاليا.'},
    downHint:'الحسابات والوثائق والمسودات تبقى متاحة.',
    welcome:'أُعِدّ الصفقات العمومية للوكالة وأتثبت منها وأشرحها.',
    welcomeSub:'كل رقم مصدره قواعد التطبيق أو وثيقة مستشهد بها. لا يُرسل شيء ولا يُمضى ولا يُسند دون موافقتك.',
    tryThis:'جرّب', outOfScope:'خارج النطاق', toSpecify:'يجب التدقيق', team:'المساعدون المختصون',
    steps:'خطوات المساعد', rawData:'البيانات الخام', reused:'نتائج سابقة', toolOk:'تم', toolMissing:'ينقصه معطى',
    toolPending:'قيد الإعداد', toolDown:'غير متاح',
    officialText:'نص رسمي منقول من الأمر 2014-1039', readArticle:'قراءة الفصل', hideArticle:'إخفاء الفصل', articles:'فصول قريبة',
    resources:'الوثائق والمسودات', toReview:'للتحقق', documents:'وثائق الملف', noDocuments:'لا توجد وثائق. اسحب ملفا هنا أو استعمل « إرفاق ».',
    useDoc:'استعمال', extract:'استخراج التواريخ', ocr_unavailable:'التعرف الضوئي غير متاح', proposals:'قيم للتحقق', noProposals:'لا توجد قيم مقترحة.',
    accept:'تأكيد', correct:'تصحيح', refuse:'رفض', regenerate:'إعادة الاستخراج', save:'حفظ', cancel:'إلغاء',
    value:'القيمة', reason:'السبب (اختياري)', dateFormat:'سنة-شهر-يوم', page:'ص.', wholeDocument:'الوثيقة',
    drafts:'المسودات', create:'إعداد', validate:'مصادقة', unresolved:'يجب إكماله', rewrite:'إعادة الصياغة', instruction:'ما التعديل المطلوب؟',
    propose:'اقتراح', docx:'Word', pdf:'PDF', slotsLeft:'{n} خانة يجب إكمالها', draftEdit:'مسودة',
    dropTitle:'أفلت الملفات هنا', dropSub:'تبقى على خادم الوكالة.', needDossier:'اختر ملفا قبل إرفاق وثيقة.',
    footer:'المقترحات في انتظار مصادقتك.', remove:'إزالة', close:'إغلاق',
    attendus:'الوثائق المنتظرة في هذه المرحلة', noAttendus:'لا توجد وثائق منتظرة في هذه المرحلة.', aProduire:'يجب إعدادها',
    brouillon:'مسودة', valide:'مصادق عليها', mentions:'البيانات الوجوبية', checkMentions:'التحقق من البيانات',
    presente:'موجودة', aCompleter:'يجب إكمالها', absente:'غائبة', mentionsNote:'تحقق آلي على نص المشروع؛ راجعه قبل المصادقة.',
    tuneps:'للإدخال في تونيبس', copy:'نسخ', copied:'تم النسخ', coverMail:'إعداد البريد المرافق',
    mail:'بريد إلكتروني', toRoles:'المرسل إليهم', ccRoles:'نسخة', attachments:'مرفق', subject:'الموضوع',
    validateMail:'المصادقة على البريد', openMail:'فتح في بريدي', eml:'تحميل (.eml)', copyMail:'نسخ النص',
    mailNote:'لا يرسل التطبيق شيئا: ترسل البريد من بريدك الخاص.',
  }
};

// Grid questions (tests/grille/questions.jsonl, data/tests/legal_qa.jsonl); the AR execution and DG lines await B's human check.
const suggestions = {
  fr: {global:["L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché.",
               'Quelle est la durée de validité des offres ?',
               'Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation.',
               'Présente les marchés les plus critiques et prépare une synthèse pour la Direction Générale.'],
       dossier:['Où en est ce dossier ?', 'Quelles sont les prochaines étapes de ce dossier ?', 'Prépare la lettre de prorogation.']},
  ar: {global:['تريد الوكالة اقتناء 50 حاسوبا بمبلغ 150 ألف دينار. ما هي الإجراءات؟',
               'كيف تحدد مدة صلوحية العروض؟',
               'نسبة الإنجاز 40 % بينما انقضى 65 % من الأجل التعاقدي. حلّل الوضعية.',
               'اعرض الصفقات الأكثر حرجا وأعدّ ملخصا للإدارة العامة.'],
       dossier:['أين وصل هذا الملف؟', 'ما هي الخطوات القادمة لهذا الملف؟', 'أعدّ رسالة التمديد.']}
};

const tools = {
  compute:['Calcul des échéances','حساب الآجال'], check_procedure:['Vérification de la procédure (art. 50)','التثبت من الإجراء (الفصل 50)'],
  prepare:['Préparation de la passation','إعداد الإبرام'], analyse:["Analyse d'exécution",'تحليل التنفيذ'],
  critical:['Classement des marchés critiques','ترتيب الصفقات الحرجة'], score_offers:['Notation des offres','تنقيط العروض'],
  'legal.answer':['Bibliothèque juridique','المكتبة القانونية'], extract:['Extraction des dates','استخراج التواريخ'],
  draft:['Brouillon depuis un modèle','مسودة من نموذج'], check_pieces:['Contrôle des pièces (art. 29 et 30)','مراقبة الوثائق (الفصلان 29 و30)'],
  extract_criteria:['Extraction des critères','استخراج المعايير'], extract_offers:['Lecture des offres','قراءة العروض'],
  toc:['Sommaire du décret','فهرس الأمر'], open_articles:["Lecture d'articles",'قراءة الفصول'], correct_date:["Correction d'une date",'تصحيح تاريخ'],
};

const modeles = {
  prorogation:['Lettre de prorogation','رسالة تمديد صلوحية العروض'], convocation:['Convocation de la commission','استدعاء اللجنة'],
  relance_evaluation:["Relance du rapport d'évaluation",'تذكير بتقرير التقييم'], synthese_dg:['Synthèse pour la DG','ملخص للإدارة العامة'],
  cahier_des_charges:['Cahier des charges','كراس الشروط'], avis_appel_offres:["Avis d'appel d'offres",'إعلان طلب العروض'],
};
const MENTION_TAG = {'présente':['presente','tag ok'], 'à compléter':['aCompleter','tag soon'], 'absente':['absente','tag late']};
const STATUS_TAG = {'à produire':['aProduire','tag late'], 'brouillon':['brouillon','tag soon'], 'validé':['valide','tag ok']};

const fieldNames = {
  fr:{opening:'Ouverture des offres',eval_sent:'Envoi pour évaluation',eval_received:"Réception du rapport d'évaluation"},
  ar:{opening:'فتح العروض',eval_sent:'الإحالة على التقييم',eval_received:'استلام تقرير التقييم'}
};
const missingNames = {
  fr:{amount_ttc:'Montant estimé TTC', category:'Catégorie (fournitures, services, travaux, études)', object:'Objet du besoin',
      dossier:'Dossier', document_id:'Document', urgent:'Urgence', start:'Date de démarrage', duration_days:'Délai contractuel',
      financement:'Source de financement', debut_souhaite:'Début souhaité des prestations',
      zone:'Zone ou région', superficie:'Superficie', budget:'Budget ou prix', activite:'Activité prévue', delai:'Délai souhaité'},
  ar:{amount_ttc:'المبلغ التقديري باعتبار الأداءات', category:'الصنف', object:'موضوع الحاجة', dossier:'الملف', document_id:'الوثيقة',
      urgent:'التأكد', start:'تاريخ الانطلاق', duration_days:'الأجل التعاقدي',
      financement:'مصدر التمويل', debut_souhaite:'تاريخ الانطلاق المرغوب',
      zone:'المنطقة أو الولاية', superficie:'المساحة', budget:'الميزانية أو السعر', activite:'النشاط المزمع', delai:'الأجل المرغوب'}
};
const states = {
  fr:{pending:'À confirmer',accepted:'Confirmée',corrected:'Corrigée',refused:'Refusée',regenerated:'Remplacée'},
  ar:{pending:'في انتظار التأكيد',accepted:'مؤكدة',corrected:'مصححة',refused:'مرفوضة',regenerated:'مستبدلة'}
};

// Static, trusted icon paths (lucide-style, 24px grid).
const icons = {
  mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  clip:'<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  send:'<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>',
  file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/>',
  folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>', check:'<path d="M20 6 9 17l-5-5"/>', alert:'<path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="10"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  spark:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
};

function icon(name) {
  const span = document.createElement('span');
  span.className = 'i';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  return span;
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined && text !== null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function inline(parent, text) {
  for (const part of String(text).split(/(\*\*[^*]+\*\*)/g)) {
    if (/^\*\*[^*]+\*\*$/.test(part)) parent.append(node('strong', part.slice(2, -2)));
    else if (part) parent.append(document.createTextNode(part));
  }
  return parent;
}

function cellText(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function tableFrom(rows) {
  if (!rows.length) return null;
  const wrapper = node('div', undefined, 'tbl');
  const table = node('table');
  const head = node('thead'); const heading = node('tr');
  rows[0].forEach(cell => { const th = node('th'); th.scope = 'col'; inline(th, cellText(cell)); heading.append(th); });
  head.append(heading); table.append(head);
  const body = node('tbody');
  for (const values of rows.slice(1)) {
    const row = node('tr');
    values.forEach(value => { const td = node('td'); td.dir = 'auto'; inline(td, cellText(value)); row.append(td); });
    body.append(row);
  }
  table.append(body); wrapper.append(table);
  return wrapper;
}

function markdownTable(lines) {
  const rows = lines.filter(line => !/^[\s|:\-]+$/.test(line))
    .map(line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));
  return tableFrom(rows);
}

function structuredTable(content) {
  if (typeof content === 'string') return markdownTable(content.split('\n').map(l => l.trim()).filter(l => l.startsWith('|')));
  if (!Array.isArray(content) || !content.length) return null;
  if (Array.isArray(content[0])) return tableFrom(content);
  if (typeof content[0] === 'object') {
    const keys = [...new Set(content.flatMap(row => Object.keys(row || {})))];
    return tableFrom([keys, ...content.map(row => keys.map(key => row?.[key]))]);
  }
  return tableFrom([[''], ...content.map(value => [value])]);
}

// A small Markdown subset for model narratives: paragraphs, **bold**, lists, headings and pipe tables.
function rich(text) {
  const root = node('div', undefined, 'rich');
  const lines = String(text || '').split('\n');
  let i = 0;
  const collect = (test) => { const out = []; while (i < lines.length && test(lines[i].trim())) out.push(lines[i++].trim()); return out; };
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    if (line.startsWith('|')) { const t = markdownTable(collect(l => l.startsWith('|'))); if (t) root.append(t); continue; }
    if (/^[-*•]\s+/.test(line)) {
      const list = node('ul');
      for (const item of collect(l => /^[-*•]\s+/.test(l))) { const li = node('li'); li.dir = 'auto'; list.append(inline(li, item.replace(/^[-*•]\s+/, ''))); }
      root.append(list); continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      const list = node('ol'); list.start = parseInt(line, 10) || 1;
      for (const item of collect(l => /^\d+[.)]\s+/.test(l))) { const li = node('li'); li.dir = 'auto'; list.append(inline(li, item.replace(/^\d+[.)]\s+/, ''))); }
      root.append(list); continue;
    }
    if (/^#{1,4}\s+/.test(line)) { root.append(inline(node('h4'), line.replace(/^#+\s+/, ''))); i++; continue; }
    const paragraph = node('p'); paragraph.dir = 'auto'; root.append(inline(paragraph, line)); i++;
  }
  return root;
}

function articleLabel(id, lang) {
  const match = /art(\d+)(?:@([\d-]+))?/.exec(id || '');
  if (!match) return id;
  if (lang === 'ar') return 'الفصل ' + match[1] + (match[2] ? ' (' + match[2] + ')' : '');
  return 'Art. ' + match[1] + (match[2] ? ' (déc. ' + match[2] + ')' : '');
}

function humanise(key) {
  const text = String(key).replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const STYLE = `
:host{display:block;height:100%;min-height:0;font:13.5px/1.55 'IBM Plex Sans','IBM Plex Sans Arabic',Arial,sans-serif;color:var(--ink,#0F2A40);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
.panel{container-type:inline-size;position:relative;height:100%;display:flex;flex-direction:column;background:var(--surface,#fff);border:1px solid var(--line,#D2DDE5);border-radius:10px;overflow:hidden}
.i{display:inline-flex;width:15px;height:15px;flex:none}.i svg{width:100%;height:100%}
button,select,input,textarea{font:inherit;color:inherit}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 13px;border:1px solid var(--line,#D2DDE5);border-radius:7px;background:var(--surface,#fff);cursor:pointer;white-space:nowrap}
.btn:hover{background:var(--sunk,#EFF3F6)}.btn.sm{height:28px;padding:0 10px;border-radius:6px;font-size:12.5px}
.btn.primary{background:var(--primary,#17598B);border-color:var(--primary,#17598B);color:var(--on-primary,#fff)}.btn.primary:hover{background:var(--navy-2,#0F3F66)}
.btn.ghost{border-color:transparent;background:transparent;color:var(--ink-2,#435869)}.btn.ghost:hover{background:var(--sunk,#EFF3F6);color:var(--ink,#0F2A40)}
.btn:disabled{opacity:.5;cursor:wait}
:focus-visible{outline:2px solid var(--blue,#0A6FA9);outline-offset:2px}
.ag-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid var(--hair,#E4EBF0);flex-shrink:0}
.ag-h h2{margin:0;font-size:15px;font-weight:600}
.avatar{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--primary,#17598B);color:var(--on-primary,#fff);font-weight:700;font-size:13px;flex:none}
.model{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-3,#586E7F)}
.model i{width:7px;height:7px;border-radius:50%;background:var(--wait-line,#8A9FAF)}
.model.ready i{background:var(--ok-line,#2F8A4F);box-shadow:0 0 0 3px color-mix(in srgb,var(--ok-line,#2F8A4F) 22%,transparent)}
.model.busy i{background:var(--soon-line,#C29E00)}.model.unreachable i{background:var(--late-line,#E94E1B)}
.ag-h .btn:first-of-type{margin-inline-start:auto}.ag-h .close{padding:0;width:28px}
.ctx{padding:10px 14px;border-bottom:1px solid var(--hair,#E4EBF0);background:var(--sunk,#EFF3F6);flex-shrink:0}
.ctx small{display:block;font-size:12px;color:var(--ink-3,#586E7F);margin-bottom:6px}
.pills{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.pill{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border-radius:6px;background:var(--surface,#fff);border:1px solid var(--line,#D2DDE5);font-size:12px;max-width:100%}
.pill>span:not(.i){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill .i{width:13px;height:13px;color:var(--ink-3,#586E7F)}
.pill.live{border-color:color-mix(in srgb,var(--blue,#0A6FA9) 45%,var(--line,#D2DDE5));color:var(--navy,#17598B)}.pill.live .i{color:var(--blue,#0A6FA9)}
.pill select{border:0;background:transparent;font-size:12px;font-weight:600;color:inherit;max-width:180px;padding:0;cursor:pointer}
.pill .x{border:0;background:transparent;width:20px;height:20px;border-radius:4px;display:grid;place-items:center;cursor:pointer;color:var(--ink-3,#586E7F);padding:0}
.pill .x:hover{background:var(--sunk,#EFF3F6);color:var(--ink,#0F2A40)}.pill .x .i{width:12px;height:12px}
button.pill{cursor:pointer;color:var(--ink-2,#435869)}button.pill:hover{background:var(--sunk,#EFF3F6)}
.count{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:var(--late,#FCE2D7);color:var(--late-t,#AE370E);font-size:11px;font-weight:700}
.msgs{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px;display:flex;flex-direction:column;gap:14px}
.msg{max-width:100%;overflow-wrap:anywhere}
.msg .w{font-size:12px;font-weight:600;color:var(--ink-3,#586E7F);margin-bottom:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.msg.me{align-self:flex-end;max-width:88%;background:var(--accent-bg,#E7F0F7);border-radius:10px;padding:9px 12px;white-space:pre-wrap}
.msg.me .w{color:var(--navy,#17598B)}
.rich p{margin:0 0 8px}.rich p:last-child{margin-bottom:0}.rich ul,.rich ol{margin:4px 0 8px;padding-inline-start:20px}.rich li{margin:2px 0}
.rich h4,.blk h4{margin:10px 0 4px;font-size:13px;font-weight:600}
.tag{display:inline-flex;align-items:center;gap:4px;height:20px;padding:1px 7px;border-radius:99px;font-size:11px;font-weight:600;letter-spacing:.03em;background:var(--wait,#EAF0F4);color:var(--wait-t,#4A5F70)}
.tag.late{background:var(--late,#FCE2D7);color:var(--late-t,#AE370E)}.tag.soon{background:var(--soon,#FFF3AE);color:var(--soon-t,#715800)}.tag.ok{background:var(--ok,#E2EFD9);color:var(--ok-t,#00702B)}
:host-context([lang="ar"]) .tag{letter-spacing:0}
.cites{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.cite{display:inline-flex;align-items:center;gap:4px;height:22px;font-size:12px;font-weight:600;color:var(--navy,#17598B);background:var(--accent-bg,#E7F0F7);border:0;border-radius:4px;padding:0 7px;cursor:pointer}
.cite .i{width:12px;height:12px}.cite[aria-expanded="true"]{outline:1px solid var(--blue,#0A6FA9)}
.quote{margin:8px 0 0;padding:9px 12px;border-inline-start:3px solid var(--navy,#17598B);background:var(--sunk,#EFF3F6);border-radius:0 6px 6px 0;font-size:13px;white-space:pre-wrap;unicode-bidi:plaintext}
:host-context([dir="rtl"]) .quote{border-radius:6px 0 0 6px}
.quote small{display:block;margin-bottom:4px;font-size:11.5px;color:var(--ink-3,#586E7F);white-space:normal}
.notice{display:flex;gap:9px;align-items:flex-start;padding:9px 11px;border-radius:8px;background:var(--wait,#EAF0F4);color:var(--wait-t,#4A5F70);font-size:13px}
.notice .i{margin-top:2px}.notice b{display:block;color:var(--ink,#0F2A40);font-weight:600}
.notice.refused{background:var(--soon,#FFF3AE);color:var(--soon-t,#715800)}
.blk{margin-top:8px}.blk ol,.blk ul{margin:4px 0;padding-inline-start:20px}.blk a.btn{text-decoration:none}
.tbl{overflow:auto;margin:8px 0;border:1px solid var(--line,#D2DDE5);border-radius:6px}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border-bottom:1px solid var(--hair,#E4EBF0);padding:6px 9px;text-align:start;vertical-align:top}
th{font-weight:600;font-size:12px;background:var(--sunk,#EFF3F6);color:var(--ink-2,#435869)}tr:last-child td{border-bottom:0}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:4px 10px;border:1px solid var(--line,#D2DDE5);border-radius:6px;background:var(--surface,#fff);font-size:12.5px;text-align:start;cursor:pointer;color:var(--navy,#17598B)}
.chip:hover{background:var(--accent-bg,#E7F0F7);border-color:color-mix(in srgb,var(--blue,#0A6FA9) 45%,var(--line,#D2DDE5))}
.art{border:1px solid var(--line,#D2DDE5);border-radius:8px;margin-top:8px;overflow:hidden}
.art header{display:flex;align-items:center;gap:6px;padding:7px 10px;font-size:12px;font-weight:600;color:var(--ink-2,#435869);background:var(--sunk,#EFF3F6);border-bottom:1px solid var(--hair,#E4EBF0)}
.art header span:last-child{font-weight:400;color:var(--ink-3,#586E7F);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.art p{margin:0;padding:9px 11px;font-size:13px;white-space:pre-wrap;unicode-bidi:plaintext}
.art .more{margin:0 11px 9px}
details.trace{margin-top:8px;font-size:12.5px;color:var(--ink-2,#435869)}
details.trace>summary{cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--ink-3,#586E7F)}
details.trace ol{list-style:none;margin:6px 0 0;padding:0;border-inline-start:2px solid var(--hair,#E4EBF0)}
details.trace li{display:flex;gap:8px;align-items:center;padding:3px 10px}
details.trace li .tag{margin-inline-start:auto}
details.raw{margin:6px 10px 0}details.raw summary{cursor:pointer;color:var(--ink-3,#586E7F)}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:11.5px/1.5 ui-monospace,Consolas,monospace;background:var(--sunk,#EFF3F6);padding:8px;border-radius:6px;max-height:260px;overflow:auto}
.typing{display:flex;align-items:center;gap:8px;color:var(--ink-3,#586E7F);font-size:12.5px}
.dots{display:inline-flex;gap:3px}.dots i{width:6px;height:6px;border-radius:50%;background:var(--ink-3,#586E7F);animation:blink 1.2s infinite both}
.dots i:nth-child(2){animation-delay:.2s}.dots i:nth-child(3){animation-delay:.4s}
@keyframes blink{0%,80%,100%{opacity:.2}40%{opacity:1}}
.welcome{margin:auto 0;padding:6px 2px}
.welcome .hello{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;margin-bottom:4px}
.welcome .hello .i{width:18px;height:18px;color:var(--blue,#0A6FA9)}
.welcome p{margin:0 0 12px;color:var(--ink-2,#435869);font-size:13px}
.welcome small{display:block;font-size:12px;font-weight:600;color:var(--ink-3,#586E7F);margin-bottom:6px;text-transform:uppercase;letter-spacing:.03em}
:host-context([lang="ar"]) .welcome small{text-transform:none;letter-spacing:0}
.welcome .actions{flex-direction:column;align-items:stretch}.welcome .actions.team{flex-direction:row;align-items:center;margin:0 0 12px}
.res{border-top:1px solid var(--hair,#E4EBF0);flex-shrink:0}
.res>summary{display:flex;align-items:center;gap:8px;padding:10px 14px;font-weight:600;font-size:13px;cursor:pointer;list-style:none}
.res>summary::-webkit-details-marker{display:none}
.res>summary::after{content:'▾';margin-inline-start:auto;color:var(--ink-3,#586E7F)}.res[open]>summary::after{content:'▴'}
.resources{max-height:min(340px,36vh);overflow:auto;padding:0 14px 12px}
.resources h3{margin:12px 0 6px;font-size:12px;font-weight:600;color:var(--ink-3,#586E7F);text-transform:uppercase;letter-spacing:.03em}
:host-context([lang="ar"]) .resources h3{text-transform:none;letter-spacing:0}
.empty{font-size:12.5px;color:var(--ink-3,#586E7F);margin:0}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid var(--hair,#E4EBF0)}
.row:last-child{border-bottom:0}.row .grow{flex:1;min-width:120px;overflow-wrap:anywhere}
.row label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}.row input[type=checkbox]{accent-color:var(--primary,#17598B)}
.value{display:inline-block;font-weight:600;padding:0 4px;border-radius:3px}
.value.pending{border:1.5px dashed var(--late-line,#E94E1B);background:var(--late,#FCE2D7)}
.value.done{border-bottom:1.5px solid var(--ok-line,#2F8A4F)}
.value.struck{color:var(--ink-3,#586E7F);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--late-line,#E94E1B) 60%,transparent)}
.prop{padding:8px 0;border-bottom:1px solid var(--hair,#E4EBF0)}.prop:last-child{border-bottom:0}
.prop .meta{font-size:12px;color:var(--ink-3,#586E7F)}
.prop .quote{margin:6px 0}
.ea{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.edit{margin:8px 0;border:1px solid var(--line,#D2DDE5);border-radius:8px;overflow:hidden;background:var(--surface,#fff)}
.edit .eh{display:flex;align-items:center;gap:6px;padding:7px 10px;font-size:12px;font-weight:600;color:var(--ink-2,#435869);background:var(--sunk,#EFF3F6);border-bottom:1px solid var(--hair,#E4EBF0)}
.edit .eh .tag{margin-inline-start:auto}
.diff{padding:9px 11px;font-size:13px}
.diff del{display:block;color:var(--ink-3,#586E7F);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--late-line,#E94E1B) 60%,transparent);margin-bottom:6px;unicode-bidi:plaintext}
.diff ins{display:block;text-decoration:none;background:color-mix(in srgb,var(--ok,#E2EFD9) 70%,transparent);border-radius:4px;padding:3px 6px;margin:0 -6px;unicode-bidi:plaintext}
.edit .ea{padding:0 10px 10px}
form.inline{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;padding:8px;border-radius:8px;background:var(--sunk,#EFF3F6)}
form.inline input{flex:1;min-width:110px}
input[type=text],input:not([type]),select.field{height:30px;border:1px solid var(--line,#D2DDE5);border-radius:6px;padding:0 8px;background:var(--surface,#fff)}
input:focus,select.field:focus{border-color:var(--blue,#0A6FA9);outline:0;box-shadow:0 0 0 3px var(--sel,rgba(10,111,169,.2))}
details.draft{border:1px solid var(--line,#D2DDE5);border-radius:8px;margin:8px 0;overflow:hidden}
details.draft>summary{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;font-weight:600;font-size:13px;background:var(--sunk,#EFF3F6)}
.band{background:var(--draft-band,#FDF1EC);color:var(--draft-band-text,#9E3209);border-bottom:1px dashed var(--late-line,#E94E1B);padding:4px 10px;font-size:11px;font-weight:700;letter-spacing:.08em}
.slot{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding:8px 10px;border-bottom:1px solid var(--hair,#E4EBF0)}
.slot>span{font-size:12px;font-weight:600;color:var(--ink-2,#435869)}.slot .src{font-size:11.5px;color:var(--ink-3,#586E7F);overflow-wrap:anywhere}
.slot .line{display:flex;gap:6px;flex-wrap:wrap}.slot .line input{flex:1;min-width:140px}
.slot input.todo{border-style:dashed;border-color:var(--late-line,#E94E1B);background:var(--late,#FCE2D7)}
.draft-foot{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px}
.draft-foot a{font-size:12.5px;color:var(--navy,#17598B)}
.studio{padding:8px 10px;border-top:1px solid var(--hair,#E4EBF0);display:grid;gap:6px}
.studio h4{margin:0;font-size:12px;font-weight:700;color:var(--ink-2,#435869)}
.studio ul{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.studio li{display:flex;gap:8px;align-items:center;font-size:12.5px}.studio li .grow{flex:1}
.studio .art{font-size:11px;color:var(--ink-3,#586E7F)}.studio .note{font-size:11.5px;color:var(--ink-3,#586E7F);margin:0}
.studio .kv{display:flex;gap:8px;align-items:center;font-size:12.5px}.studio .kv b{min-width:120px;font-weight:600}
.studio .kv code{flex:1;font:inherit;background:var(--sunk,#EFF3F6);padding:2px 6px;border-radius:4px;overflow-wrap:anywhere}
.mail{border:1px solid var(--line,#D2DDE5);border-radius:8px;padding:8px 10px;display:grid;gap:6px;background:var(--paper,#fff)}
.mail input,.mail textarea{width:100%;box-sizing:border-box;font:inherit;font-size:12.5px;border:1px solid var(--line,#D2DDE5);border-radius:6px;padding:6px}
.mail textarea{min-height:120px;resize:vertical}.mail .meta{font-size:12px;color:var(--ink-2,#435869)}
.mail .acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.mail .acts a{font-size:12.5px;color:var(--navy,#17598B)}
.attendu{display:flex;gap:8px;align-items:center;padding:5px 0;font-size:12.5px;border-bottom:1px solid var(--hair,#E4EBF0)}
.attendu .grow{flex:1;display:grid;gap:1px;min-width:0}.attendu .src{font-size:11px;color:var(--ink-3,#586E7F)}.attendu .tag{white-space:nowrap}
.new-draft{display:flex;gap:6px;flex-wrap:wrap}.new-draft select{flex:1;min-width:160px}
.rec{display:none;align-items:center;gap:8px;padding:8px 14px;font-size:12.5px;color:var(--late-t,#AE370E);border-top:1px solid var(--hair,#E4EBF0);background:var(--late,#FCE2D7);flex-shrink:0}
.rec.on{display:flex}.rec .pulse{width:8px;height:8px;border-radius:50%;background:var(--late-line,#E94E1B);animation:pulse 1s ease-in-out infinite}
.rec .lang{margin-inline-start:auto;color:var(--ink-2,#435869);font-size:12px}
@keyframes pulse{50%{opacity:.25}}
.status{margin:0;padding:6px 14px;font-size:12.5px;color:var(--late-t,#AE370E);white-space:pre-wrap;flex-shrink:0}.status:empty{display:none}
.status.info{color:var(--ink-3,#586E7F)}
.comp{border-top:1px solid var(--hair,#E4EBF0);padding:10px 14px 12px;flex-shrink:0}
.comp textarea{display:block;width:100%;resize:none;border:1px solid var(--line,#D2DDE5);border-radius:8px;padding:9px 11px;background:var(--surface,#fff);min-height:62px;max-height:180px;font-size:13.5px;line-height:1.45;outline:0}
.comp textarea:focus{border-color:var(--blue,#0A6FA9);box-shadow:0 0 0 3px var(--sel,rgba(10,111,169,.2))}
.comp .bar{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}
.comp .hint{font-size:11.5px;color:var(--ink-3,#586E7F)}.comp .sp{flex:1}
.mic[aria-pressed="true"]{background:var(--late-line,#E94E1B);border-color:var(--late-line,#E94E1B);color:#fff}
.foot{font-size:11.5px;color:var(--ink-3,#586E7F);margin-top:6px}
.drop{position:absolute;inset:0;z-index:10;display:none;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:color-mix(in srgb,var(--accent-bg,#E7F0F7) 92%,transparent);border:2px dashed var(--blue,#0A6FA9);border-radius:10px;font-weight:600;color:var(--navy,#17598B)}
.drop small{font-weight:400;color:var(--ink-2,#435869)}.panel.dragging .drop{display:flex}
@container (max-width:560px){.comp .hint{display:none}}
@media (prefers-reduced-motion:reduce){.dots i,.rec .pulse{animation:none}}
`;

export class AgentPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this.conversationId = null;
    this.context = null;
    this.selectedDocuments = new Map();
    this.busy = false;
    this.resourcesOpen = false;
    this.modelState = {status:'unknown'};
    this.documents = [];
    this.assistants = {};
  }

  get language() { return document.documentElement.lang?.startsWith('ar') ? 'ar' : 'fr'; }
  get t() { return labels[this.language]; }
  get li() { return this.language === 'ar' ? 1 : 0; }

  connectedCallback() {
    this.build();
    this.loadPortfolio();
    this.loadStatus();
    this.loadAssistants();
    this.observer = new MutationObserver(() => this.build());
    this.observer.observe(document.documentElement, {attributes:true, attributeFilter:['lang','dir']});
  }

  disconnectedCallback() { this.observer?.disconnect(); }

  async api(path, options = {}) {
    const response = await fetch(path, options);
    let body = {};
    try { body = await response.json(); } catch { /* empty or non-JSON body */ }
    if (!response.ok) throw new Error(body.detail || this.t.error);
    return body;
  }

  post(path, body) {
    return this.api(path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  }

  async action(callback) {
    if (this.busy) return;
    this.busy = true;
    this.setStatus('');
    this.setDisabled(true);
    try { await callback(); }
    catch (error) { this.setStatus(String(error.message || this.t.error)); }
    finally { this.busy = false; this.setDisabled(false); }
  }

  setStatus(text, info=false) {
    if (!this.status) return;
    this.status.textContent = text;
    this.status.className = info ? 'status info' : 'status';
  }

  setDisabled(disabled) {
    this.shadowRoot.querySelectorAll('button,select,input,textarea').forEach(element => {
      if (element.classList.contains('mic') && this.recorder?.state === 'recording') return;
      if (element.type === 'file') return;  // « Joindre » opens it while busy: a disabled file input ignores click()
      element.disabled = disabled;
    });
  }

  button(text, handler, className='btn sm', iconName) {
    const button = node('button', undefined, className);
    button.type = 'button';
    if (iconName) button.append(icon(iconName));
    if (text) button.append(node('span', text));
    button.addEventListener('click', () => this.action(handler));
    return button;
  }

  async loadPortfolio() {
    try { const data = await this.api('/api/portfolio'); this.portfolio = data.items; this.fillOptions(); }
    catch (error) { this.setStatus(error.message); }
  }

  async loadAssistants() {
    try {
      const list = await this.api('/api/assistants');
      this.assistants = Object.fromEntries(list.map(entry => [entry.id, entry]));
      if (this.titleNode) this.titleNode.textContent = this.personaName();
      if (this.avatarNode) this.avatarNode.textContent = this.persona?.avatar || 'A';
      if (this.messages?.querySelector('.welcome')) this.showWelcome();
    } catch { this.assistants = {}; }
  }

  get persona() { return this.assistants.marches?.persona || null; }

  personaName() {
    const persona = this.persona;
    return persona ? (this.language === 'ar' ? persona.name_ar : persona.name_fr) : this.t.agent;
  }

  assistantName(id) {
    // « Amine · Assistant passation des marchés »: the persona answers, the specialist says which part of him did
    const entry = this.assistants[id];
    const specialist = entry && entry.parent ? (this.language === 'ar' ? entry.name_ar : entry.name_fr) : '';
    return specialist ? `${this.personaName()} · ${specialist}` : this.personaName();
  }

  async loadStatus() {
    try { this.modelState = await this.api('/api/agent/status'); }
    catch { this.modelState = {status:'unknown'}; }
    this.paintStatus();
  }

  paintStatus() {
    if (!this.modelBadge) return;
    const state = this.modelState.status || 'unknown';
    this.modelBadge.className = 'model ' + state;
    this.modelBadge.lastChild.textContent = this.t.model[state] || this.t.model.unknown;
    this.modelBadge.title = this.modelState.model ? this.modelState.model : '';
  }

  async setDossier(ref) {
    this.context = ref || null; this.conversationId = null; this.selectedDocuments.clear();
    this.messages.replaceChildren();
    this.fillOptions(); this.paintPills(); this.showWelcome();
    await this.loadResources();
  }

  build() {
    const oldMessages = this.messages;
    const oldQuestion = this.question?.value || '';
    this.resourcesOpen = this.resourcesPanel?.open || false;
    this.shadowRoot.replaceChildren();
    const style = node('style'); style.textContent = STYLE;
    this.shadowRoot.append(style);

    const panel = node('section', undefined, 'panel');
    panel.dir = this.language === 'ar' ? 'rtl' : 'ltr';
    panel.setAttribute('aria-label', this.t.title);
    this.panel = panel;
    for (const type of ['dragenter','dragover']) panel.addEventListener(type, event => {
      if (!event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault(); panel.classList.add('dragging');
    });
    panel.addEventListener('dragleave', event => { if (!panel.contains(event.relatedTarget)) panel.classList.remove('dragging'); });
    panel.addEventListener('drop', event => {
      event.preventDefault(); panel.classList.remove('dragging');
      const file = event.dataTransfer.files[0]; if (file) this.action(() => this.upload(file));
    });

    const header = node('header', undefined, 'ag-h');
    this.modelBadge = node('span', undefined, 'model');
    this.modelBadge.append(node('i'), node('span', ''));
    this.avatarNode = node('span', this.persona?.avatar || 'A', 'avatar');
    this.avatarNode.setAttribute('aria-hidden', 'true');
    this.titleNode = node('h2', this.persona ? this.personaName() : this.t.title);
    header.append(this.avatarNode, this.titleNode, this.modelBadge,
      this.button(this.t.new, async () => { this.conversationId = null; this.messages.replaceChildren(); this.showWelcome(); }, 'btn sm ghost', 'plus'));
    if (this.hasAttribute('closable')) {
      const close = node('button', undefined, 'btn sm ghost close'); close.type = 'button';
      close.setAttribute('aria-label', this.t.close); close.append(icon('x'));
      close.addEventListener('click', () => this.dispatchEvent(new CustomEvent('afi-agent-close', {bubbles:true, composed:true})));
      header.append(close);
    }

    const context = node('div', undefined, 'ctx');
    context.append(node('small', this.t.sees));
    this.pills = node('div', undefined, 'pills');
    context.append(this.pills);

    this.messages = oldMessages || node('div', undefined, 'msgs');
    this.messages.setAttribute('role','log'); this.messages.setAttribute('aria-live','polite');

    this.resourcesPanel = node('details', undefined, 'res');
    this.resourcesPanel.open = this.resourcesOpen;
    this.resourcesPanel.addEventListener('toggle', () => { this.resourcesOpen = this.resourcesPanel.open; });
    this.resourcesSummary = node('summary');
    this.resources = node('div', undefined, 'resources');
    this.resourcesPanel.append(this.resourcesSummary, this.resources);

    this.recStrip = node('div', undefined, 'rec');
    this.recStrip.append(node('span', undefined, 'pulse'), node('span', this.t.recording), node('span', this.t.recLang, 'lang'));
    this.status = node('p', '', 'status'); this.status.setAttribute('role','status');

    const composer = node('form', undefined, 'comp');
    this.question = node('textarea');
    this.question.value = oldQuestion; this.question.rows = 2; this.question.maxLength = 20000;
    this.question.placeholder = this.t.placeholder; this.question.setAttribute('aria-label', this.t.placeholder);
    this.question.dir = 'auto';
    this.question.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); composer.requestSubmit(); }
    });
    this.question.addEventListener('input', () => { this.question.style.height = 'auto'; this.question.style.height = Math.min(this.question.scrollHeight + 2, 180) + 'px'; });
    composer.addEventListener('submit', event => { event.preventDefault(); this.action(() => this.send()); });
    const bar = node('div', undefined, 'bar');
    this.uploadInput = node('input'); this.uploadInput.type = 'file';
    this.uploadInput.accept = '.pdf,.docx,.png,.jpg,.jpeg'; this.uploadInput.hidden = true;
    this.uploadInput.addEventListener('change', () => this.action(() => this.upload()));
    this.micButton = this.button(this.t.record, () => this.dictate(), 'btn sm mic', 'mic');
    this.micButton.setAttribute('aria-pressed', 'false');
    const submit = node('button', undefined, 'btn sm primary'); submit.type = 'submit';
    submit.append(icon('send'), node('span', this.t.send));
    bar.append(this.button(this.t.attach, async () => {
      if (!this.context) throw new Error(this.t.needDossier);
      this.uploadInput.click();
    }, 'btn sm', 'clip'), this.micButton, this.uploadInput, node('span', this.t.kbd, 'hint'), node('span', undefined, 'sp'), submit);
    composer.append(this.question, bar, node('div', this.t.footer, 'foot'));

    const drop = node('div', undefined, 'drop');
    drop.append(node('span', this.t.dropTitle), node('small', this.t.dropSub));

    panel.append(header, context, this.messages, this.resourcesPanel, this.recStrip, this.status, composer, drop);
    this.shadowRoot.append(panel);
    this.fillOptions(); this.paintPills(); this.paintStatus();
    if (!this.messages.childElementCount || this.messages.querySelector('.welcome')) this.showWelcome();
    this.loadResources().catch(error => this.setStatus(error.message));
  }

  fillOptions() {
    if (!this.dossierSelect) return;
    this.dossierSelect.replaceChildren(new Option(this.t.global, ''));
    for (const dossier of this.portfolio || []) this.dossierSelect.add(new Option(dossier.ref, dossier.ref));
    if (this.context && ![...this.dossierSelect.options].some(option => option.value === this.context))
      this.dossierSelect.add(new Option(this.context, this.context));
    this.dossierSelect.value = this.context || '';
  }

  paintPills() {
    if (!this.pills) return;
    this.pills.replaceChildren();
    const dossier = node('label', undefined, 'pill live');
    dossier.append(icon('folder'));
    this.dossierSelect = node('select');
    this.dossierSelect.setAttribute('aria-label', this.t.sees);
    this.dossierSelect.addEventListener('change', () => this.action(() => this.setDossier(this.dossierSelect.value)));
    dossier.append(this.dossierSelect);
    this.pills.append(dossier);
    this.fillOptions();
    for (const [id, filename] of this.selectedDocuments) {
      const pill = node('span', undefined, 'pill');
      const remove = node('button', undefined, 'x'); remove.type = 'button';
      remove.setAttribute('aria-label', this.t.remove + ' ' + filename); remove.append(icon('x'));
      remove.addEventListener('click', () => { this.selectedDocuments.delete(id); this.paintPills(); this.loadResources().catch(() => {}); });
      pill.append(icon('file'), node('span', filename), remove);
      this.pills.append(pill);
    }
    if (this.context) {
      const more = node('button', undefined, 'pill'); more.type = 'button';
      more.append(icon('plus'), node('span', this.t.docsPill));
      more.addEventListener('click', () => { this.resourcesPanel.open = true; this.resources.scrollTop = 0; });
      this.pills.append(more);
    }
  }

  showWelcome() {
    if (this.messages.childElementCount && !this.messages.querySelector('.welcome')) return;
    this.messages.replaceChildren();
    const box = node('div', undefined, 'welcome');
    const greeting = this.persona?.[this.language === 'ar' ? 'greeting_ar' : 'greeting_fr'];
    const hello = node('div', undefined, 'hello'); hello.append(icon('spark'), node('span', greeting || this.t.welcome));
    box.append(hello, node('p', this.t.welcomeSub));
    const team = Object.values(this.assistants).filter(entry => entry.parent === 'marches');
    if (team.length) {
      const row = node('div', undefined, 'actions team');
      row.append(node('span', this.t.team, 'tag'));
      for (const entry of team) {
        const tag = node('span', this.language === 'ar' ? entry.name_ar : entry.name_fr, 'tag ok');
        tag.title = entry.scope; row.append(tag);
      }
      box.append(row);
    }
    box.append(node('small', this.t.tryThis));
    const list = node('div', undefined, 'actions');
    const asked = this.context ? suggestions[this.language].dossier.concat(suggestions[this.language].global.slice(1, 2))
                               : suggestions[this.language].global;
    for (const question of asked) {
      const chip = node('button', question, 'chip'); chip.type = 'button'; chip.dir = 'auto';
      chip.addEventListener('click', () => { this.question.value = question; this.action(() => this.send()); });
      list.append(chip);
    }
    box.append(list);
    this.messages.append(box);
  }

  scrollDown() { this.messages.scrollTop = this.messages.scrollHeight; }

  userMessage(text) {
    this.messages.querySelector('.welcome')?.remove();
    const message = node('div', undefined, 'msg me');
    message.append(node('div', this.t.you, 'w'), node('div', text));
    message.lastChild.dir = 'auto';
    this.messages.append(message); this.scrollDown();
  }

  typing() {
    const message = node('div', undefined, 'msg typing');
    const dots = node('span', undefined, 'dots'); dots.append(node('i'), node('i'), node('i'));
    message.append(dots, node('span', this.t.thinking));
    this.messages.append(message); this.scrollDown();
    return message;
  }

  async send() {
    const message = this.question.value.trim(); if (!message) return;
    this.resourcesPanel.open = false;
    this.userMessage(message);
    this.question.value = ''; this.question.style.height = '';
    const pending = this.typing();
    let turn;
    try {
      turn = await this.post('/api/chat', {message, conversation_id:this.conversationId, dossier:this.context,
        document_ids:Array.from(this.selectedDocuments.keys())});
    } finally { pending.remove(); }
    this.conversationId = turn.conversation_id;
    this.renderTurn(turn);
    if (turn.status === 'unavailable') {
      this.modelState = {...this.modelState, status: turn.unavailable_code === 'missing_api_key' ? 'unconfigured'
        : turn.unavailable_code === 'gpu_busy' ? 'busy' : 'unreachable'};
    } else this.modelState = {...this.modelState, status:'ready'};
    this.paintStatus();
    await this.loadResources();
  }

  renderTurn(turn) {
    const message = node('div', undefined, 'msg');
    const who = node('div', undefined, 'w'); who.append(node('span', this.assistantName(turn.handled_by)));
    if (turn.refused) who.append(node('span', this.t.outOfScope, 'tag soon'));
    message.append(who);
    if (turn.status === 'unavailable') {
      const notice = node('div', undefined, 'notice'); notice.append(icon('alert'));
      const body = node('div');
      body.append(node('b', this.t.down[turn.unavailable_code] || this.t.down.default), node('span', this.t.downHint));
      notice.append(body); message.append(notice);
      if ((turn.blocks || []).length) message.append(rich(turn.text));
    } else if (turn.refused) {
      const notice = node('div', undefined, 'notice refused'); notice.append(icon('alert'), rich(turn.text)); message.append(notice);
    } else message.append(rich(turn.text));

    if ((turn.missing || []).length) {
      const missing = node('div', undefined, 'actions');
      missing.append(node('span', this.t.toSpecify, 'tag soon'));
      for (const field of turn.missing) missing.append(node('span', missingNames[this.language][field] || humanise(field), 'tag'));
      message.append(missing);
    }
    this.renderBlocks(message, turn.blocks || []);
    if ((turn.citations || []).length) message.append(this.citations(turn.citations));
    const calls = turn.tool_calls?.length ? turn.tool_calls
      : ((turn.blocks || []).find(block => block.type === 'sources')?.content || []);
    if (calls.length) message.append(this.trace(calls, !turn.tool_calls?.length));
    this.messages.append(message); this.scrollDown();
  }

  renderBlocks(message, blocks) {
    for (const block of blocks) {
      const box = node('div', undefined, 'blk');
      if (block.type === 'table') {
        const table = structuredTable(block.content); if (!table) continue; box.append(table);
      } else if (block.type === 'steps') {
        if (Array.isArray(block.content)) {
          const list = node('ol');
          for (const item of block.content) { const li = node('li'); li.dir = 'auto'; list.append(inline(li, cellText(item))); }
          box.append(list);
        } else box.append(rich(cellText(block.content)));
      } else if (block.type === 'actions') {
        const items = Array.isArray(block.content) ? block.content : String(block.content || '').split('\n').filter(Boolean);
        const list = node('div', undefined, 'actions');
        for (const item of items) {
          const text = cellText(item).replace(/^[-*•\d.)\s]+/, '');
          if (!text) continue;
          const chip = node('button', text, 'chip'); chip.type = 'button'; chip.dir = 'auto';
          chip.title = this.t.send;
          chip.addEventListener('click', () => { this.question.value = text; this.question.focus(); });
          list.append(chip);
        }
        box.append(list);
      } else if (block.type === 'download' && block.content?.href?.startsWith('/api/')) {
        const link = node('a', undefined, 'btn sm primary');
        link.href = block.content.href; link.target = '_blank'; link.rel = 'noopener';
        link.append(icon('file'), node('span', block.content.label || this.t.docx));
        box.append(link);
      } else if (block.type === 'articles') {
        box.append(node('h4', this.t.articles));
        for (const row of block.content || []) box.append(this.articleCard(row));
      } else continue;
      message.append(box);
    }
  }

  articleCard(row) {
    const card = node('article', undefined, 'art');
    const head = node('header');
    head.append(icon('book'), node('span', articleLabel(row.id, this.language)), node('span', (row.path_fr || []).slice(-1)[0] || ''));
    const full = this.language === 'ar' && row.text_ar ? row.text_ar : row.text_fr;
    const text = node('p', full.length > 420 ? full.slice(0, 420) + '…' : full); text.dir = 'auto';
    card.append(head, text);
    if (full.length > 420) {
      const more = node('button', this.t.readArticle, 'btn sm ghost more'); more.type = 'button';
      more.addEventListener('click', () => {
        const open = more.textContent === this.t.readArticle;
        text.textContent = open ? full : full.slice(0, 420) + '…';
        more.textContent = open ? this.t.hideArticle : this.t.readArticle;
      });
      card.append(more);
    }
    return card;
  }

  citations(ids) {
    const wrap = node('div');
    const row = node('div', undefined, 'cites');
    const target = node('div');
    for (const id of ids) {
      const chip = node('button', undefined, 'cite'); chip.type = 'button';
      chip.append(icon('book'), node('span', articleLabel(id, this.language)));
      chip.setAttribute('aria-expanded', 'false');
      chip.addEventListener('click', () => this.action(async () => {
        const open = chip.getAttribute('aria-expanded') === 'true';
        row.querySelectorAll('.cite').forEach(other => other.setAttribute('aria-expanded', 'false'));
        target.replaceChildren();
        if (open) return;
        const article = await this.api('/api/legal/articles/' + id.split('/').map(encodeURIComponent).join('/'));
        const quote = node('blockquote', undefined, 'quote');
        const path = this.language === 'ar' ? article.path_ar : article.path_fr;
        quote.append(node('small', this.t.officialText + ((path || []).length ? ' · ' + path.slice(-2).join(' › ') : '')));
        quote.append(document.createTextNode(this.language === 'ar' && article.text_ar ? article.text_ar : article.text_fr));
        target.append(quote); chip.setAttribute('aria-expanded', 'true');
      }));
      row.append(chip);
    }
    wrap.append(row, target);
    return wrap;
  }

  trace(calls, reused) {
    const details = node('details', undefined, 'trace');
    const summary = node('summary'); summary.append(icon('check'), node('span', (reused ? this.t.reused : this.t.steps) + ' · ' + calls.length));
    details.append(summary);
    const list = node('ol');
    for (const call of calls) {
      const item = node('li');
      const result = call.result || {};
      let tag = node('span', this.t.toolOk, 'tag ok');
      if (result.status === 'unavailable') tag = node('span', result.code === 'workstream_a_pending' ? this.t.toolPending : this.t.toolDown, 'tag');
      else if ((result.missing || []).length) tag = node('span', this.t.toolMissing, 'tag soon');
      item.append(node('span', (tools[call.name] || [call.name, call.name])[this.li]), tag);
      list.append(item);
    }
    const raw = node('details', undefined, 'raw');
    raw.append(node('summary', this.t.rawData), node('pre', JSON.stringify(calls, null, 2)));
    details.append(list, raw);
    return details;
  }

  async upload(droppedFile) {
    if (!this.context) throw new Error(this.t.needDossier);
    const file = droppedFile || this.uploadInput.files[0]; if (!file) return;
    const body = new FormData(); body.append('file', file);
    const saved = await this.api('/api/dossiers/' + encodeURIComponent(this.context) + '/documents', {method:'POST', body});
    this.uploadInput.value = '';
    this.selectedDocuments.set(saved.id, saved.filename);
    this.paintPills();
    this.resourcesPanel.open = true;
    await this.loadResources();
  }

  inlineForm(fields, submitLabel, onSubmit) {
    const form = node('form', undefined, 'inline');
    const inputs = fields.map(field => {
      const input = node('input'); input.type = 'text'; input.value = field.value || ''; input.placeholder = field.placeholder || '';
      input.setAttribute('aria-label', field.label); input.dir = 'auto'; input.required = !!field.required;
      return input;
    });
    const cancel = node('button', this.t.cancel, 'btn sm ghost'); cancel.type = 'button';
    cancel.addEventListener('click', () => form.remove());
    const submit = node('button', submitLabel, 'btn sm primary'); submit.type = 'submit';
    form.append(...inputs, submit, cancel);
    form.addEventListener('submit', event => {
      event.preventDefault();
      this.action(async () => { await onSubmit(inputs.map(input => input.value.trim())); });
    });
    setTimeout(() => inputs[0]?.focus());
    return form;
  }

  async decide(proposal, action, value=null, reason=null) {
    await this.post('/api/proposals/' + proposal.id + '/' + action,
      {value, reason, document_ids:Array.from(this.selectedDocuments.keys())});
    await this.loadResources();
    this.dispatchEvent(new CustomEvent('afi-dossier-changed', {bubbles:true, composed:true}));
  }

  proposalRow(proposal) {
    const pending = proposal.status === 'pending';
    if (proposal.kind === 'edit') {
      const card = node('div', undefined, 'edit');
      const head = node('div', undefined, 'eh');
      head.append(icon('file'), node('span', this.t.draftEdit + ' · ' + humanise(proposal.target)),
        node('span', states[this.language][proposal.status] || proposal.status, pending ? 'tag soon' : 'tag'));
      const diff = node('div', undefined, 'diff');
      diff.append(node('del', proposal.current?.value || ''), node('ins', proposal.proposed?.value || ''));
      card.append(head, diff);
      if (pending) card.append(this.proposalActions(proposal, card));
      return card;
    }
    const row = node('div', undefined, 'prop');
    const title = node('div');
    title.append(node('span', (fieldNames[this.language][proposal.target] || humanise(proposal.target)) + ' · '),
      node('span', proposal.proposed?.value,
        pending ? 'value pending' : ['corrected','refused','regenerated'].includes(proposal.status) ? 'value struck' : 'value done'));
    const anchor = proposal.source?.anchor === 'document' ? this.t.wholeDocument : this.t.page + ' ' + proposal.source?.page;
    const meta = node('div', anchor + ' · ' + (states[this.language][proposal.status] || proposal.status)
      + (proposal.actor ? ' · ' + proposal.actor : '') + (proposal.reason ? ' · « ' + proposal.reason + ' »' : ''), 'meta');
    row.append(title);
    if (proposal.source?.quote) { const quote = node('blockquote', proposal.source.quote, 'quote'); row.append(quote); }
    row.append(meta);
    if (pending) row.append(this.proposalActions(proposal, row));
    return row;
  }

  proposalActions(proposal, holder) {
    const bar = node('div', undefined, 'ea');
    bar.append(
      this.button(this.t.accept, () => this.decide(proposal, 'accept'), 'btn sm primary', 'check'),
      this.button(this.t.correct, async () => {
        holder.querySelector('form.inline')?.remove();
        holder.append(this.inlineForm([
          {label:this.t.value, value:proposal.proposed?.value, placeholder:proposal.kind === 'edit' ? this.t.value : this.t.dateFormat, required:true},
          {label:this.t.reason, placeholder:this.t.reason}], this.t.save,
          async ([value, reason]) => { if (value) await this.decide(proposal, 'correct', value, reason || null); }));
      }, 'btn sm'),
      this.button(this.t.refuse, () => this.decide(proposal, 'refuse'), 'btn sm'),
      this.button(this.t.regenerate, () => this.decide(proposal, 'regenerate'), 'btn sm ghost', 'refresh'));
    return bar;
  }

  draftCard(draft) {
    const card = node('details', undefined, 'draft');
    const slots = Object.entries(draft.slots || {});
    const left = slots.filter(([, slot]) => !slot.value || !slot.confirmed).length;
    const summary = node('summary');
    summary.append(icon('file'), node('span', (modeles[draft.modele] || [draft.modele, draft.modele])[this.li]),
      node('span', draft.status === 'validated' ? draft.label : (left ? this.t.slotsLeft.replace('{n}', left) : draft.label),
        draft.status === 'validated' ? 'tag ok' : (left ? 'tag late' : 'tag soon')));
    card.append(summary);
    if (draft.status !== 'validated') card.append(node('div', 'PROJET À VALIDER', 'band'));
    for (const [key, slot] of slots) {
      const field = node('div', undefined, 'slot');
      const input = node('input'); input.type = 'text'; input.value = slot.value || ''; input.dir = 'auto';
      input.placeholder = this.t.unresolved; input.setAttribute('aria-label', humanise(key));
      if (!slot.value || !slot.confirmed) input.classList.add('todo');
      const line = node('div', undefined, 'line');
      line.append(input,
        this.button(this.t.save, async () => {
          if (!input.value.trim()) throw new Error(this.t.unresolved);
          await this.post('/api/drafts/' + draft.id + '/edit', {values:{[key]:input.value}}); await this.loadResources();
        }),
        this.button(this.t.rewrite, async () => {
          field.querySelector('form.inline')?.remove();
          field.append(this.inlineForm([{label:this.t.instruction, placeholder:this.t.instruction, required:true}], this.t.propose,
            async ([instruction]) => {
              if (!instruction) return;
              await this.post('/api/drafts/' + draft.id + '/propose-edit', {slot:key, instruction}); await this.loadResources();
            }));
        }, 'btn sm ghost'));
      const source = typeof slot.source === 'string' ? slot.source
        : slot.source?.rule_id ? 'règle ' + slot.source.rule_id : JSON.stringify(slot.source);
      field.append(node('span', humanise(key)), line, node('span', source, 'src'));
      card.append(field);
    }
    const foot = node('div', undefined, 'draft-foot');
    foot.append(this.button(this.t.validate, async () => { await this.post('/api/drafts/' + draft.id + '/validate', {}); await this.loadResources(); }, 'btn sm primary', 'check'));
    for (const format of ['docx','pdf']) {
      const link = node('a', this.t[format]); link.href = '/api/drafts/' + draft.id + '/export?format=' + format;
      link.target = '_blank'; link.rel = 'noopener'; foot.append(link);
    }
    card.append(foot);
    card.append(this.mentionsBlock(draft));
    if (draft.status === 'validated') {
      if (['avis_appel_offres','cahier_des_charges'].includes(draft.modele)) card.append(this.tunepsBlock(draft));
      if (['convocation','prorogation','relance_evaluation'].includes(draft.modele)) {
        const mails = (this.mails || []).filter(mail => mail.draft_id === draft.id);
        const block = node('div', undefined, 'studio');
        block.append(node('h4', this.t.mail));
        for (const mail of mails) block.append(this.mailCard(mail));
        if (!mails.length) block.append(this.button(this.t.coverMail, async () => {
          await this.post('/api/drafts/' + draft.id + '/courriel', {}); await this.loadResources();
        }, 'btn sm', 'plus'));
        card.append(block);
      }
    }
    return card;
  }

  mentionsBlock(draft) {
    const block = node('div', undefined, 'studio');
    block.append(node('h4', this.t.mentions));
    const list = node('ul');
    const load = async () => {
      const result = await this.api('/api/drafts/' + draft.id + '/mentions');
      list.replaceChildren();
      for (const mention of result.mentions) {
        const [key, cls] = MENTION_TAG[mention.status] || ['absente', 'tag late'];
        const item = node('li');
        item.append(node('span', mention.text_fr, 'grow'), node('span', mention.article ? articleLabel(mention.article, this.language) : '', 'art'),
          node('span', this.t[key], cls));
        list.append(item);
      }
      if (!result.mentions.length) list.append(node('li', '—'));
    };
    block.append(list, node('p', this.t.mentionsNote, 'note'));
    if (this.mentionsOpen?.has(draft.id)) this.action(load);
    else block.append(this.button(this.t.checkMentions, async () => {
      (this.mentionsOpen ||= new Set()).add(draft.id); block.querySelector('button')?.remove(); await load();
    }, 'btn sm ghost', 'check'));
    return block;
  }

  tunepsBlock(draft) {
    const block = node('div', undefined, 'studio');
    block.append(node('h4', this.t.tuneps));
    this.api('/api/drafts/' + draft.id + '/tuneps').then(result => {
      if (result.screen) block.firstChild.textContent = this.t.tuneps + ' — ' + result.screen;
      for (const field of result.fields) {
        const row = node('div', undefined, 'kv');
        const copy = node('button', this.t.copy, 'btn sm ghost'); copy.type = 'button';
        copy.addEventListener('click', async () => { await navigator.clipboard?.writeText(field.value); copy.textContent = this.t.copied; });
        row.append(node('b', field.label), node('code', field.value), copy);
        block.append(row);
      }
    }).catch(error => block.append(node('p', error.message, 'note')));
    return block;
  }

  mailCard(mail) {
    const card = node('div', undefined, 'mail');
    if (mail.status !== 'validé') card.append(node('div', 'PROJET À VALIDER', 'band'));
    card.append(node('div', this.t.toRoles + ' : ' + mail.to_roles.join(', ') + (mail.cc_roles.length ? ' · ' + this.t.ccRoles + ' : ' + mail.cc_roles.join(', ') : ''), 'meta'),
      node('div', this.t.attachments + ' : ' + mail.attachments.join(', '), 'meta'));
    const subject = node('input'); subject.value = mail.subject; subject.dir = 'auto'; subject.setAttribute('aria-label', this.t.subject);
    const body = node('textarea'); body.value = mail.body; body.dir = 'auto'; body.setAttribute('aria-label', this.t.mail);
    const acts = node('div', undefined, 'acts');
    acts.append(this.button(this.t.save, async () => {
      await this.api('/api/courriels/' + mail.id, {method:'PATCH', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({subject:subject.value, body:body.value})});
      await this.loadResources();
    }));
    if (mail.status !== 'validé') acts.append(this.button(this.t.validateMail, async () => {
      await this.post('/api/courriels/' + mail.id + '/validation', {}); await this.loadResources();
    }, 'btn sm primary', 'check'));
    else {
      const open = node('a', this.t.openMail); open.href = mail.mailto;
      const eml = node('a', this.t.eml); eml.href = '/api/courriels/' + mail.id + '/eml'; eml.target = '_blank'; eml.rel = 'noopener';
      acts.append(open, eml);
    }
    acts.append(this.button(this.t.copyMail, async () => { await navigator.clipboard?.writeText(subject.value + '\n\n' + body.value); }, 'btn sm ghost'));
    card.append(subject, body, acts, node('p', this.t.mailNote, 'note'));
    return card;
  }

  async loadResources() {
    if (!this.resources) return;
    this.resourcesPanel.hidden = !this.context;
    if (!this.context) { this.resources.replaceChildren(); return; }
    const base = '/api/dossiers/' + encodeURIComponent(this.context);
    const [documents, proposals, drafts, attendus, mails] = await Promise.all([
      this.api(base + '/documents'), this.api(base + '/proposals'), this.api(base + '/drafts'),
      this.api(base + '/attendus').catch(() => []), this.api(base + '/courriels').catch(() => [])]);
    this.mails = mails;
    this.documents = documents;
    // A page showing the same dossier (the dossier's « Pièces » column) refreshes after an upload, extraction or draft.
    this.dispatchEvent(new CustomEvent('afi-dossier-resources', {bubbles:true, composed:true, detail:{ref:this.context}}));
    this.resources.replaceChildren();
    const pending = proposals.filter(proposal => proposal.status === 'pending').length;
    this.resourcesSummary.replaceChildren(icon('folder'), node('span', this.t.resources));
    if (pending) this.resourcesSummary.append(node('span', pending + ' ' + this.t.toReview, 'count'));

    this.resources.append(node('h3', this.t.attendus));
    if (!attendus.length) this.resources.append(node('p', this.t.noAttendus, 'empty'));
    for (const doc of attendus) {
      const row = node('div', undefined, 'attendu');
      const [key, cls] = STATUS_TAG[doc.status] || ['aProduire', 'tag late'];
      const basis = Array.isArray(doc.basis) ? doc.basis.map(a => articleLabel(a, this.language)).join(', ') : doc.basis;
      const label = node('div', undefined, 'grow');
      label.append(node('span', this.li ? (doc.label_ar || doc.label_fr) : doc.label_fr), node('span', basis + (doc.tuneps_screen ? ' · TUNEPS' : ''), 'src'));
      row.append(icon('file'), label, node('span', this.t[key], cls));
      if (doc.modele && doc.status === 'à produire' && modeles[doc.modele]) row.append(this.button(this.t.create, async () => {
        await this.post(base + '/drafts', {modele:doc.modele}); await this.loadResources();
      }, 'btn sm', 'plus'));
      this.resources.append(row);
    }

    this.resources.append(node('h3', this.t.documents));
    if (!documents.length) this.resources.append(node('p', this.t.noDocuments, 'empty'));
    for (const document of documents) {
      const row = node('div', undefined, 'row');
      const label = node('label', undefined, 'grow');
      const check = node('input'); check.type = 'checkbox'; check.checked = this.selectedDocuments.has(document.id);
      check.setAttribute('aria-label', this.t.useDoc + ' ' + document.filename);
      check.addEventListener('change', () => {
        if (check.checked) this.selectedDocuments.set(document.id, document.filename); else this.selectedDocuments.delete(document.id);
        this.paintPills();
      });
      label.append(check, icon('file'), node('span', document.filename));
      row.append(label);
      for (const page of document.pages || []) if (page.status && page.status !== 'ok')
        row.append(node('span', this.t[page.status] || page.status, 'tag late'));
      row.append(this.button(this.t.extract, async () => { await this.post('/api/documents/' + document.id + '/extract', {}); await this.loadResources(); }, 'btn sm'));
      this.resources.append(row);
    }

    this.resources.append(node('h3', this.t.proposals));
    if (!proposals.length) this.resources.append(node('p', this.t.noProposals, 'empty'));
    const ordered = [...proposals].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
    for (const proposal of ordered) this.resources.append(this.proposalRow(proposal));

    this.resources.append(node('h3', this.t.drafts));
    const create = node('div', undefined, 'new-draft');
    const models = node('select', undefined, 'field'); models.setAttribute('aria-label', this.t.drafts);
    for (const [name, names] of Object.entries(modeles)) models.add(new Option(names[this.li], name));
    create.append(models, this.button(this.t.create, async () => {
      await this.post(base + '/drafts', {modele:models.value}); await this.loadResources();
    }, 'btn sm', 'plus'));
    this.resources.append(create);
    for (const draft of [...drafts].reverse()) this.resources.append(this.draftCard(draft));
  }

  async dictate() {
    if (this.recorder?.state === 'recording') { this.recorder.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error(this.t.error);
    const stream = await navigator.mediaDevices.getUserMedia({audio:true}); const chunks = [];
    this.recorder = new MediaRecorder(stream);
    this.recorder.addEventListener('dataavailable', event => chunks.push(event.data));
    this.recorder.addEventListener('stop', () => {
      stream.getTracks().forEach(track => track.stop());
      this.micButton.setAttribute('aria-pressed', 'false'); this.micButton.lastChild.textContent = this.t.record;
      this.recStrip.classList.remove('on');
      this.action(async () => {
        const body = new FormData(); body.append('file', new Blob(chunks, {type:this.recorder.mimeType}), 'audio.webm');
        const result = await this.api('/api/agent/transcribe', {method:'POST', body});
        if (result.status !== 'ok') throw new Error(result.message);
        this.question.value = result.text; this.setStatus(this.t.transcript, true); this.question.focus();
      });
    });
    this.recorder.start();
    this.micButton.setAttribute('aria-pressed', 'true'); this.micButton.lastChild.textContent = this.t.stop;
    this.recStrip.classList.add('on');
    setTimeout(() => { if (this.recorder?.state === 'recording') this.recorder.stop(); }, 60000);
  }
}

customElements.define('afi-agent-panel', AgentPanel);
