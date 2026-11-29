// Strings, names and small helpers of Amine's panel (FR/AR). Every text from the user, the model or a document is rendered as text.
export const labels = {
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
    resources:'Documents et brouillons', noDrafts:'Aucun brouillon. Choisissez un modèle ci-dessous.', pickDraft:'Ouvrez un brouillon à gauche pour le relire et le compléter, ou créez-en un depuis un modèle.', decided:'Valeurs déjà décidées', loading:'Chargement…', manageDocs:'Gérer les documents et brouillons du dossier', toReviewN:'{n} valeur(s) à vérifier dans Documents et brouillons', toReview:'à vérifier', documents:'Documents du dossier', noDocuments:'Aucun document. Glissez un fichier ici ou utilisez « Joindre ».',
    useDoc:'Utiliser', extract:'Extraire les dates', ocr_unavailable:'OCR indisponible', proposals:'Valeurs à vérifier', noProposals:'Aucune valeur proposée.',
    accept:'Confirmer', correct:'Corriger', refuse:'Refuser', regenerate:'Régénérer', save:'Enregistrer', cancel:'Annuler',
    value:'Valeur', reason:'Motif (facultatif)', dateFormat:'AAAA-MM-JJ', page:'p.', wholeDocument:'document',
    drafts:'Brouillons', create:'Préparer', validate:'Valider', unresolved:'À compléter', rewrite:'Reformuler', instruction:'Quelle modification ?',
    propose:'Proposer', docx:'Word', pdf:'PDF', slotsLeft:'{n} champ(s) à compléter', draftEdit:'Brouillon',
    dropTitle:'Déposer les fichiers ici', dropSub:"Ils restent sur le serveur de l'AFI.", needDossier:'Choisissez un dossier avant de joindre un document.',
    footer:'Les propositions attendent votre validation.', footerShort:'Amine propose, vous décidez · chaque chiffre est sourcé.', remove:'Retirer', close:'Fermer',
    fromOffers:'Proposer depuis les offres sélectionnées', fromOffersHint:'Sélectionnez les offres (et le cahier des charges pour le rapport) : Amine propose, vous décidez.',
    report:'Signaler', reportPh:'Qu’est-ce qui est faux ?', reported:'Signalée : la correction se fait sur la page Veille.',
    scDoc:'Ce document', scAll:'Tout le dossier', allDocs:'Tous les documents du dossier ({n})', scope:'Portée',
    logged:{pending:'à décider', accepted:'appliqué · journalisé', corrected:'modifié · journalisé', refused:'refusé · journalisé', regenerated:'remplacé · journalisé'},
    attendus:'Documents attendus à cette phase', noAttendus:'Aucun document attendu à cette phase.', aProduire:'à produire',
    brouillon:'brouillon', valide:'validé', mentions:'Mentions obligatoires', checkMentions:'Vérifier les mentions',
    presente:'présente', aCompleter:'à compléter', absente:'absente', mentionsNote:'Vérification par le code sur le texte du projet ; relisez-le avant de valider.',
    tuneps:'À saisir dans TUNEPS', copy:'Copier', copied:'Copié', coverMail:"Préparer le courriel d'accompagnement",
    mail:'Courriel', toRoles:'Destinataires', ccRoles:'Copie', attachments:'Pièce jointe', subject:'Objet',
    validateMail:'Valider le courriel', openMail:'Ouvrir dans ma messagerie', eml:'Télécharger (.eml)', copyMail:'Copier le texte',
    mailNote:"L'application n'envoie rien : vous envoyez le courriel depuis votre propre messagerie.",
    tunepsShow:'Afficher les valeurs', listen:'Écouter', handsFree:'Mains libres', handsFreeHint:'Vous parlez, Amine répond à voix haute puis vous écoute à nouveau.', noVoice:"Aucune voix n'est disponible sur ce poste.",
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
    resources:'الوثائق والمسودات', noDrafts:'لا توجد مسودات. اختر نموذجا أدناه.', pickDraft:'افتح مسودة من القائمة لمراجعتها وإتمامها، أو أنشئ واحدة من نموذج.', decided:'قيم تم البت فيها', loading:'جارٍ التحميل…', manageDocs:'إدارة وثائق الملف ومسوداته', toReviewN:'{n} قيمة للتحقق في الوثائق والمسودات', toReview:'للتحقق', documents:'وثائق الملف', noDocuments:'لا توجد وثائق. اسحب ملفا هنا أو استعمل « إرفاق ».',
    useDoc:'استعمال', extract:'استخراج التواريخ', ocr_unavailable:'التعرف الضوئي غير متاح', proposals:'قيم للتحقق', noProposals:'لا توجد قيم مقترحة.',
    accept:'تأكيد', correct:'تصحيح', refuse:'رفض', regenerate:'إعادة الاستخراج', save:'حفظ', cancel:'إلغاء',
    value:'القيمة', reason:'السبب (اختياري)', dateFormat:'سنة-شهر-يوم', page:'ص.', wholeDocument:'الوثيقة',
    drafts:'المسودات', create:'إعداد', validate:'مصادقة', unresolved:'يجب إكماله', rewrite:'إعادة الصياغة', instruction:'ما التعديل المطلوب؟',
    propose:'اقتراح', docx:'Word', pdf:'PDF', slotsLeft:'{n} خانة يجب إكمالها', draftEdit:'مسودة',
    dropTitle:'أفلت الملفات هنا', dropSub:'تبقى على خادم الوكالة.', needDossier:'اختر ملفا قبل إرفاق وثيقة.',
    footer:'المقترحات في انتظار مصادقتك.', footerShort:'أمين يقترح وأنت تقرّر · كل رقم بمصدره.', remove:'إزالة', close:'إغلاق',
    fromOffers:'اقتراح من العروض المختارة', fromOffersHint:'اختر العروض (وكراس الشروط للتقرير): أمين يقترح وأنت تقرّر.',
    report:'إبلاغ', reportPh:'ما الخطأ؟', reported:'تم الإبلاغ: يتم التصحيح في صفحة اليقظة.',
    scDoc:'هذه الوثيقة', scAll:'كامل الملف', allDocs:'كل وثائق الملف ({n})', scope:'النطاق',
    logged:{pending:'في انتظار القرار', accepted:'طُبّق · مسجّل', corrected:'عُدّل · مسجّل', refused:'رُفض · مسجّل', regenerated:'استُبدل · مسجّل'},
    attendus:'الوثائق المنتظرة في هذه المرحلة', noAttendus:'لا توجد وثائق منتظرة في هذه المرحلة.', aProduire:'يجب إعدادها',
    brouillon:'مسودة', valide:'مصادق عليها', mentions:'البيانات الوجوبية', checkMentions:'التحقق من البيانات',
    presente:'موجودة', aCompleter:'يجب إكمالها', absente:'غائبة', mentionsNote:'تحقق آلي على نص المشروع؛ راجعه قبل المصادقة.',
    tuneps:'للإدخال في تونيبس', copy:'نسخ', copied:'تم النسخ', coverMail:'إعداد البريد المرافق',
    mail:'بريد إلكتروني', toRoles:'المرسل إليهم', ccRoles:'نسخة', attachments:'مرفق', subject:'الموضوع',
    validateMail:'المصادقة على البريد', openMail:'فتح في بريدي', eml:'تحميل (.eml)', copyMail:'نسخ النص',
    mailNote:'لا يرسل التطبيق شيئا: ترسل البريد من بريدك الخاص.',
    tunepsShow:'عرض القيم', listen:'استماع', handsFree:'بدون يدين', handsFreeHint:'تتكلم، فيجيب أمين بصوت عال ثم يستمع إليك من جديد.', noVoice:'لا يوجد صوت متاح على هذا الجهاز.',
  }
};

// Grid questions (tests/grille/questions.jsonl, data/tests/legal_qa.jsonl); the AR execution and DG lines await B's human check.
export const suggestions = {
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

export const tools = {
  compute:['Calcul des échéances','حساب الآجال'], check_procedure:['Vérification de la procédure (art. 50)','التثبت من الإجراء (الفصل 50)'],
  prepare:['Préparation de la passation','إعداد الإبرام'], analyse:["Analyse d'exécution",'تحليل التنفيذ'],
  critical:['Classement des marchés critiques','ترتيب الصفقات الحرجة'], score_offers:['Notation des offres','تنقيط العروض'],
  'legal.answer':['Bibliothèque juridique','المكتبة القانونية'], extract:['Extraction des dates','استخراج التواريخ'],
  draft:['Brouillon depuis un modèle','مسودة من نموذج'], check_pieces:['Contrôle des pièces (art. 29 et 30)','مراقبة الوثائق (الفصلان 29 و30)'],
  extract_criteria:['Extraction des critères','استخراج المعايير'], extract_offers:['Lecture des offres','قراءة العروض'],
  toc:['Sommaire du décret','فهرس الأمر'], open_articles:["Lecture d'articles",'قراءة الفصول'], correct_date:["Correction d'une date",'تصحيح تاريخ'],
};

export const modeles = {
  prorogation:['Lettre de prorogation','رسالة تمديد صلوحية العروض'], convocation:['Convocation de la commission','استدعاء اللجنة'],
  relance_evaluation:["Relance du rapport d'évaluation",'تذكير بتقرير التقييم'], synthese_dg:['Synthèse pour la DG','ملخص للإدارة العامة'],
  cahier_des_charges:['Cahier des charges','كراس الشروط'], avis_appel_offres:["Avis d'appel d'offres",'إعلان طلب العروض'],
};
export const MENTION_TAG = {'présente':['presente','tag ok'], 'à compléter':['aCompleter','tag soon'], 'absente':['absente','tag late']};
export const STATUS_TAG = {'à produire':['aProduire','tag late'], 'brouillon':['brouillon','tag soon'], 'validé':['valide','tag ok']};

export const fieldNames = {
  fr:{opening:'Ouverture des offres',eval_sent:'Envoi pour évaluation',eval_received:"Réception du rapport d'évaluation"},
  ar:{opening:'فتح العروض',eval_sent:'الإحالة على التقييم',eval_received:'استلام تقرير التقييم'}
};
export const missingNames = {
  fr:{amount_ttc:'Montant estimé TTC', category:'Catégorie (fournitures, services, travaux, études)', object:'Objet du besoin',
      dossier:'Dossier', document_id:'Document', urgent:'Urgence', start:'Date de démarrage', duration_days:'Délai contractuel',
      financement:'Source de financement', debut_souhaite:'Début souhaité des prestations',
      zone:'Zone ou région', superficie:'Superficie', budget:'Budget ou prix', activite:'Activité prévue', delai:'Délai souhaité'},
  ar:{amount_ttc:'المبلغ التقديري باعتبار الأداءات', category:'الصنف', object:'موضوع الحاجة', dossier:'الملف', document_id:'الوثيقة',
      urgent:'التأكد', start:'تاريخ الانطلاق', duration_days:'الأجل التعاقدي',
      financement:'مصدر التمويل', debut_souhaite:'تاريخ الانطلاق المرغوب',
      zone:'المنطقة أو الولاية', superficie:'المساحة', budget:'الميزانية أو السعر', activite:'النشاط المزمع', delai:'الأجل المرغوب'}
};
export const states = {
  fr:{pending:'À confirmer',accepted:'Confirmée',corrected:'Corrigée',refused:'Refusée',regenerated:'Remplacée'},
  ar:{pending:'في انتظار التأكيد',accepted:'مؤكدة',corrected:'مصححة',refused:'مرفوضة',regenerated:'مستبدلة'}
};

// Static, trusted icon paths (lucide-style, 24px grid).
export const icons = {
  mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  clip:'<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  send:'<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>',
  file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/>',
  folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>', check:'<path d="M20 6 9 17l-5-5"/>', alert:'<path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="10"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  speaker:'<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
};

export function articleLabel(id, lang) {
  const match = /art(\d+)(?:@([\d-]+))?/.exec(id || '');
  if (!match) return id;
  if (lang === 'ar') return 'الفصل ' + match[1] + (match[2] ? ' (' + match[2] + ')' : '');
  return 'Art. ' + match[1] + (match[2] ? ' (déc. ' + match[2] + ')' : '');
}

export function humanise(key) {
  const text = String(key).replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
