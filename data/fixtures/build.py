"""Regenerate fictional demo documents and provisional letter modèles."""
import json
from pathlib import Path

from docx import Document
from docx.shared import Inches, Pt
from docx.shared import RGBColor
from docx.oxml.ns import qn

DATA = Path(__file__).resolve().parents[1]


def write_document(path, title, paragraphs, *, draft=False):
    document = Document()
    section = document.sections[0]
    section.page_width, section.page_height = Inches(8.5), Inches(11)
    section.top_margin = section.bottom_margin = Inches(0.8)
    section.left_margin = section.right_margin = Inches(0.9)
    normal = document.styles["Normal"]
    normal.font.name, normal.font.size = "Arial", Pt(11)
    title_style = document.styles["Title"]
    title_style.font.name, title_style.font.size = "Arial", Pt(20)
    title_style.font.color.rgb = RGBColor(0, 0, 0)
    for style in document.styles:
        for border in list(style.element.iter(qn("w:pBdr"))):
            border.getparent().remove(border)
    if draft:
        document.add_paragraph("PROJET À VALIDER")
    document.add_paragraph(title, style="Title")
    for text in paragraphs:
        document.add_paragraph(text)
    document.save(path)


def main():
    fixtures = DATA / "fixtures"
    fixtures.mkdir(exist_ok=True)
    samples = {
        "pv_ouverture_ao11": ("Procès verbal d'ouverture", [
            "DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION", "Dossier AO 11/2026",
            "L'ouverture des offres a eu lieu le 10/08/2026.",
            "Les offres concernent des fournitures de bureau réparties en trois lots."]),
        "cahier_criteres": ("Critères publiés", ["DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION",
            "Le prix est pondéré à 60 %. La qualité technique est pondérée à 40 %.",
            "La note du prix est proportionnelle à l'offre la moins-disante : note = 100 × prix le plus bas / prix de l'offre."]),
        "rapport_evaluation": ("Rapport d'évaluation", ["DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION",
            "Le prix est pondéré à 50 %. La qualité technique est pondérée à 40 %.",
            "Un critère supplémentaire de proximité géographique est pondéré à 10 %."]),
        "dossier_consultation_incomplet": ("Dossier de consultation", ["DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION",
            "Pièces fournies CCAG et clauses techniques générales. CCAP et clauses techniques particulières absents."]),
    }
    for index, price in enumerate((120000, 135000, 145000), 1):
        samples[f"offre_{index}"] = (f"Offre fictive {index}", ["DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION",
            f"Soumissionnaire fictif {index}. Prix TTC {price} TND. Note qualité technique 80 sur 100."])
    for name, (title, paragraphs) in samples.items():
        write_document(fixtures / f"{name}.docx", title, paragraphs)

    slots_path = DATA / "modeles" / "slots.json"
    slots = json.loads(slots_path.read_text(encoding="utf-8"))
    models = {
        "convocation": ("Invitation de la commission", ["Dossier {{ref_ao}}", "Objet {{objet}}",
            "Nous vous invitons à la séance du {{date_seance}} au lieu suivant {{lieu}}.",
            "Document préparé le {{date_lettre}} par {{signataire}}."], ["ref_ao", "objet", "date_seance", "lieu", "date_lettre", "signataire"]),
        "relance_evaluation": ("Rappel du rapport d'évaluation", ["Dossier {{ref_ao}}", "Objet {{objet}}",
            "Nous vous prions de communiquer l'état d'avancement du rapport d'évaluation.",
            "Échéance interne de référence {{date_echeance}}.", "Document préparé le {{date_lettre}} par {{signataire}}."],
            ["ref_ao", "objet", "date_echeance", "date_lettre", "signataire"]),
        "synthese_dg": ("Situation des marchés publics", ["Note préparée le {{date_lettre}} pour la Direction Générale.",
            "Indicateurs du portefeuille", "{{kpis}}", "Dossiers prioritaires", "{{classement}}", "Actions proposées", "{{recommandations}}"],
            ["date_lettre", "kpis", "classement", "recommandations"]),
    }
    for name, (title, paragraphs, fields) in models.items():
        write_document(DATA / "modeles" / f"{name}.docx", title, paragraphs, draft=True)
        slots[name] = {"file": f"{name}.docx", "note": "Modèle provisoire à vérifier par l'AFI.",
                       "slots": {key: {"source": "dossier ou saisie humaine", "kind": "text"} for key in fields}}
    slots_path.write_text(json.dumps(slots, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    articles = {row["article"]: row for row in (json.loads(line) for line in
                (DATA / "legal" / "articles.jsonl").read_text(encoding="utf-8").splitlines())}
    pieces = []
    for index, name in enumerate(("clauses administratives générales", "clauses techniques générales",
                                  "clauses administratives particulières", "clauses techniques particulières"), 1):
        quote = next(line for line in articles[29]["text_fr"].splitlines() if line.startswith(f"{index}-"))
        pieces.append({"piece": name, "required_when": "Selon la nature du dossier — à vérifier par le chargé",
                       "article": "2014-1039/art29", "quote": quote, "human_review_required": True})
    pieces.append({"piece": "offre", "required_when": "Dossier unique du marché conclu",
        "article": "2014-1039/art30", "quote": articles[30]["text_fr"].splitlines()[0], "human_review_required": True})
    (DATA / "pieces_art29_30.json").write_text(json.dumps(pieces, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
