"""Word exports generated from the engine (stories 125–127): the delay reference and a saved DG simulation.

Both are built from the same data the screens show (rules.RULES, simulate.simulate), so a document and a calculation
can't diverge. Plain python-docx, marked as generated; a person files or signs them outside the app.
"""
from datetime import date, datetime
from io import BytesIO

from docx import Document
from docx.shared import Pt

from . import alarmes, rules

CATEGORIES = [("reglementaire", "Délais réglementaires (décret)"), ("contractuel", "Délais contractuels"),
              ("interne", "Délais internes AFI (jamais présentés comme légaux)")]
OWNERS = {"charge": "Chargé du dossier", "chef_service": "Chef du service des marchés", "dg": "Directeur Général",
          "df": "Direction financière", "secretariat_commission": "Secrétariat de la commission",
          "direction_technique": "Direction technique", "comptable": "Comptable public", "commission_controle": "Commission de contrôle"}


def _dmy(value):
    return date.fromisoformat(value).strftime("%d/%m/%Y") if isinstance(value, str) else value.strftime("%d/%m/%Y")


def _table(doc, head, rows):
    table = doc.add_table(rows=1, cols=len(head))
    table.style = "Table Grid"
    for cell, text in zip(table.rows[0].cells, head):
        cell.text = text
        cell.paragraphs[0].runs[0].bold = True
    for row in rows:
        for cell, text in zip(table.add_row().cells, row):
            cell.text = str(text)
    for row in table.rows:
        for cell in row.cells:
            for p in cell.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(9)
    return table


def _save(doc):
    out = BytesIO()
    doc.save(out)
    return out.getvalue()


def levels_text(rule_id):
    rule = alarmes.rules().get(rule_id) or {}
    return " ; ".join(f"{alarmes.level_name(level['offset_days'])} {'+'.join(level['canaux'])}" for level in alarmes.levels(rule))


def referentiel_docx(today: date) -> bytes:
    """Story 126: every rule with category, basis, trigger and piece, method, owner and alert levels; story 127: a basis
    not confirmed reads « fondement à confirmer »."""
    doc = Document()
    doc.add_heading("Référentiel des délais", 0)
    doc.add_paragraph(f"Généré le {today:%d/%m/%Y} depuis les règles du moteur de calcul (data/rules.json) : le document et le "
                      "calcul ne peuvent pas diverger. Les seuils d'alerte sont des paramètres internes, pas des délais légaux.")
    for cat, title in CATEGORIES:
        rows = [r for r in rules.RULES.values() if r["category"] == cat]
        if not rows:
            continue
        doc.add_heading(title, 1)
        _table(doc, ["Délai", "Événement déclencheur · pièce", "Méthode", "Fondement", "Responsable", "Alertes (interne)"],
               [[r["fr"], f"{r['trigger']} · {r.get('piece') or '—'}",
                 f"{'+' if r['days'] >= 0 else '−'} {abs(r['days'])} jours {r['mode']}",
                 r["source"] + ("" if r.get("source_confirmed") else " — fondement à confirmer"),
                 OWNERS.get(r["owner"], r["owner"]), levels_text(r["id"]) if r.get("alert", True) else "sans alerte"]
                for r in rows])
    return _save(doc)


def simulation_docx(result: dict) -> bytes:
    """Story 125: a simulation saved as a dated document: its assumptions, the rules used and the results."""
    doc = Document()
    doc.add_heading("Simulation d'une réunion de commission ou du conseil", 0)
    doc.add_paragraph(f"PROJET — simulation, aucune donnée modifiée. Établie le {datetime.now():%d/%m/%Y à %H:%M} "
                      f"(date de référence {_dmy(result['today'])}).")
    doc.add_heading("Hypothèse", 1)
    doc.add_paragraph(f"Réunion le {_dmy(result['meeting'])}.")
    doc.add_heading("Règles utilisées", 1)
    for line in result["assumptions"]:
        doc.add_paragraph(line, style="List Bullet")
    used = [rules.RULES[k] for k in ("j120", "j120_45") if k in rules.RULES]
    for r in used:
        doc.add_paragraph(f"{r['fr']} : {r['trigger']} {'+' if r['days'] >= 0 else '−'} {abs(r['days'])} j ({r['source']})",
                          style="List Bullet")
    doc.add_heading("Résultats", 1)
    if not result["expiring"]:
        doc.add_paragraph("Aucune offre n'expire avant cette réunion.")
    else:
        doc.add_paragraph(f"{len(result['expiring'])} dossier(s) dont les offres expirent avant la réunion :")
        _table(doc, ["Dossier", "Validité des offres (J120)", "Jours avant la réunion", "Prorogation à demander au plus tard",
                     "Date de base"],
               [[x["ref"], _dmy(x["j120"]), x["days_before_meeting"], _dmy(x["prorogation_by"]),
                 "provisoire" if x["provisional"] else "confirmée"] for x in result["expiring"]])
    doc.add_paragraph("La décision de réunir la commission et toute demande de prorogation restent humaines.")
    return _save(doc)
