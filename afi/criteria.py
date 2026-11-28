"""Evaluation compliance (BF09, stories 109–111, 146). The model extracts the criteria (B); comparison,
scoring and arithmetic are plain code, so a red flag is deterministic once the lists are confirmed."""
import json
import unicodedata

from .rules import DATA

LOW_RATIO = json.loads((DATA / "risk.json").read_text(encoding="utf-8"))["offres"]["low_price_ratio"]


def _key(c: dict) -> tuple[str, str]:
    # drop accents and harakat only: Arabic letters must survive (AFI's cahiers des charges are in Arabic)
    norm = lambda s: " ".join("".join(ch for ch in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(ch)).casefold().split())
    return norm(c["name"]), norm(c.get("sub"))


def compare_criteria(published: list[dict], used: list[dict]) -> dict:
    """Criterion = {name, sub, weight, threshold, quote, page}. added: in the report, not in the cahier des charges."""
    pub, use = {_key(c): c for c in published}, {_key(c): c for c in used}
    return dict(
        added=[c for k, c in use.items() if k not in pub],
        changed=[dict(published=pub[k], used=c, fields=[f for f in ("weight", "threshold") if pub[k].get(f) != c.get(f)])
                 for k, c in use.items() if k in pub and any(pub[k].get(f) != c.get(f) for f in ("weight", "threshold"))],
        removed=[c for k, c in pub.items() if k not in use])


def check_criteria(cdc_id, report_id) -> dict:
    from .agent.extract import extract_criteria  # workstream B; imported late so A's code runs without it
    published, used = extract_criteria(cdc_id), extract_criteria(report_id)
    return dict(published=published, used=used, **compare_criteria(published, used))


def score_offers(criteria: list[dict], offers: list[dict]) -> dict:
    """Scores on the published criteria only. offers = [{supplier_label, price, criteria_values: {name: note /100},
    total_declared?, quote, page}]. A proposal: the commission scores, decides and signs its PV."""
    weights = {c["name"]: c["weight"] for c in criteria}
    table, arithmetic = [], []
    for o in offers:
        notes = {n: o["criteria_values"].get(n) for n in weights}
        total = round(sum(w * (notes[n] or 0) / 100 for n, w in weights.items()), 2)
        below = [c["name"] for c in criteria if c.get("threshold") is not None and (notes[c["name"]] or 0) < c["threshold"]]
        table.append(dict(supplier_label=o["supplier_label"], price=o.get("price"), notes=notes, total=total,
                          below_threshold=below, missing=[n for n, v in notes.items() if v is None]))
        declared = o.get("total_declared")
        if declared is not None and abs(declared - total) > 0.01:
            arithmetic.append(dict(supplier_label=o["supplier_label"], declared=declared, computed=total,
                                   calc=" + ".join(f"{weights[n]} × {notes[n] or 0}/100" for n in weights) + f" = {total}"))
    priced = [o for o in offers if o.get("price")]
    low = []
    for o in priced:
        others = [x["price"] for x in priced if x is not o]
        if others and o["price"] < LOW_RATIO * (sum(others) / len(others)):
            low.append(dict(supplier_label=o["supplier_label"], price=o["price"], mean_others=round(sum(others) / len(others), 3),
                            note=f"Prix < {LOW_RATIO:g} × moyenne des autres offres : à justifier par écrit (art. 65), jamais écarté automatiquement"))
    ranking = [r["supplier_label"] for r in sorted(table, key=lambda r: -r["total"])]
    return dict(table=table, ranking=ranking, arithmetic=arithmetic, low_offers=low,
                status="proposition, la commission décide")
