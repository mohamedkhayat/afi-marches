"""Business assistants register existing tools over the shared model client."""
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


REGISTRY = {
    "marches": Assistant(
        "marches", "Assistant marchés", "مساعد الصفقات العمومية",
        "Préparation, passation, exécution et contrôle des marchés publics de l'AFI",
        {name: deferred(module, function) for name, module, function in [
            ("compute", "afi.rules", "compute"), ("check_procedure", "afi.procedure", "check_procedure"),
            ("prepare", "afi.passation", "prepare"), ("analyse", "afi.execution", "analyse"),
            ("critical", "afi.dg", "critical"), ("score_offers", "afi.criteria", "score_offers"),
            ("legal.answer", "afi.agent.legal", "answer"), ("extract", "afi.agent.extract", "extract"),
            ("draft", "afi.agent.draft", "draft"), ("check_pieces", "afi.agent.checks", "check_pieces"),
            ("extract_criteria", "afi.agent.extract", "extract_criteria"),
            ("extract_offers", "afi.agent.extract", "extract_offers"),
            ("toc", "afi.agent.legal", "toc"), ("open_articles", "afi.agent.legal", "open_articles"),
            ("correct_date", "afi.proposals", "correct_from_conversation"),
        ]}, ("prorogation", "convocation", "relance_evaluation", "synthese_dg"),
        "All figures come from tools or quoted documents. Ask for missing facts. Human validation is required.",
    ),
    "foncier": Assistant("foncier", "Assistant foncier", "مساعد الأراضي الصناعية",
        "Recherche et commercialisation des terrains et lots industriels de l'AFI (zone, superficie, prix, activité) "
        "— exemple d'extension à implémenter", {}, (), "Assistant en préparation."),
    "recrutement": Assistant("recrutement", "Assistant recrutement", "مساعد الانتداب",
        "Processus de recrutement — exemple d'extension à implémenter", {}, (), "Assistant en préparation."),
}
