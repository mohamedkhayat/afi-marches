"""Data files fail loudly: uv run python -m afi.check_data. Checks the formats of SPEC « Shared data files »."""
import json
import re
import sys
from datetime import date

from .rules import DATA

REQUIRED = {  # file → keys every row must carry
    "thresholds.json": {"category", "label_fr", "label_ar", "floor_ttc", "ceiling_ttc", "inclusive", "article", "quote"},
    "commissions.json": {"id", "name_fr", "name_ar", "competence", "composition", "convocation", "basis", "article"},
    "rules.json": {"id", "fr", "ar", "days", "mode", "base", "trigger", "piece", "category", "source", "owner", "alert", "modele"},
    "veille_sources.json": {"name", "url", "kind", "category"},
    "pieces_art29_30.json": {"piece", "required_when", "article", "quote"},
}
ART = re.compile(r"art\. (\d+)")


def check() -> list[str]:
    errors = []
    articles = {json.loads(l)["id"] for l in (DATA / "legal" / "articles.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()}
    for name, keys in REQUIRED.items():
        f = DATA / name
        if not f.exists():
            if name != "pieces_art29_30.json":  # B's, not delivered yet
                errors.append(f"{name}: fichier absent")
            continue
        for i, row in enumerate(json.loads(f.read_text(encoding="utf-8"))):
            if missing := keys - row.keys():
                errors.append(f"{name}[{i}]: clés manquantes {sorted(missing)}")
            for n in ART.findall(" ".join(str(row.get(k, "")) for k in ("article", "source"))):
                if f"2014-1039/art{n}" not in articles:
                    errors.append(f"{name}[{i}]: art. {n} absent de articles.jsonl")
    for t in json.loads((DATA / "thresholds.json").read_text(encoding="utf-8")):
        if not t["floor_ttc"] < t["ceiling_ttc"]:
            errors.append(f"thresholds.json: {t['category']} plancher ≥ plafond")
    cal = json.loads((DATA / "holidays.json").read_text(encoding="utf-8"))
    for h in cal["holidays"]:
        try:
            date.fromisoformat(h["date"])
        except (KeyError, ValueError):
            errors.append(f"holidays.json: date invalide {h}")
    risk = json.loads((DATA / "risk.json").read_text(encoding="utf-8"))
    if risk.get("category") != "interne" or set(risk["actions"]) != {"critique", "élevé", "moyen", "faible"}:
        errors.append("risk.json: category « interne » et les quatre niveaux d'actions sont requis")
    return errors


if __name__ == "__main__":
    errs = check()
    print("\n".join(errs) or "data/ : formats conformes")
    sys.exit(1 if errs else 0)
