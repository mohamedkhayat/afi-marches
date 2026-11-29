"""Criteria drift and offer scoring (stories 109–111, 146): pure, synthetic criteria and offers."""
from afi.criteria import compare_criteria, score_offers

C = lambda name, weight, sub=None, threshold=None: dict(name=name, sub=sub, weight=weight, threshold=threshold, quote="", page=1)
PUBLISHED = [C("Prix", 60), C("Valeur technique", 40, threshold=50)]


def test_identical_lists_raise_no_flag():
    assert compare_criteria(PUBLISHED, [C("prix", 60), C("Valeur Technique", 40, threshold=50)]) == dict(added=[], changed=[], removed=[])


def test_added_criterion_and_changed_weight_are_flagged():
    r = compare_criteria(PUBLISHED, [C("Prix", 50), C("Valeur technique", 40, threshold=50), C("Délai", 10)])
    assert [c["name"] for c in r["added"]] == ["Délai"]
    assert r["changed"][0]["fields"] == ["weight"] and not r["removed"]


def test_offers_scored_on_published_weights_with_flags():
    offers = [dict(supplier_label="A", price=100.0, criteria_values={"Prix": 100, "Valeur technique": 40}, total_declared=80),
              dict(supplier_label="B", price=100.0, criteria_values={"Prix": 80, "Valeur technique": 90}),
              dict(supplier_label="C", price=60.0, criteria_values={"Prix": 90, "Valeur technique": 70, "Bonus": 100})]
    r = score_offers(PUBLISHED, offers)
    totals = {x["supplier_label"]: x["total"] for x in r["table"]}
    assert totals == {"A": 76.0, "B": 84.0, "C": 82.0}  # « Bonus » is not a published criterion: ignored
    assert r["ranking"] == ["B", "C", "A"]
    assert [x["supplier_label"] for x in r["arithmetic"]] == ["A"]  # declared 80, computed 76
    assert r["table"][0]["below_threshold"] == ["Valeur technique"]
    assert [x["supplier_label"] for x in r["low_offers"]] == ["C"]  # 60 < 0.8 × 100; the equal prices of A and B are not


def test_checks_answer_unavailable_until_the_agent_lands():
    import importlib.util
    from fastapi.testclient import TestClient
    from afi.api import create_app
    if importlib.util.find_spec("afi.agent"):
        return  # B's extraction exists: covered by B's tests
    c = TestClient(create_app("sqlite://"))
    assert c.post("/api/dossiers/1/checks/criteria", json={"cdc_id": 1, "report_id": 2}).status_code == 503
    assert c.post("/api/dossiers/1/checks/offers", json={"cdc_id": 1, "offer_ids": [2]}).status_code == 503


def test_arabic_criteria_keep_their_own_keys():
    r = compare_criteria([C("السعر", 60), C("القيمة الفنية", 40)], [C("السعر", 60), C("القيمة الفنية", 30), C("الآجال", 10)])
    assert [c["name"] for c in r["added"]] == ["الآجال"] and r["changed"][0]["fields"] == ["weight"]


def test_offer_checks_come_in_administrative_technical_financial_sections():
    from afi.agent.checks import sections
    result = {"offers": [{"supplier_label": "A"}], "table": [{"supplier_label": "A", "price": 100, "below_threshold": ["Technique"], "missing": []}],
              "arithmetic": [{"supplier_label": "A"}], "low_offers": []}
    s = sections(result)
    assert list(s) == ["administrative", "technique", "financiere"]
    assert s["technique"][0]["below_threshold"] == ["Technique"] and s["financiere"]["erreurs_arithmetiques"]
