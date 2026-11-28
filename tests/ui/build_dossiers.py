"""Fictional « dossiers de consultation » to test the pieces check (art. 29–30) from the assistant.

Everything is invented (50 ordinateurs, no supplier, no AFI figure); each file says « DOCUMENT SYNTHÉTIQUE ».
Each dossier leaves out different cahiers, so every answer of check_pieces is exercised:

    dc_1_ccap_manquant.docx        CCAG, CCTG, CCTP present · CCAP missing
    dc_2_cctp_manquant.docx        CCAG, CCTG, CCAP present · CCTP missing
    dc_3_generaux_manquants.docx   CCAP, CCTP present · CCAG and CCTG missing (not even referenced)
    dc_4_complet.docx              the four cahiers present (control case)
    dc_5_sommaire_trompeur.docx    the summary announces a CCAP that is not in the file (should be missing or uncertain)

The « offre » (art. 30) is never in a consultation dossier: it is expected missing in every file.

    .venv\\Scripts\\python.exe tests/ui/build_dossiers.py      → tests/ui/fixtures/*.docx
"""
from pathlib import Path

from docx import Document
from docx.enum.text import WD_BREAK

OUT = Path(__file__).parent / "fixtures"

CCAG = ("Cahier des clauses administratives générales (CCAG)", [
    "Le présent marché est soumis au cahier des clauses administratives générales applicable aux marchés de fournitures "
    "de biens et de services, approuvé par la réglementation en vigueur.",
    "Les dispositions du CCAG s'appliquent à toutes les clauses auxquelles le CCAP ne déroge pas expressément."])
CCTG = ("Cahier des clauses techniques générales (CCTG)", [
    "Les fournitures informatiques respectent les normes de sécurité électrique et de compatibilité électromagnétique "
    "applicables aux équipements de bureau.",
    "Le cahier des clauses techniques générales des équipements informatiques est applicable au présent marché."])
CCAP = ("Cahier des clauses administratives particulières (CCAP)", [
    "Article 1 — Objet : acquisition de cinquante (50) ordinateurs de bureau avec écrans, en lot unique.",
    "Article 2 — Délai de livraison : soixante (60) jours à compter de la notification de l'ordre de service.",
    "Article 3 — Validité des offres : cent vingt (120) jours à compter du jour suivant la date limite de réception des offres.",
    "Article 4 — Pénalités de retard : un pour mille (1 ‰) du montant par jour de retard, plafonnées à cinq pour cent (5 %).",
    "Article 5 — Dérogations au CCAG : néant."])
CCTP = ("Cahier des clauses techniques particulières (CCTP)", [
    "Article 1 — Processeur : 8 cœurs au minimum, fréquence de base 3 GHz au minimum.",
    "Article 2 — Mémoire : 16 Go ; stockage : SSD 512 Go.",
    "Article 3 — Écran : 24 pouces, résolution 1920 × 1080.",
    "Article 4 — Garantie : trois (3) ans pièces et main-d'œuvre, sur site.",
    "Article 5 — Dérogations au CCTG : néant."])
ALWAYS = [
    ("Avis d'appel à la concurrence", [
        "L'acheteur public lance une consultation pour l'acquisition de cinquante (50) ordinateurs de bureau.",
        "Les offres sont transmises par TUNEPS avant la date limite fixée au présent avis."]),
    ("Règlement de la consultation", [
        "Les offres comprennent un dossier administratif, une offre technique et une offre financière.",
        "Critères d'évaluation : prix 60 % ; qualité technique 40 %."]),
    ("Bordereau des prix (modèle)", ["Désignation | Quantité | Prix unitaire HT | Prix total HT",
                                    "Ordinateur de bureau avec écran | 50 | … | …"]),
    ("Modèle de soumission", ["Je soussigné(e) … m'engage à exécuter le marché conformément aux cahiers des charges."]),
]
FILES = {
    "dc_1_ccap_manquant": [CCAG, CCTG, CCTP],
    "dc_2_cctp_manquant": [CCAG, CCTG, CCAP],
    "dc_3_generaux_manquants": [CCAP, CCTP],
    "dc_4_complet": [CCAG, CCTG, CCAP, CCTP],
    "dc_5_sommaire_trompeur": [CCAG, CCTG, CCTP],
}


def build(name, pieces):
    doc = Document()
    doc.add_heading("Dossier de consultation — acquisition de 50 ordinateurs", 0)
    doc.add_paragraph("DOCUMENT SYNTHÉTIQUE POUR DÉMONSTRATION — aucune donnée réelle.")
    if name == "dc_5_sommaire_trompeur":
        doc.add_heading("Sommaire", 1)
        for title in ["Avis d'appel à la concurrence", "Règlement de la consultation", CCAG[0], CCTG[0],
                      "Cahier des clauses administratives particulières (CCAP)", CCTP[0], "Bordereau des prix", "Modèle de soumission"]:
            doc.add_paragraph(title, style="List Number")
    for title, lines in ALWAYS[:2] + pieces + ALWAYS[2:]:
        doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
        doc.add_heading(title, 1)
        for line in lines:
            doc.add_paragraph(line)
    OUT.mkdir(exist_ok=True)
    doc.save(OUT / f"{name}.docx")


if __name__ == "__main__":
    for name, pieces in FILES.items():
        build(name, pieces)
        print(OUT / f"{name}.docx")
