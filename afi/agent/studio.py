"""Document catalogue and studio (SPEC module 31). The catalogue (data/documents.json) lists every document and mail the AFI
produces along the cycle with its legal basis; the studio says which documents a dossier expects at its phase, checks the
mentions the decree requires in a draft, and prepares the cover mail. No route sends a mail: the person copies it, opens it
in their mail client (mailto) or downloads it as an .eml with the validated attachment."""
from datetime import datetime
from email.message import EmailMessage
from email.utils import format_datetime
import json
from pathlib import Path
import re
from urllib.parse import quote

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Audit, Base

CATALOGUE_FILE = Path(__file__).resolve().parents[2] / "data" / "documents.json"
# The dossier's phase (rules.PHASES index) → the catalogue phases whose documents it expects.
PHASES = {0: ["programmation", "preparation"], 1: ["preparation", "passation"], 2: ["passation"], 3: ["passation"],
          4: ["passation"], 5: ["execution"]}


class Courriel(Base):
    __tablename__ = "courriel"
    id: Mapped[int] = mapped_column(primary_key=True)
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    draft_id: Mapped[int | None] = mapped_column(ForeignKey("draft.id"))
    type: Mapped[str] = mapped_column(String(60))
    lang: Mapped[str] = mapped_column(String(5), default="fr")
    subject: Mapped[str] = mapped_column(Text)
    body: Mapped[str] = mapped_column(Text)
    to_roles: Mapped[list] = mapped_column(JSON, default=list)
    cc_roles: Mapped[list] = mapped_column(JSON, default=list)
    attachments: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(10), default="brouillon")  # brouillon | validé
    source_values: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


def catalogue():
    return json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))


def entry(document_id):
    found = next((row for row in catalogue()["documents"] if row["id"] == document_id or row.get("modele") == document_id), None)
    if found is None:
        raise LookupError("Document absent du catalogue")
    return found


def expected(view, drafts):
    """The documents the dossier's phase calls for, with their status (à produire, brouillon, validé)."""
    phases = PHASES.get(view.get("phase", 0), [])
    by_modele = {}
    for row in drafts:
        by_modele.setdefault(row["modele"], []).append(row)
    out = []
    for row in catalogue()["documents"]:
        if row["phase"] not in phases or row["tier"] not in ("Must", "Should"):
            continue
        own = by_modele.get(row.get("modele") or "", [])
        status = "validé" if any(d["status"] == "validated" for d in own) else "brouillon" if own else "à produire"
        out.append({"id": row["id"], "label_fr": row["label_fr"], "label_ar": row.get("label_ar"), "phase": row["phase"],
                    "basis": row["basis"], "tuneps_screen": row.get("tuneps_screen"), "modele": row.get("modele"),
                    "tier": row["tier"], "status": status, "drafts": [d["id"] for d in own]})
    return out


def draft_paragraphs(draft_row):
    """The draft as it would be exported (paragraphs rewritten by hand included), one string per paragraph."""
    from docx import Document
    from io import BytesIO
    from .draft import export
    document = Document(BytesIO(export(draft_row, "docx")))
    cells = [cell.text for table in document.tables for table_row in table.rows for cell in table_row.cells]
    return [paragraph.text for paragraph in document.paragraphs if paragraph.text.strip()] + cells


def check_mentions(draft_row):
    """Each mention the decree requires for this document with its article (story 194): « présente », « à compléter » when its
    sentence still has an empty field, « absente » when no paragraph carries it (a paragraph rewritten without it, say).
    A code check on the draft's text, never the model; a person still reads the draft before validating it."""
    row = entry(draft_row.modele)
    paragraphs = draft_paragraphs(draft_row)
    mentions = []
    for mention in row.get("required_mentions", []):
        hits = [text for text in paragraphs if re.search(mention["pattern"], text, re.IGNORECASE)]
        status = "absente" if not hits else "à compléter" if all("[À compléter" in text for text in hits) else "présente"
        mentions.append({"id": mention["id"], "text_fr": mention["text_fr"], "article": mention.get("article"), "status": status})
    missing = [name for name, slot in draft_row.slots.items() if not name.startswith("§") and not (slot or {}).get("value")]
    return {"document": row["id"], "label_fr": row["label_fr"], "mentions": mentions, "missing_values": missing,
            "complete": all(m["status"] == "présente" for m in mentions)}


def tuneps_fields(modele, slots):
    """The values to type in the matching TUNEPS screen, each with a copy button in the panel (story 197)."""
    row = entry(modele)
    if not row.get("tuneps_screen"):
        return {"screen": None, "fields": []}
    labels = {"ref_ao": "Référence", "objet": "Objet", "date_limite": "Date limite de réception", "heure_limite": "Heure limite",
              "date_ouverture": "Date d'ouverture des plis", "lieu_ouverture": "Lieu d'ouverture", "financement": "Financement",
              "duree_validite_offres": "Validité des offres (jours)"}
    return {"screen": row["tuneps_screen"],
            "fields": [{"label": label, "value": (slots.get(name) or {}).get("value") or ""} for name, label in labels.items() if name in slots]}


def compose(session, dossier, draft_row, actor):
    """The cover mail of a drafted document: subject and body from the catalogue, values from the draft. A draft, never sent."""
    mail = next((row for row in catalogue()["courriels"] if draft_row.modele in row.get("attaches", []) and row.get("subject")), None)
    if mail is None:
        raise LookupError("Aucun courriel d'accompagnement n'est prévu pour ce document")
    values = {name: (slot or {}).get("value") or f"[{name}]" for name, slot in draft_row.slots.items()}
    values.setdefault("ref_ao", dossier.ref)
    values.setdefault("objet", dossier.objet)
    fill = lambda template: re.sub(r"\{(\w+)\}", lambda m: str(values.get(m[1], f"[{m[1]}]")), template)
    row = Courriel(dossier_id=dossier.id, draft_id=draft_row.id, type=mail["id"], subject=fill(mail["subject"]),
                   body=fill(mail["body"]), to_roles=mail["to_roles"], cc_roles=mail.get("cc_roles", []),
                   attachments=[f"{draft_row.modele}-{dossier.ref.replace('/', '-').replace(' ', '_')}.docx"],
                   source_values={name: values[name] for name in values if name in ("ref_ao", "objet")})
    session.add(row)
    session.add(Audit(actor=actor, action="courriel", dossier_id=dossier.id, target=f"courriel:{mail['id']}", after=row.subject))
    session.flush()
    return row


def view(row):
    return {"id": row.id, "dossier_id": row.dossier_id, "draft_id": row.draft_id, "type": row.type, "lang": row.lang,
            "subject": row.subject, "body": row.body, "to_roles": row.to_roles, "cc_roles": row.cc_roles,
            "attachments": row.attachments, "status": row.status,
            "mailto": "mailto:?subject=" + quote(row.subject) + "&body=" + quote(row.body)}


def eml(row, attachment):
    """The validated mail as an .eml file with the validated document attached; the person sends it from their mailbox."""
    if row.status != "validé":
        raise ValueError("Validez le courriel avant de le télécharger")
    message = EmailMessage()
    message["Subject"] = row.subject
    message["Date"] = format_datetime(datetime.now().astimezone())
    message["X-AFI-Destinataires"] = ", ".join(row.to_roles)  # roles: the person picks the addresses
    message.set_content(row.body)
    if attachment:
        message.add_attachment(attachment, maintype="application",
                               subtype="vnd.openxmlformats-officedocument.wordprocessingml.document", filename=row.attachments[0])
    return message.as_bytes()
