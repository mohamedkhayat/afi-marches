"""Business assistants register existing tools over the shared model client.

The AFI brief (§1.1) names three assistants: passation, suivi de l'exécution and Direction Générale. They are
registry entries with their own scope, tools and modèles, children of « marches »: one conversation routes each
question to the right one and says which answered, so nobody has to pick. A new business process is a new entry.
"""
import json
from pathlib import Path
from dataclasses import dataclass
from importlib import import_module
from importlib.util import find_spec


def deferred(module_name, name):
    def target():
        return getattr(import_module(module_name), name)

    def call(**arguments):
        try:
            function = target()
        except ModuleNotFoundError as error:
            if error.name != module_name:
                raise
            return {"status": "unavailable", "code": "workstream_a_pending", "tool": name}
        return function(**arguments)
    call.tool_module = module_name
    call.target = target  # the real function, so a caller can pass exactly the parameters it declares
    return call


def tool_availability(assistant):
    return {name: find_spec(tool.tool_module) is not None for name, tool in assistant.tools.items()}


@dataclass(frozen=True)
class Assistant:
    id: str
    name_fr: str
    name_ar: str
    scope: str
    tools: dict
    modeles: tuple
    prompt: str
    parent: str | None = None  # a specialist answers inside its parent's conversation
    persona: dict | None = None  # name, greeting, avatar, voices (SPEC module 26); optional for other entries


TOOLS = {name: deferred(module, function) for name, module, function in [
    ("compute", "afi.rules", "compute"), ("check_procedure", "afi.procedure", "check_procedure"),
    ("prepare", "afi.passation", "prepare"), ("analyse", "afi.agent.suivi", "situation"),
    ("critical", "afi.dg", "critical"), ("score_offers", "afi.criteria", "score_offers"),
    ("legal.answer", "afi.agent.legal", "answer"), ("extract", "afi.agent.extract", "extract"),
    ("draft", "afi.agent.draft", "draft"), ("check_pieces", "afi.agent.checks", "check_pieces"),
    ("extract_criteria", "afi.agent.extract", "extract_criteria"),
    ("extract_offers", "afi.agent.extract", "extract_offers"),
    ("toc", "afi.agent.legal", "toc"), ("open_articles", "afi.agent.legal", "open_articles"),
    ("correct_date", "afi.proposals", "correct_from_conversation"),
    ("compare_offers", "afi.agent.checks", "compare_offers"), ("check_criteria", "afi.agent.checks", "check_criteria"),
    ("execution_deadlines", "afi.agent.suivi", "execution_deadlines"),
    ("portfolio_kpis", "afi.agent.pilotage", "portfolio_kpis"), ("dg_synthesis", "afi.agent.pilotage", "dg_synthesis"),
    ("simulate", "afi.agent.pilotage", "simulate"),
    ("plan_nouveau_projet", "afi.agent.pilotage", "plan_nouveau_projet"), ("edit_draft", "afi.agent.edit", "propose_edit"),
]}
LEGAL = ("legal.answer", "toc", "open_articles")
RULE = "All figures come from tools or quoted documents. Ask for missing facts. Human validation is required."


# Amine (أمين, « trustworthy »): the agent's name and greeting live here, so renaming him or changing his voice needs no
# code. The voices are the male Piper voices chosen in SPEC module 26 (used once the voice module lands).
AMINE = {
    "name_fr": "Amine", "name_ar": "أمين", "avatar": "A",
    "greeting_fr": "Bonjour, je suis Amine. Je prépare, vérifie et explique les marchés publics de l'AFI ; la décision vous revient.",
    "greeting_ar": "مرحبا، أنا أمين. أُعِدّ صفقات الوكالة العمومية وأتثبّت منها وأشرحها، والقرار يعود إليكم.",
    "greeting_en": "Hello, I am Amine. I prepare, check and explain the AFI's public procurement; the decision is yours.",
    "voices": {"fr": "fr_FR-upmc-medium:pierre", "ar": "ar_JO-clartts-medium", "en": "en_US-joe-medium"},
}


def pick(*names):
    return {name: TOOLS[name] for name in names}


REGISTRY = {
    "marches": Assistant(
        "marches", "Assistant marchés", "مساعد الصفقات العمومية",
        "Préparation, passation, exécution et contrôle des marchés publics de l'AFI",
        dict(TOOLS), tuple(json.loads((Path(__file__).resolve().parents[2] / "data" / "modeles" / "slots.json").read_text(encoding="utf-8"))),
        RULE + " Route each question to the specialist whose scope fits it.",
        persona=AMINE,
    ),
    "passation": Assistant(
        "passation", "Assistant passation des marchés", "مساعد إبرام الصفقات",
        "Programmation ; définition du besoin ; estimation ; choix et sécurisation de la procédure et de la commission ; "
        "préparation et vérification des dossiers ; publicité ; réception et ouverture des offres ; évaluation et "
        "comparaison des offres ; avis et attribution ; approbation, signature et notification",
        pick("prepare", "plan_nouveau_projet", "check_procedure", "check_pieces", "compare_offers", "check_criteria", "extract",
             "extract_criteria",
             "extract_offers", "score_offers",
             "compute", "correct_date", "draft", "edit_draft", *LEGAL),
        ("convocation", "prorogation", "relance_evaluation", "cahier_des_charges", "avis_appel_offres", "avis_plan", "note_estimation", "pv_ouverture", "rapport_evaluation", "transmission_controle", "lettre_pieces_manquantes", "lettre_offre_anormalement_basse", "lettre_motifs_rejet", "designation_commissions", "rapport_special", "restitution_cautionnement_provisoire", "avis_relance", "convocation_ar", "prorogation_ar"), RULE, parent="marches",
    ),
    "execution": Assistant(
        "execution", "Assistant suivi de l'exécution", "مساعد متابعة التنفيذ",
        "Ordres de service ; délais contractuels ; avancement physique et financier ; décomptes ; pénalités ; garanties ; "
        "avenants ; réceptions ; règlement définitif",
        pick("analyse", "execution_deadlines", "compute", "correct_date", "extract", "draft", *LEGAL),
        ("ordre_service", "mise_en_demeure", "pv_reception", "avenant", "mainlevee", "reglement_definitif"), RULE, parent="marches",
    ),
    "direction_generale": Assistant(
        "direction_generale", "Assistant Direction Générale", "مساعد الإدارة العامة",
        "Vue consolidée du portefeuille ; indicateurs ; retards ; risques ; engagements et paiements ; décisions "
        "attendues ; simulations documentées",
        pick("critical", "portfolio_kpis", "dg_synthesis", "simulate", "compute", "draft", *LEGAL), ("synthese_dg", "note_pdg", "transmission_plan"), RULE,
        parent="marches",
    ),
    "foncier": Assistant("foncier", "Assistant foncier", "مساعد الأراضي الصناعية",
        "Recherche et commercialisation des terrains et lots industriels de l'AFI (zone, superficie, prix, activité) "
        "— exemple d'extension à implémenter", {}, (), "Assistant en préparation."),
    "recrutement": Assistant("recrutement", "Assistant recrutement", "مساعد الانتداب",
        "Processus de recrutement — exemple d'extension à implémenter", {}, (), "Assistant en préparation."),
}


def specialists(assistant_id):
    return {key: entry for key, entry in REGISTRY.items() if entry.parent == assistant_id}
