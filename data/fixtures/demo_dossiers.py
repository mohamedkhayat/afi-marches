"""Fictional dossiers for trying the assistant without the AFI tracker.

Everything here is invented: objects, dates, bidders (« Soumissionnaire fictif A ») and amounts. The references
reuse the grid's numbering (AO 11/2026…) so the jury questions find a dossier, and each objet says
« DÉMONSTRATION SYNTHÉTIQUE » so no screen can be mistaken for AFI data. Dates are chosen relative to the demo day
(AFI_TODAY=2026-11-28) to trigger every alert the rules know.

    uv run python data/fixtures/demo_dossiers.py runs/demo.db [--reset]
"""
from datetime import date
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from afi import documents, store  # noqa: E402
from afi.agent import draft  # noqa: E402
from afi.api import create_app  # noqa: E402
from afi.db import Audit, Base, DateRef, Dossier, Lot, make_sessionmaker  # noqa: E402

FIXTURES = Path(__file__).parent
TODAY = date(2026, 11, 28)
ACTOR = "Démo synthétique"
TAG = "DÉMONSTRATION SYNTHÉTIQUE — "


def fact(kind, value, confirmed=True, doubt=None):
    return DateRef(kind=kind, value=value, confirmed=confirmed, doubt=doubt,
                   source="jeu de démonstration synthétique" if confirmed else "date prévisionnelle (fictive)")


def lots(*amounts):
    return [Lot(num=n, attributaire=f"Soumissionnaire fictif {chr(64 + n)}", amount=amount)
            for n, amount in enumerate(amounts, 1)]


# ref, objet, nature, dates, lots, extra fields, fixture documents, drafts
DOSSIERS = [
    ("AO 11/2026", "fournitures de bureau et consommables", "Fournitures",
     [fact("opening", date(2026, 8, 10)), fact("eval_sent", date(2026, 8, 19))],
     lots(48_000, 52_500, 61_200), {},
     ["pv_ouverture_ao11.docx", "cahier_criteres.docx", "offre_1.docx", "offre_2.docx", "offre_3.docx",
      "rapport_evaluation.docx", "dossier_consultation_incomplet.docx"], ["prorogation", "relance_evaluation"]),
    ("AO 10/2026", "entretien des espaces verts des zones industrielles", "Services",
     [fact("opening", date(2026, 9, 1)), fact("eval_sent", date(2026, 9, 8)), fact("eval_received", date(2026, 9, 21))],
     lots(95_000), {}, [], []),
    ("AO 14/2026", "nettoyage des locaux du siège", "Services",
     [fact("opening", date(2026, 9, 5)), fact("eval_sent", date(2026, 9, 10)), fact("eval_received", date(2026, 9, 22))],
     lots(72_000, 64_800), {}, [], ["prorogation"]),
    ("AO 15/2026", "études géotechniques d'une zone industrielle", "Études",
     [fact("opening", date(2026, 9, 8)), fact("eval_sent", date(2026, 9, 15))],
     lots(180_000), {}, [], []),
    ("AO 03/2026", "travaux de voirie et réseaux divers", "Travaux",
     [fact("opening", date(2026, 5, 12)), fact("eval_sent", date(2026, 5, 20)), fact("eval_received", date(2026, 6, 10))],
     lots(1_250_000), {"cm_decision": "Approuvé (fictif)"}, [], []),
    ("AO 18/2026", "acquisition de 50 ordinateurs", "Fournitures",
     [fact("opening", date(2026, 11, 20))], [], {}, [], []),
    ("AO 21/2026", "acquisition de véhicules utilitaires", "Fournitures",
     [fact("opening", date(2027, 1, 15), confirmed=False, doubt="Date du plan prévisionnel, à confirmer")], [], {}, [], []),
    ("AO 22/2026", "maintenance des ascenseurs", "Services", [], [], {"hors_plan": True}, [], []),
    ("M 04/2025", "aménagement d'une zone industrielle (exécution)", "Travaux",
     [fact("opening", date(2025, 6, 3)), fact("eval_sent", date(2025, 6, 10)), fact("eval_received", date(2025, 6, 24)),
      fact("signature", date(2026, 3, 1))],
     lots(2_400_000), {"cm_decision": "Approuvé (fictif)", "contract_days": 200}, [], []),
    ("DEMO OCR", "dossier vide pour essayer l'OCR d'un PV photographié", None, [], [], {}, [], []),
]


def seed(db_path, reset=False):
    db_path = Path(db_path)
    url = "sqlite:///" + db_path.resolve().as_posix()
    if reset and db_path.exists():
        # Empty the tables rather than delete the file: OneDrive or a running server may hold it open.
        from sqlalchemy import create_engine
        engine = create_engine(url)
        Base.metadata.drop_all(engine)
        engine.dispose()
    create_app(url)  # creates the tables
    sessions = make_sessionmaker(url)
    with sessions() as session:
        if session.query(Dossier).count():
            print("Base déjà remplie, rien à faire (--reset pour recommencer) :", db_path)
            return
        for ref, objet, nature, dates, bidders, extra, files, modeles in DOSSIERS:
            dossier = Dossier(ref=ref, objet=TAG + objet, nature=nature, **extra)
            dossier.dates, dossier.lots = dates, bidders
            session.add(dossier)
            session.flush()
            for name in files:
                documents.upload(session, dossier, name, (FIXTURES / name).read_bytes(), ACTOR)
            for modele in modeles:
                draft.save(session, dossier.id, draft.draft(modele, store.dossier_view(dossier, TODAY), today=TODAY), ACTOR)
        from afi.alarmes import Contact  # module 30: fictional staff contacts, consent given, example.org addresses
        from datetime import datetime
        session.add_all([Contact(user="S. Ben Ali", role="charge", email="charge@example.org", phone="+21600000001",
                                 canaux=["email", "sms"], consent_at=datetime(2026, 11, 1)),
                         Contact(user="Chef du service des marchés", role="chef_service", email="chef@example.org",
                                 phone="+21600000002", canaux=["email", "sms"], consent_at=datetime(2026, 11, 1))])
        session.add(Audit(actor=ACTOR, action="seed", target="demo",
                          after="Dossiers, montants et soumissionnaires entièrement fictifs"))
        session.commit()
        for item in store.portfolio(session, TODAY)["items"]:
            print(f"{item['ref']:<12} phase {item['phase']}  {item['state']:<6} {item['objet'][len(TAG):]}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    seed(sys.argv[1], reset="--reset" in sys.argv)
