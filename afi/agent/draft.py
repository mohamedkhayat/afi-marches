"""Fill approved slot names and retain a source for every draft value."""
from datetime import date
from io import BytesIO
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from docx import Document

from .models import Draft
from ..db import Audit

MODELES = Path(__file__).resolve().parents[2] / "data" / "modeles"


def dmy(value):
    """2026-12-09 → 09/12/2026, as a letter writes it."""
    return date.fromisoformat(str(value)[:10]).strftime("%d/%m/%Y")


def definitions():
    return json.loads((MODELES / "slots.json").read_text(encoding="utf-8"))


def check_values(modele, values):
    """The modèle's own rules on a value (for example the mise en demeure's delay of at least ten days, art. 119)."""
    for name, rule in (definitions().get(modele, {}).get("checks") or {}).items():
        value = values.get(name)
        if value in (None, ""):
            continue
        number = re.search(r"\d+", str(value))
        if "min" in rule and (number is None or int(number[0]) < rule["min"]):
            raise ValueError(rule["message"])


def decision_recorded(dossier):
    """The commission's decision as a person recorded it: the signed evaluation report's date, confirmed (story 203)."""
    return next((d for d in dossier.get("dates", []) if d["kind"] == "eval_received" and d["value"] and d["confirmed"]), None)


def draft(modele, dossier, *, today=None, values=None):
    all_definitions = definitions()
    if modele not in all_definitions:
        raise ValueError("Modèle inconnu")
    definition = all_definitions[modele]
    today = today or date.today()
    decision = decision_recorded(dossier)
    if modele == "lettre_motifs_rejet" and decision is None:
        raise ValueError("Les motifs de rejet ne se rédigent qu'après la décision de la commission enregistrée par une personne "
                         "(rapport d'évaluation signé, date confirmée).")
    check_values(modele, values or {})
    slots = {name: {"value": None, "source": spec["source"], "confirmed": False}
             for name, spec in definition["slots"].items()}
    opening = next((d for d in dossier.get("dates", []) if d["kind"] == "opening" and d["value"]), None)
    known = {"ref_ao": dossier.get("ref"), "ref_marche": dossier.get("ref"), "objet": dossier.get("objet"),
             "date_lettre": today.strftime("%d/%m/%Y"), "annee": str(today.year),
             "date_ouverture": opening and dmy(opening["value"]), "date_decision": decision and dmy(decision["value"])}
    sources = {"date_lettre": "date du jour", "annee": "date du jour", "date_ouverture": "dossier (date d'ouverture)",
               "date_decision": "dossier (rapport d'évaluation signé, date confirmée)"}
    for name, value in known.items():
        if name in slots and value is not None:
            confirmed = name != "date_ouverture" or bool(opening and opening["confirmed"])
            slots[name] = {"value": str(value), "source": sources.get(name, "dossier"), "confirmed": confirmed}
    if "duree_validite_offres" in slots:  # art. 54: 60 days unless the cahier des charges sets another (120 at most)
        slots["duree_validite_offres"] = {"value": "60", "source": "Décret 2014-1039, art. 54 (durée par défaut, à confirmer)",
                                          "confirmed": False}
    for echeance in dossier.get("echeances", []):
        if echeance["rule_id"] == "j120" and "date_validite_actuelle" in slots:
            slots["date_validite_actuelle"] = {"value": dmy(echeance["due"]), "source": {"rule_id": "j120", "steps": echeance["steps"]},
                                              "confirmed": not echeance["provisional"]}
        if echeance["rule_id"] == "eval_report" and "date_echeance" in slots:
            slots["date_echeance"] = {"value": dmy(echeance["due"]),
                                      "source": {"rule_id": "eval_report", "steps": echeance["steps"]},
                                      "confirmed": not echeance["provisional"]}
    for name, value in (values or {}).items():
        if name not in slots:
            raise ValueError(f"Champ inconnu {name}")
        slots[name] = {"value": str(value), "source": "saisie humaine", "confirmed": True}
    return {"modele": modele, "slots": slots, "status": "pending_review", "label": "PROJET À VALIDER"}


def save(session, dossier_id, prepared, actor):
    row = Draft(dossier_id=dossier_id, modele=prepared["modele"], slots=prepared["slots"])
    session.add(row)
    session.flush()
    session.add(Audit(actor=actor, dossier_id=dossier_id, action="draft", target=f"draft:{row.id}", after=row.modele))
    return row


def view(row):
    return {"id": row.id, "dossier_id": row.dossier_id, "modele": row.modele, "slots": row.slots,
            "status": row.status, "label": "VALIDÉ" if row.status == "validated" else "PROJET À VALIDER"}


def update_slots(session, row, values, actor):
    check_values(row.modele, values)
    revised = dict(row.slots)
    for key, value in values.items():
        if not isinstance(value, str) or not value.strip():
            raise ValueError("Valeur de champ invalide")
        if key.startswith("§"):  # a paragraph rewritten by hand keeps the modèle's {{fields}}
            from .edit import MARKER, current_text
            if sorted(MARKER.findall(value)) != sorted(MARKER.findall(current_text(row, key))):
                raise ValueError("Gardez les champs du modèle ({{…}}) dans le paragraphe")
        elif key not in revised:
            raise ValueError("Valeur de champ invalide")
        revised[key] = {"value": value, "source": "correction humaine", "confirmed": True}
    row.slots, row.status = revised, "pending_review"
    session.add(Audit(actor=actor, action="edit", dossier_id=row.dossier_id, target=f"draft:{row.id}", after=json.dumps(values, ensure_ascii=False)))


def validate(session, row, actor):
    if any(not value.get("confirmed") or value.get("value") is None for value in row.slots.values()):
        raise ValueError("Complétez et confirmez tous les champs avant validation")
    check_values(row.modele, {name: slot.get("value") for name, slot in row.slots.items()})
    if row.status != "validated":
        row.status, row.actor = "validated", actor
        session.add(Audit(actor=actor, dossier_id=row.dossier_id, action="validate", target=f"draft:{row.id}", after="validated"))


def export(row, format="docx"):
    definitions = json.loads((MODELES / "slots.json").read_text(encoding="utf-8"))
    document = Document(MODELES / definitions[row.modele]["file"])
    if row.status == "validated":
        for paragraph in document.paragraphs:
            if paragraph.text.strip() == "PROJET À VALIDER":
                paragraph.text = "Document validé"
    numbered = [p for p in document.paragraphs if p.text.strip() and p.text.strip() not in ("PROJET À VALIDER", "Document validé")]
    for index, paragraph in enumerate(numbered, 1):  # §n as the letter view numbers them
        override = (row.slots.get(f"§{index}") or {}).get("value")
        if override:
            paragraph.text = override
    pattern = re.compile(r"\{\{(\w+)\}\}")
    paragraphs = list(document.paragraphs)
    paragraphs.extend(cell.paragraphs[0] for table in document.tables for table_row in table.rows for cell in table_row.cells if cell.paragraphs)
    for paragraph in paragraphs:
        if "{{" in paragraph.text:
            paragraph.text = pattern.sub(lambda match: str(row.slots.get(match[1], {}).get("value") or f"[À compléter {match[1]}]"), paragraph.text)
    buffer = BytesIO()
    document.save(buffer)
    if format == "docx":
        return buffer.getvalue()
    if format != "pdf":
        raise ValueError("Format inconnu")
    converter = shutil.which("soffice") or shutil.which("libreoffice")
    if not converter and os.name != "nt":
        raise RuntimeError("La conversion PDF nécessite LibreOffice sur le serveur")
    with tempfile.TemporaryDirectory() as directory:
        source = Path(directory) / "document.docx"
        source.write_bytes(buffer.getvalue())
        if converter:
            command = [converter, "-env:UserInstallation=" + (Path(directory) / "profile").as_uri(),
                       "--headless", "--convert-to", "pdf", "--outdir", directory, str(source)]
        else:
            command = ["powershell.exe", "-NoProfile", "-File", str(Path(__file__).with_name("word_pdf.ps1")),
                       "-Source", str(source), "-Output", str(source.with_suffix(".pdf"))]
        try:
            subprocess.run(command, check=True, timeout=40, capture_output=True)
        except (OSError, subprocess.SubprocessError) as error:
            raise RuntimeError("Conversion PDF indisponible") from error
        return source.with_suffix(".pdf").read_bytes()
