"""Document catalogue and studio (SPEC module 31): catalogue, documents attendus, mentions checklist, TUNEPS values and cover
mails that a person sends from their own mailbox."""
from datetime import date
from email import message_from_bytes, policy
import json
from pathlib import Path
import re

import pytest
from fastapi.testclient import TestClient

from afi.agent import studio
from afi.api import create_app
from afi.db import Dossier, make_sessionmaker

ROOT = Path(__file__).resolve().parents[1]
REF = "AO EXEMPLE%2F2026"
ARTICLES = {json.loads(line)["id"] for line in (ROOT / "data/legal/articles.jsonl").read_text(encoding="utf-8").splitlines() if line}


@pytest.fixture
def c(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    application = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques"))
        s.commit()
    with TestClient(application) as client:
        yield client


def bases(row):
    basis = row.get("basis")
    return basis if isinstance(basis, list) else []


def test_every_article_the_catalogue_cites_exists_in_the_decree():
    data = studio.catalogue()
    cited = [a for row in data["documents"] + data["courriels"] for a in bases(row)]
    cited += [m["article"] for row in data["documents"] for m in row.get("required_mentions", []) if m.get("article")]
    assert cited and not [a for a in cited if a not in ARTICLES]
    for row in data["documents"] + data["courriels"]:  # no basis is invented: an article, « interne » or « à confirmer »
        assert bases(row) or row["basis"] in ("interne", "à confirmer"), row["id"]


def test_every_modele_in_the_catalogue_exists_and_its_mentions_are_valid_patterns():
    slots = json.loads((ROOT / "data/modeles/slots.json").read_text(encoding="utf-8"))
    for row in studio.catalogue()["documents"]:
        if row.get("modele"):
            assert row["modele"] in slots and (ROOT / "data/modeles" / slots[row["modele"]]["file"]).exists()
        for mention in row.get("required_mentions", []):
            re.compile(mention["pattern"])
    must = {row["id"] for row in studio.catalogue()["documents"] if row["tier"] == "Must"}
    assert {"cahier_des_charges", "avis_appel_offres", "convocation", "prorogation", "relance_evaluation"} <= must


def test_a_programmed_dossier_expects_its_cahier_des_charges_then_shows_the_draft(c):
    expected = {row["id"]: row for row in c.get(f"/api/dossiers/{REF}/attendus").json()}
    assert expected["cahier_des_charges"]["status"] == "à produire" and "prorogation" not in expected
    assert "2014-1039/art29" in expected["cahier_des_charges"]["basis"]
    c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "cahier_des_charges"})
    expected = {row["id"]: row for row in c.get(f"/api/dossiers/{REF}/attendus").json()}
    assert expected["cahier_des_charges"]["status"] == "brouillon"


def test_mentions_are_checked_on_the_draft_text_and_a_rewritten_paragraph_can_lose_one(c):
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "cahier_des_charges"}).json()
    assert d["slots"]["duree_validite_offres"] == {
        "value": "60", "source": "Décret 2014-1039, art. 54 (durée par défaut, à confirmer)", "confirmed": False}
    checked = {m["id"]: m for m in c.get(f"/api/drafts/{d['id']}/mentions").json()["mentions"]}
    assert checked["validite"]["status"] == "présente" and checked["validite"]["article"] == "2014-1039/art54"
    assert checked["ccag"]["status"] == "à compléter"  # « ({{ccag}}) » is still empty
    paragraphs = c.get("/api/modeles/cahier_des_charges").json()["paragraphs"]
    number = next(i for i, p in enumerate(paragraphs, 1) if "Validité des offres" in p)
    rewritten = "Article 4 — Les offres engagent leurs auteurs pendant {{duree_validite_offres}} jours."  # the article is gone
    assert c.post(f"/api/drafts/{d['id']}/edit", json={"values": {f"§{number}": rewritten}}).status_code == 200
    checked = {m["id"]: m for m in c.get(f"/api/drafts/{d['id']}/mentions").json()["mentions"]}
    assert checked["validite"]["status"] == "absente"


def validated(c, modele, values):
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": modele, "values": values}).json()
    c.post(f"/api/drafts/{d['id']}/edit", json={"values": {k: v["value"] for k, v in d["slots"].items() if v["value"]}})
    assert c.post(f"/api/drafts/{d['id']}/validate").status_code == 200
    return d["id"]


def test_tuneps_values_come_from_a_validated_document_only(c):
    values = {"financement": "Budget AFI", "date_limite": "15/01/2027", "heure_limite": "10h00", "date_ouverture": "15/01/2027",
              "lieu_ouverture": "siège de l'AFI", "duree_validite_offres": "60", "signataire": "Le Directeur"}
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "avis_appel_offres"}).json()
    assert c.get(f"/api/drafts/{d['id']}/tuneps").status_code == 409
    fields = {f["label"]: f["value"] for f in c.get(f"/api/drafts/{validated(c, 'avis_appel_offres', values)}/tuneps").json()["fields"]}
    assert fields["Date limite de réception"] == "15/01/2027" and fields["Référence"] == "AO EXEMPLE/2026"


def test_the_cover_mail_is_drafted_validated_then_downloaded_never_sent(c):
    draft_id = validated(c, "convocation", {"date_seance": "16/12/2026", "lieu": "salle de réunion", "signataire": "Le Président"})
    mail = c.post(f"/api/drafts/{draft_id}/courriel").json()
    assert mail["status"] == "brouillon" and mail["subject"] == "Convocation — ouverture des offres, AO EXEMPLE/2026"
    assert "16/12/2026" in mail["body"] and mail["to_roles"] == ["commission d'ouverture des offres"]
    assert mail["mailto"].startswith("mailto:?subject=")  # no address: the person picks the recipients
    assert c.get(f"/api/courriels/{mail['id']}/eml").status_code == 409  # not validated yet
    c.post(f"/api/courriels/{mail['id']}/validation")
    message = message_from_bytes(c.get(f"/api/courriels/{mail['id']}/eml").content, policy=policy.default)
    assert message["Subject"] == mail["subject"] and message["To"] is None
    assert [part.get_filename() for part in message.iter_attachments()] == ["convocation-AO_EXEMPLE-2026.docx"]
    edited = c.patch(f"/api/courriels/{mail['id']}", json={"body": "Texte revu."}).json()
    assert edited["status"] == "brouillon"  # an edited mail is validated again
    assert [m["id"] for m in c.get(f"/api/dossiers/{REF}/courriels").json()] == [mail["id"]]


def test_a_document_without_a_cover_mail_says_so(c):
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "cahier_des_charges"}).json()
    assert c.post(f"/api/drafts/{d['id']}/courriel").status_code == 404


def test_the_mise_en_demeure_refuses_a_delay_under_ten_days(c):
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "mise_en_demeure"}).json()
    refused = c.post(f"/api/drafts/{d['id']}/edit", json={"values": {"delai_jours": "8"}})
    assert refused.status_code == 422 and "dix jours" in refused.json()["detail"]
    assert c.post(f"/api/drafts/{d['id']}/edit", json={"values": {"delai_jours": "15"}}).status_code == 200
    assert c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "mise_en_demeure", "values": {"delai_jours": "5"}}).status_code == 422


def test_rejection_reasons_cannot_be_drafted_before_the_recorded_decision(c, tmp_path):
    refused = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "lettre_motifs_rejet"})
    assert refused.status_code == 422 and "décision de la commission" in refused.json()["detail"]


def test_the_decision_guard_opens_once_a_person_confirmed_the_signed_report():
    from afi.agent import draft
    dossier = {"ref": "AO EXEMPLE/2026", "objet": "Fournitures synthétiques",
               "dates": [{"kind": "eval_received", "value": "2026-11-20", "confirmed": False}]}
    with pytest.raises(ValueError):
        draft.draft("lettre_motifs_rejet", dossier, today=date(2026, 11, 28))
    dossier["dates"][0]["confirmed"] = True
    prepared = draft.draft("lettre_motifs_rejet", dossier, today=date(2026, 11, 28))
    assert prepared["slots"]["date_decision"]["value"] == "20/11/2026" and prepared["slots"]["motifs_rejet"]["value"] is None


def test_the_missing_documents_letter_carries_the_means_of_reply_of_art_60(c):
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "lettre_pieces_manquantes",
                                                     "values": {"date_limite_complement": "05/12/2026"}}).json()
    checked = {m["id"]: m["status"] for m in c.get(f"/api/drafts/{d['id']}/mentions").json()["mentions"]}
    assert checked == {"moyens": "présente", "elimination": "présente", "delai": "présente"}


def test_every_cover_mail_uses_only_the_slots_of_its_attached_modele():
    slots = json.loads((ROOT / "data/modeles/slots.json").read_text(encoding="utf-8"))
    for mail in studio.catalogue()["courriels"]:
        if not mail.get("subject"):
            continue
        names = set(re.findall(r"\{(\w+)\}", mail["subject"] + mail["body"]))
        known = set().union(*(slots[m]["slots"] for m in mail["attaches"])) | {"ref_ao", "objet"}
        assert names <= known, (mail["id"], names - known)
