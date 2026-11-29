"""Tools of the Direction Générale assistant (brief §1.1, BF16): indicators, ranking, synthesis and simulation.
Every figure comes from workstream A's code (afi.store, afi.dg, afi.simulate). This module names and defines each
indicator so the dashboard is traceable, and hands the synthesis over as a Word draft to validate."""
from datetime import date

from sqlalchemy import select

from .. import store
from ..db import Dossier

PENDING = {"status": "unavailable", "code": "workstream_a_pending"}
# Indicator → (label, definition). The values come from afi.store.portfolio; nothing here computes them.
DEFINITIONS = {
    "total": ("Dossiers suivis", "Nombre de dossiers du portefeuille"),
    "late": ("En retard", "Dossiers dont l'échéance la plus urgente est dépassée"),
    "soon": ("Sous 14 jours", "Dossiers dont l'échéance la plus urgente tombe dans les 14 jours"),
    "provisional": ("Dates provisoires", "Dossiers dont une échéance repose sur une date non confirmée"),
    "j120_expired": ("Offres expirées avant signature", "Dossiers dont la validité des offres (J120) est dépassée sans marché signé"),
    "programmes": ("Programmés", "Dossiers au stade de la programmation"),
    "realises": ("Attribués", "Dossiers approuvés par la commission ou plus avancés, hors infructueux"),
    "infructueux": ("Infructueux", "Procédures déclarées infructueuses"),
    "non_programmes": ("Hors plan", "Procédures non inscrites au plan prévisionnel"),
    "amount": ("Montant suivi (TND)", "Somme des montants des lots, attribués ou estimés"),
}


def views(session, today):
    return [store.dossier_view(row, today) for row in session.scalars(select(Dossier).order_by(Dossier.id))]


def portfolio_kpis(*, session, today):
    kpi = store.portfolio(session, today)["kpi"]
    return {"today": today.isoformat(), "status": "calculé par l'application (afi.store.portfolio)",
            "indicators": [{"id": key, "label": label, "value": kpi[key], "definition": definition}
                           for key, (label, definition) in DEFINITIONS.items() if key in kpi]}


def dg_synthesis(*, session, today):
    """A's ranking and the synthese_dg slots it fills; the Word file is served by A's GET /api/dg/synthese."""
    try:
        from ..dg import critical, synthese  # workstream A
    except ImportError:
        return {**PENDING, "tool": "dg_synthesis"}
    ranked = critical(views(session, today))
    slots = synthese(ranked, today)
    return {"ranking": [{"ref": row["ref"], "score": row["score"], "next_action": row["next_action"], "owner": row["owner"],
                         "reasons": [{"kind": reason["kind"], "detail": reason["detail"], "echeance": reason["echeance"]}
                                     for reason in row["reasons"]]} for row in ranked],
            "kpis": slots["kpis"]["value"], "recommandations": slots["recommandations"]["value"],
            "document": {"label": "Synthèse pour la Direction Générale (Word, projet à valider)",
                         "href": "/api/dg/synthese?format=docx"},
            "status": "projet_a_valider"}


def simulate(meeting, *, session, today):
    """« Si la commission se réunit le X » : A's simulation, which never writes."""
    try:
        from ..simulate import simulate as run  # workstream A
    except ImportError:
        return {**PENDING, "tool": "simulate"}
    return run(views(session, today), date.fromisoformat(str(meeting)), today)


def plan_nouveau_projet(need, *, session, today):
    """« On a un nouveau projet » (stories 169–170): A's propose_line asks for what is missing; once complete, the line goes
    into the year's draft révision (opened if needed), never into the validated plan."""
    try:
        from .. import plan  # workstream A
    except ImportError:
        return {**PENDING, "tool": "plan_nouveau_projet"}
    proposed = plan.propose_line(dict(need or {}), today)
    if proposed["missing"]:
        return {"missing": proposed["missing"], "status": "à compléter"}
    year = date.fromisoformat(proposed["ligne"]["jalons"]["publication"]).year
    version = plan.open_revision(session, year, "nouveau projet proposé par Amine", "Amine")
    row = plan.add_line(session, version, proposed["ligne"], "nouveau projet (proposition d'Amine, à valider)", "Amine")
    return {"status": "projet_de_revision", "year": year, "revision": version.revision, "ligne": plan.ligne_dict(row),
            "procedure": proposed["procedure"], "warnings": proposed["warnings"],
            "note": "Ligne ajoutée au projet de révision : le chef de service la valide avant toute publication."}
