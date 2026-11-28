"""Provisional modèles of the catalogue (SPEC module 31: Should and Could documents, the letters of art. 60, 62, 65 and 119,
two Arabic letters). Fictional wording, to be replaced by the AFI's own modèles; every article cited exists in
data/legal/articles.jsonl (tests/test_studio.py checks it). Run: uv run python data/modeles/build_v2.py
It rewrites the .docx files, their entries in slots.json and the matching fields of data/documents.json."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "data" / "fixtures"))
from build import write_document  # noqa: E402

MODELES = ROOT / "data" / "modeles"
HEAD = "Agence Foncière Industrielle\nDirection des Marchés"
SIGN = "Tunis, le {{date_lettre}}\n{{signataire}}"
HEAD_AR = "الوكالة العقارية الصناعية\nإدارة الصفقات"
SIGN_AR = "تونس في {{date_lettre}}\n{{signataire}}"

# id: (title, paragraphs, {slot: source}, catalogue fields to set)
MODELS = {
    "avis_plan": ("Avis de publication du plan prévisionnel", [
        HEAD, "Plan prévisionnel de passation des marchés publics — année {{annee}}, révision n° {{revision}}",
        "L'Agence Foncière Industrielle publie son plan prévisionnel de passation des marchés publics pour l'année {{annee}} "
        "(révision n° {{revision}}), sur le site national des marchés publics, le {{date_publication}}.",
        "Conformément à l'article 12 du décret n° 2014-1039, aucune procédure de passation inscrite au plan ne peut être engagée "
        "avant l'expiration d'un délai de sept (7) jours à compter de cette publication, sauf urgence impérieuse.",
        "Projets de marchés inscrits : {{projets}}", SIGN],
        {"annee": "plan prévisionnel", "revision": "plan prévisionnel", "date_publication": "saisie (date de mise en ligne)",
         "projets": "plan prévisionnel (lignes de la révision)", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "delai7", "text_fr": "Délai de sept jours avant toute procédure", "article": "2014-1039/art12",
                                "pattern": r"sept \(7\) jours"}]}),
    "transmission_plan": ("Transmission du plan prévisionnel aux commissions de contrôle", [
        HEAD, "À l'attention de : {{commission_controle}}",
        "Objet : plan prévisionnel de passation des marchés de l'année {{annee}}",
        "Nous avons l'honneur de vous transmettre, pour information, le plan prévisionnel annuel de passation des marchés publics "
        "de l'Agence pour l'année {{annee}}, conformément à l'article 8 du décret n° 2014-1039 (notification au plus tard à la fin "
        "du mois de février).", "Pièce jointe : plan prévisionnel (deux feuilles : appels d'offres et consultations).", SIGN],
        {"commission_controle": "saisie", "annee": "plan prévisionnel", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "pour_information", "text_fr": "Transmission pour information", "article": "2014-1039/art8",
                                "pattern": "pour information"}]}),
    "note_estimation": ("Note d'estimation et de financement", [
        HEAD, "Projet : {{objet}} (dossier {{ref_ao}})",
        "Montant estimé : {{montant_estime_ttc}} TTC. Méthode d'estimation : {{methode_estimation}}.",
        "Financement : {{financement}}. Disponibilité des crédits : {{disponibilite_credits}}.",
        "La présente note arrête le montant de l'estimation et atteste la disponibilité des financements avant le lancement de la "
        "procédure (article 11 du décret n° 2014-1039).", SIGN],
        {"ref_ao": "dossier", "objet": "dossier", "montant_estime_ttc": "saisie ou plan prévisionnel",
         "methode_estimation": "saisie", "financement": "plan prévisionnel", "disponibilite_credits": "saisie (Direction financière)",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [
            {"id": "estimation", "text_fr": "Montant de l'estimation arrêté", "article": "2014-1039/art11", "pattern": "montant estimé"},
            {"id": "financement", "text_fr": "Disponibilité des financements", "article": "2014-1039/art11", "pattern": "disponibilité des crédits"}]}),
    "pv_ouverture": ("Procès-verbal d'ouverture des offres", [
        HEAD, "Appel d'offres n° {{ref_ao}} — {{objet}}",
        "La commission d'ouverture des offres s'est réunie le {{date_ouverture}} à {{heure_ouverture}}, jour fixé comme date limite "
        "de réception des offres. Membres présents : {{membres_presents}}.",
        "1. Numéros d'ordre des plis, date d'arrivée et noms des participants : {{plis_recus}}",
        "2. Documents exigés et accompagnant les offres : {{documents_presentes}}",
        "3. Documents exigés mais non présentés ou dont la validité a expiré : {{documents_manquants}}",
        "4. Offres irrecevables et motifs : {{offres_irrecevables}}",
        "5. Délai accordé pour compléter les documents manquants : {{delai_complement}}",
        "Réserves des membres : {{reserves}}",
        "Le présent procès-verbal est signé par tous les membres présents séance tenante (article 61 du décret n° 2014-1039).",
        "Le président de la commission\n{{signataire}}"],
        {"ref_ao": "dossier", "objet": "dossier", "date_ouverture": "dossier (date d'ouverture)", "heure_ouverture": "saisie",
         "membres_presents": "saisie (commission)", "plis_recus": "proposition d'Amine à partir des offres jointes, à vérifier",
         "documents_presentes": "proposition d'Amine (art. 29 et 30), à vérifier", "documents_manquants": "proposition d'Amine, à vérifier",
         "offres_irrecevables": "décision de la commission", "delai_complement": "décision de la commission", "reserves": "saisie",
         "signataire": "saisie"},
        {"required_mentions": [
            {"id": "numeros", "text_fr": "Numéros d'ordre, date d'arrivée et participants", "article": "2014-1039/art61", "pattern": "numéros d.ordre"},
            {"id": "manquants", "text_fr": "Documents exigés non présentés", "article": "2014-1039/art61", "pattern": "non présentés"},
            {"id": "delai", "text_fr": "Délai accordé pour compléter les documents", "article": "2014-1039/art61", "pattern": "délai accordé"},
            {"id": "signature", "text_fr": "Signature par tous les membres présents", "article": "2014-1039/art61", "pattern": "signé par tous les membres"}]}),
    "rapport_evaluation": ("Rapport d'évaluation des offres", [
        HEAD, "Appel d'offres n° {{ref_ao}} — {{objet}}",
        "Composition de la commission d'évaluation : {{membres}}",
        "Méthodologie appliquée (celle du cahier des charges) : {{methodologie}}",
        "Vérification des documents administratifs et du cautionnement provisoire : {{verification_administrative}}",
        "Tableau comparatif des offres : {{tableau_comparatif}}",
        "Proposition de la commission au sujet de l'attribution du marché : {{proposition_attribution}}",
        "Réserves des membres : {{reserves}}",
        "Le présent rapport est signé par les membres de la commission (article 67 du décret n° 2014-1039).", SIGN],
        {"ref_ao": "dossier", "objet": "dossier", "membres": "saisie (décision de désignation)",
         "methodologie": "cahier des charges (critères publiés)", "verification_administrative": "proposition d'Amine, à vérifier",
         "tableau_comparatif": "proposition d'Amine (notation sur les critères publiés), à vérifier",
         "proposition_attribution": "décision de la commission (jamais proposée par Amine)", "reserves": "saisie",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [
            {"id": "methodologie", "text_fr": "Méthodologie du cahier des charges", "article": "2014-1039/art63", "pattern": "méthodologie"},
            {"id": "proposition", "text_fr": "Proposition au sujet de l'attribution", "article": "2014-1039/art67", "pattern": "au sujet de l.attribution"},
            {"id": "reserves", "text_fr": "Réserves des membres, le cas échéant", "article": "2014-1039/art67", "pattern": "réserves"},
            {"id": "signature", "text_fr": "Signature des membres", "article": "2014-1039/art67", "pattern": "signé par les membres"}]}),
    "transmission_controle": ("Transmission du dossier à la commission de contrôle", [
        HEAD, "À l'attention de : {{commission_controle}}",
        "Objet : appel d'offres n° {{ref_ao}} — {{objet}}",
        "Nous avons l'honneur de vous transmettre, pour examen et avis, le rapport d'évaluation accompagné de l'ensemble des offres "
        "et des cahiers des charges (article 70 du décret n° 2014-1039).",
        "Avis motivé de l'acheteur public sur le choix de l'attributaire et les prix proposés : {{avis_motive}}",
        "Pièces jointes : {{pieces_jointes}}",
        "L'avis de la commission est attendu dans un délai de vingt (20) jours à compter de la réception du dossier complet (article 72).", SIGN],
        {"commission_controle": "saisie", "ref_ao": "dossier", "objet": "dossier", "avis_motive": "saisie (Direction)",
         "pieces_jointes": "documents du dossier", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [
            {"id": "offres", "text_fr": "Ensemble des offres et cahiers des charges joints", "article": "2014-1039/art70", "pattern": "ensemble des offres"},
            {"id": "avis_motive", "text_fr": "Avis motivé sur l'attributaire et les prix", "article": "2014-1039/art71", "pattern": "avis motivé"},
            {"id": "delai20", "text_fr": "Délai d'avis de vingt jours", "article": "2014-1039/art72", "pattern": r"vingt \(20\) jours"}]}),
    "designation_commissions": ("Décision de désignation des commissions", [
        HEAD, "Décision n° {{numero_decision}}",
        "Le Président-Directeur Général de l'Agence Foncière Industrielle décide :",
        "Article 1 — La commission permanente d'ouverture des offres est composée de trois membres, dont son président : {{commission_ouverture}} (article 58).",
        "Article 2 — La commission d'évaluation des offres est composée de : {{commission_evaluation}} (article 63).",
        "Article 3 — La présente décision prend effet à compter du {{date_effet}}.", SIGN],
        {"numero_decision": "saisie", "commission_ouverture": "saisie", "commission_evaluation": "saisie", "date_effet": "saisie",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "trois_membres", "text_fr": "Commission d'ouverture de trois membres", "article": "2014-1039/art58",
                                "pattern": "trois membres"}]}),
    "rapport_special": ("Rapport spécial", [
        HEAD, "Appel d'offres n° {{ref_ao}} — {{objet}}",
        "Présentation générale de la commande, son opportunité, son efficacité et les modalités de son financement : {{presentation}}",
        "Éclaircissements sur le déroulement de la procédure : {{eclaircissements}}",
        "Le présent rapport spécial est soumis à la commission de contrôle des marchés compétente (article 169 du décret n° 2014-1039).", SIGN],
        {"ref_ao": "dossier", "objet": "dossier", "presentation": "rédaction proposée par Amine, à valider",
         "eclaircissements": "saisie", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "opportunite", "text_fr": "Opportunité, efficacité et financement", "article": "2014-1039/art169",
                                "pattern": "opportunité"}]}),
    "restitution_cautionnement_provisoire": ("Restitution du cautionnement provisoire", [
        HEAD, "{{soumissionnaire}}\n{{adresse_soumissionnaire}}",
        "Objet : appel d'offres n° {{ref_ao}} — restitution du cautionnement provisoire",
        "Votre offre n'ayant pas été retenue, nous vous restituons le cautionnement provisoire n° {{reference_caution}} "
        "(article 76 du décret n° 2014-1039).", SIGN],
        {"soumissionnaire": "saisie", "adresse_soumissionnaire": "saisie", "ref_ao": "dossier", "reference_caution": "saisie",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "caution", "text_fr": "Cautionnement provisoire restitué", "article": "2014-1039/art76",
                                "pattern": "cautionnement provisoire"}]}),
    "avis_relance": ("Avis de relance", [
        HEAD, "Avis de relance — appel d'offres n° {{ref_ao}}",
        "L'appel d'offres n° {{ref_ao}} relatif à {{objet}} ayant été déclaré infructueux, l'Agence le relance.",
        "Les offres sont déposées par TUNEPS au plus tard le {{date_limite}} (date limite de réception des offres).", SIGN],
        {"ref_ao": "dossier", "objet": "dossier", "date_limite": "saisie", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "date_limite", "text_fr": "Date limite de réception des offres", "article": None, "pattern": "date limite"}]}),
    "note_pdg": ("Note au Président-Directeur Général", [
        HEAD, "Note à l'attention de Monsieur le Président-Directeur Général",
        "Objet : appel d'offres n° {{ref_ao}} — {{objet}}",
        "Situation : {{situation}}", "Décision attendue : {{decision_attendue}}", SIGN],
        {"ref_ao": "dossier", "objet": "dossier", "situation": "rédaction proposée par Amine à partir des échéances, à valider",
         "decision_attendue": "saisie", "date_lettre": "date du jour", "signataire": "saisie"}, {}),
    "ordre_service": ("Ordre de service", [
        HEAD, "Ordre de service n° {{numero_ordre}}",
        "Marché n° {{ref_marche}} — {{objet}}\nTitulaire : {{titulaire}}",
        "Il est ordonné au titulaire : {{nature_ordre}}, à compter du {{date_effet}}.",
        "Délai contractuel d'exécution : {{delai_contractuel}}.", SIGN],
        {"numero_ordre": "saisie", "ref_marche": "dossier", "objet": "dossier", "titulaire": "saisie",
         "nature_ordre": "saisie (commencement, arrêt ou reprise)", "date_effet": "saisie", "delai_contractuel": "marché",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "date_effet", "text_fr": "Date d'effet de l'ordre", "article": None, "pattern": "à compter du"},
                               {"id": "delai", "text_fr": "Délai contractuel d'exécution", "article": None, "pattern": "délai contractuel"}]}),
    "mise_en_demeure": ("Mise en demeure", [
        HEAD, "Lettre recommandée\n{{titulaire}}\n{{adresse_titulaire}}",
        "Objet : marché n° {{ref_marche}} — {{objet}} — mise en demeure",
        "Nous constatons que vous n'avez pas rempli les obligations suivantes : {{manquements}}",
        "En application de l'article 119 du décret n° 2014-1039, nous vous mettons en demeure d'y satisfaire dans un délai de "
        "{{delai_jours}} jours à compter de la date de notification de la présente.",
        "Passé ce délai, l'Agence pourra résilier le marché ou faire exécuter les prestations aux frais du titulaire, conformément "
        "à la réglementation en vigueur.", SIGN],
        {"titulaire": "saisie", "adresse_titulaire": "saisie", "ref_marche": "dossier", "objet": "dossier",
         "manquements": "rédaction proposée par Amine à partir de l'analyse d'exécution, à valider",
         "delai_jours": "saisie (au moins 10 jours, art. 119)", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [
            {"id": "recommandee", "text_fr": "Envoi par lettre recommandée", "article": "2014-1039/art119", "pattern": "lettre recommandée"},
            {"id": "delai", "text_fr": "Délai d'au moins dix jours", "article": "2014-1039/art119", "pattern": r"délai de \d+ jours"},
            {"id": "resiliation", "text_fr": "Conséquence : résiliation ou exécution aux frais du titulaire", "article": "2014-1039/art119",
             "pattern": "résilier"}]},
        {"delai_jours": {"min": 10, "article": "2014-1039/art119",
                         "message": "Le délai de la mise en demeure ne peut être inférieur à dix jours (art. 119)."}}),
    "pv_reception": ("Procès-verbal de réception", [
        HEAD, "Marché n° {{ref_marche}} — {{objet}}\nTitulaire : {{titulaire}}",
        "Réception {{type_reception}} prononcée le {{date_reception}}. Réserves : {{reserves}}.",
        "Membres de la commission de réception : {{membres}}", SIGN],
        {"ref_marche": "dossier", "objet": "dossier", "titulaire": "saisie", "type_reception": "saisie (provisoire ou définitive)",
         "date_reception": "saisie", "reserves": "saisie", "membres": "saisie", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "date", "text_fr": "Date de la réception (point de départ des délais de garantie)",
                                "article": "2014-1039/art111", "pattern": "prononcée le"}]}),
    "avenant": ("Avenant", [
        HEAD, "Avenant n° {{numero_avenant}} au marché n° {{ref_marche}} — {{objet}}",
        "Entre l'Agence Foncière Industrielle et {{titulaire}}.",
        "Objet de l'avenant : {{objet_avenant}}", "Incidence financière : {{incidence}}. Incidence sur le délai : {{incidence_delai}}.", SIGN],
        {"numero_avenant": "saisie", "ref_marche": "dossier", "objet": "dossier", "titulaire": "saisie", "objet_avenant": "saisie",
         "incidence": "saisie", "incidence_delai": "saisie", "date_lettre": "date du jour", "signataire": "saisie"}, {}),
    "mainlevee": ("Mainlevée du cautionnement définitif", [
        HEAD, "{{titulaire}}\n{{adresse_titulaire}}",
        "Objet : marché n° {{ref_marche}} — restitution du cautionnement définitif et de la retenue de garantie",
        "La réception définitive ayant été prononcée le {{date_reception_definitive}} et le titulaire s'étant acquitté de toutes ses "
        "obligations, le cautionnement définitif n° {{reference_caution}} est restitué (articles 108 et 111 du décret n° 2014-1039).", SIGN],
        {"titulaire": "saisie", "adresse_titulaire": "saisie", "ref_marche": "dossier", "date_reception_definitive": "saisie",
         "reference_caution": "saisie", "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "obligations", "text_fr": "Titulaire acquitté de toutes ses obligations", "article": "2014-1039/art108",
                                "pattern": "toutes ses obligations"}]}),
    "reglement_definitif": ("Règlement définitif", [
        HEAD, "Marché n° {{ref_marche}} — {{objet}}\nTitulaire : {{titulaire}}",
        "Montant du marché et de ses avenants : {{montant_marche}}. Montant des prestations réalisées : {{montant_realise}}.",
        "Pénalités : {{penalites}}. Solde : {{solde}}.",
        "Le dossier de règlement définitif est soumis à la commission de contrôle des marchés compétente dans un délai maximum de "
        "quatre-vingt-dix (90) jours à compter de la réception définitive, prononcée le {{date_reception_definitive}} (article 104).", SIGN],
        {"ref_marche": "dossier", "objet": "dossier", "titulaire": "saisie", "montant_marche": "saisie", "montant_realise": "saisie",
         "penalites": "analyse d'exécution (indicatives), à confirmer", "solde": "saisie", "date_reception_definitive": "saisie",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "delai90", "text_fr": "Délai de quatre-vingt-dix jours", "article": "2014-1039/art104",
                                "pattern": r"quatre-vingt-dix \(90\) jours"}]}),
    "lettre_pieces_manquantes": ("Demande de documents manquants", [
        HEAD, "{{soumissionnaire}}\n{{adresse_soumissionnaire}}",
        "Objet : appel d'offres n° {{ref_ao}} — {{objet}} — documents manquants",
        "La commission d'ouverture des offres, réunie le {{date_ouverture}}, a constaté que votre offre ne comporte pas les documents "
        "exigés suivants : {{pieces_manquantes}}",
        "Nous vous invitons à les fournir au plus tard le {{date_limite_complement}}, par lettre recommandée, par rapid-poste ou "
        "directement au bureau d'ordre de l'Agence, sous peine d'élimination de votre offre (article 60 du décret n° 2014-1039).",
        "Le président de la commission d'ouverture des offres\n{{signataire}}"],
        {"soumissionnaire": "saisie (PV d'ouverture)", "adresse_soumissionnaire": "saisie", "ref_ao": "dossier", "objet": "dossier",
         "date_ouverture": "dossier (date d'ouverture)", "pieces_manquantes": "PV d'ouverture (liste des pièces manquantes)",
         "date_limite_complement": "saisie (délai fixé par le président)", "signataire": "saisie (président de la commission)"},
        {"required_mentions": [
            {"id": "moyens", "text_fr": "Moyens de réponse : lettre recommandée, rapid-poste ou bureau d'ordre", "article": "2014-1039/art60",
             "pattern": "rapid-poste"},
            {"id": "elimination", "text_fr": "Sous peine d'élimination de l'offre", "article": "2014-1039/art60", "pattern": "sous peine d.élimination"},
            {"id": "delai", "text_fr": "Délai prescrit", "article": "2014-1039/art60", "pattern": "au plus tard le"}]}),
    "lettre_offre_anormalement_basse": ("Demande de précisions sur une offre anormalement basse", [
        HEAD, "{{soumissionnaire}}\n{{adresse_soumissionnaire}}",
        "Objet : appel d'offres n° {{ref_ao}} — {{objet}} — demande de précisions",
        "La commission d'évaluation a relevé que les prix de votre offre pour les postes suivants paraissent anormalement bas : "
        "{{postes_concernes}}",
        "Conformément à l'article 65 du décret n° 2014-1039, nous vous demandons par écrit les précisions et justifications que vous "
        "jugerez utiles, au plus tard le {{date_reponse}}. Aucune décision n'est prise avant l'examen de vos justifications.", SIGN],
        {"soumissionnaire": "saisie", "adresse_soumissionnaire": "saisie", "ref_ao": "dossier", "objet": "dossier",
         "postes_concernes": "tableau comparatif (proposition d'Amine), à vérifier", "date_reponse": "saisie",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [
            {"id": "par_ecrit", "text_fr": "Précisions demandées par écrit", "article": "2014-1039/art65", "pattern": "par écrit les précisions"},
            {"id": "avant_decision", "text_fr": "Aucun rejet avant vérification des justifications", "article": "2014-1039/art65",
             "pattern": "aucune décision"}]}),
    "lettre_motifs_rejet": ("Information des motifs de rejet", [
        HEAD, "{{soumissionnaire}}\n{{adresse_soumissionnaire}}",
        "Objet : appel d'offres n° {{ref_ao}} — {{objet}}",
        "Suite à la décision de la commission enregistrée le {{date_decision}}, nous vous informons que votre offre n'a pas été "
        "retenue pour les motifs suivants : {{motifs_rejet}}",
        "Cette information vous est donnée par écrit en application de l'article 62 du décret n° 2014-1039.", SIGN],
        {"soumissionnaire": "saisie", "adresse_soumissionnaire": "saisie", "ref_ao": "dossier", "objet": "dossier",
         "date_decision": "dossier (décision enregistrée par une personne)", "motifs_rejet": "décision de la commission (jamais rédigée par Amine)",
         "date_lettre": "date du jour", "signataire": "saisie"},
        {"required_mentions": [{"id": "motifs", "text_fr": "Motifs du rejet communiqués par écrit", "article": "2014-1039/art62",
                                "pattern": "pour les motifs suivants"}]}),
    # Arabic versions (story 198), to be checked by B's human.
    "convocation_ar": ("استدعاء لجنة فتح العروض", [
        HEAD_AR, "طلب العروض عدد {{ref_ao}} — {{objet}}",
        "يتشرف رئيس لجنة فتح العروض بدعوتكم لحضور جلسة فتح العروض يوم {{date_seance}} بـ {{lieu}} (الفصل 58 من الأمر عدد 1039 لسنة 2014).",
        SIGN_AR],
        {"ref_ao": "dossier", "objet": "dossier", "date_seance": "saisie", "lieu": "saisie", "date_lettre": "date du jour",
         "signataire": "saisie"}, {}),
    "prorogation_ar": ("طلب التمديد في صلوحية العروض", [
        HEAD_AR, "{{soumissionnaire}}",
        "الموضوع: طلب العروض عدد {{ref_ao}} — {{objet}}",
        "تنتهي صلوحية عرضكم بتاريخ {{date_validite_actuelle}}. نطلب منكم التمديد في صلوحيته وفي صلوحية الضمان الوقتي "
        "إلى غاية {{date_validite_nouvelle}}، مع موافاتنا بموافقتكم كتابيا في أجل أقصاه {{date_reponse}} (الفصل 54 من الأمر عدد 1039 لسنة 2014).",
        SIGN_AR],
        {"soumissionnaire": "saisie", "ref_ao": "dossier", "objet": "dossier", "date_validite_actuelle": "règle J120",
         "date_validite_nouvelle": "saisie", "date_reponse": "saisie", "date_lettre": "date du jour", "signataire": "saisie"}, {}),
}

# New catalogue documents (the letters and the Arabic versions); others already exist and get their modèle and mentions.
NEW_DOCUMENTS = {
    "lettre_pieces_manquantes": {"label_fr": "Demande de documents manquants aux soumissionnaires", "label_ar": "طلب الوثائق المنقوصة",
                                 "phase": "passation", "basis": ["2014-1039/art60"], "tier": "Should"},
    "lettre_offre_anormalement_basse": {"label_fr": "Demande de précisions sur une offre anormalement basse",
                                        "label_ar": "طلب توضيحات حول عرض منخفض بشكل غير عادي", "phase": "passation",
                                        "basis": ["2014-1039/art65"], "tier": "Should"},
    "lettre_motifs_rejet": {"label_fr": "Information des soumissionnaires des motifs de rejet", "label_ar": "إعلام العارضين بأسباب الرفض",
                            "phase": "passation", "basis": ["2014-1039/art62"], "tier": "Could",
                            "guard": "Rédigée seulement après la décision de la commission enregistrée par une personne."},
    "convocation_ar": {"label_fr": "Convocation de la commission d'ouverture (arabe)", "label_ar": "استدعاء لجنة فتح العروض",
                       "phase": "passation", "basis": ["2014-1039/art58"], "tier": "Could", "lang": "ar"},
    "prorogation_ar": {"label_fr": "Demande de prorogation de la validité des offres (arabe)", "label_ar": "طلب التمديد في صلوحية العروض",
                       "phase": "passation", "basis": ["2014-1039/art54"], "tier": "Could", "lang": "ar"},
}

# Cover mails: subject and body with the attached modèle's slots.
MAILS = {
    "courriel_pieces_manquantes": ("lettre_pieces_manquantes", "Documents manquants — appel d'offres {ref_ao}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint la demande de la commission d'ouverture des offres relative aux documents "
        "manquants de votre offre pour l'appel d'offres {ref_ao}. Les documents sont attendus au plus tard le {date_limite_complement}, "
        "par lettre recommandée, rapid-poste ou au bureau d'ordre de l'Agence.\n\nCordialement,\n{signataire}"),
    "courriel_offre_anormalement_basse": ("lettre_offre_anormalement_basse", "Demande de précisions — appel d'offres {ref_ao}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint notre demande de précisions sur les prix de votre offre pour l'appel d'offres "
        "{ref_ao}. Votre réponse écrite est attendue au plus tard le {date_reponse}.\n\nCordialement,\n{signataire}"),
    "courriel_transmission_controle": ("transmission_controle", "Transmission du rapport d'évaluation — appel d'offres {ref_ao}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint la lettre de transmission du rapport d'évaluation de l'appel d'offres {ref_ao} "
        "relatif à {objet}. Le dossier complet est déposé selon les modalités de la commission.\n\nCordialement,\n{signataire}"),
    "courriel_motifs_rejet": ("lettre_motifs_rejet", "Résultat de l'appel d'offres {ref_ao}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint la lettre vous informant des motifs pour lesquels votre offre à l'appel d'offres "
        "{ref_ao} n'a pas été retenue.\n\nCordialement,\n{signataire}"),
    "courriel_restitution_offres": ("restitution_cautionnement_provisoire", "Restitution du cautionnement provisoire — {ref_ao}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint la lettre de restitution de votre cautionnement provisoire pour l'appel "
        "d'offres {ref_ao}.\n\nCordialement,\n{signataire}"),
    "courriel_note_dg": ("synthese_dg", "Synthèse des marchés critiques — {date_lettre}",
        "Monsieur le Président-Directeur Général,\n\nVeuillez trouver ci-jointe la synthèse des marchés critiques au {date_lettre}, "
        "avec les risques et les décisions attendues.\n\nRespectueusement,\nLe chef du service des marchés"),
    "courriel_ordre_service": ("ordre_service", "Ordre de service n° {numero_ordre} — marché {ref_marche}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-joint l'ordre de service n° {numero_ordre} relatif au marché {ref_marche}, "
        "prenant effet à compter du {date_effet}.\n\nCordialement,\n{signataire}"),
    "courriel_mise_en_demeure": ("mise_en_demeure", "Mise en demeure — marché {ref_marche}",
        "Madame, Monsieur,\n\nCopie pour information de la mise en demeure adressée par lettre recommandée au titre du marché "
        "{ref_marche} (délai de {delai_jours} jours). Seule la lettre recommandée fait foi.\n\nCordialement,\n{signataire}"),
    "courriel_restitution_garantie": ("mainlevee", "Restitution du cautionnement définitif — marché {ref_marche}",
        "Madame, Monsieur,\n\nVeuillez trouver ci-jointe la mainlevée du cautionnement définitif du marché {ref_marche}.\n\n"
        "Cordialement,\n{signataire}"),
}


def dump_catalogue(catalogue):
    """The catalogue's own layout: one document or mail per line."""
    def line(row):  # one object per line; a document's required mentions one per line, as the file was written by hand
        parts = []
        for key, value in row.items():
            if key == "required_mentions" and value:
                inner = ",\n".join("    " + json.dumps(m, ensure_ascii=False) for m in value)
                parts.append('\n   "required_mentions": [\n' + inner + "\n   ]")
            elif key == "subject":  # a mail's subject and body on their own line
                parts.append('\n   "subject": ' + json.dumps(value, ensure_ascii=False))
            else:
                parts.append(json.dumps(key) + ": " + json.dumps(value, ensure_ascii=False))
        return "  {" + ", ".join(parts).replace(", \n", ",\n") + "}"
    rows = lambda key: ",\n".join(line(row) for row in catalogue[key])
    return ('{\n "note": ' + json.dumps(catalogue["note"], ensure_ascii=False) + ',\n "documents": [\n' + rows("documents")
            + '\n ],\n "courriels": [\n' + rows("courriels") + '\n ]\n}\n')


def main():
    slots_path, catalogue_path = MODELES / "slots.json", ROOT / "data" / "documents.json"
    slots = json.loads(slots_path.read_text(encoding="utf-8"))
    catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))
    documents = {row["id"]: row for row in catalogue["documents"]}
    for name, spec in MODELS.items():
        title, paragraphs, fields, fields_catalogue = spec[:4]
        checks = spec[4] if len(spec) > 4 else None
        write_document(MODELES / f"{name}.docx", title, paragraphs, draft=True)
        slots[name] = {"file": f"{name}.docx", "note": "Modèle provisoire (fictif) à remplacer par le modèle de l'AFI.",
                       "slots": {key: {"source": source, "kind": "text"} for key, source in fields.items()}}
        if checks:
            slots[name]["checks"] = checks
        if name in NEW_DOCUMENTS and name not in documents:
            row = {"id": name, **NEW_DOCUMENTS[name], "tuneps_screen": None, "format": "docx",
                   "lang": NEW_DOCUMENTS[name].get("lang", "fr"), "required_mentions": [], "ai_sections": [], "modele": name}
            catalogue["documents"].append(row)
            documents[name] = row
        row = documents[name]
        row["modele"] = name
        row.update(fields_catalogue)
    for mail in catalogue["courriels"]:
        if mail["id"] in MAILS:
            attaches, subject, body = MAILS[mail["id"]]
            mail.update(attaches=[attaches], subject=subject, body=body)
    slots_path.write_text(json.dumps(slots, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    catalogue_path.write_text(dump_catalogue(catalogue), encoding="utf-8")
    print(len(MODELS), "modèles;", sum(1 for d in catalogue["documents"] if d.get("modele")), "documents with a modèle")


if __name__ == "__main__":
    main()
