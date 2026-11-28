"""Rules engine. The golden test checks the engine against the dates AFI computed by hand in its own tracker."""
from datetime import date, timedelta
from io import BytesIO

import openpyxl
import pytest

from afi import importer, rules
from afi.rules import Fact

TODAY = date(2026, 11, 27)


def test_golden_against_afi_tracker(tracker_bytes):
    ws = openpyxl.load_workbook(BytesIO(tracker_bytes), data_only=True)[importer.SHEET]
    cols = {21: None, 22: "j60", 23: "j90", 24: "j120", 25: "j120_45"}  # 21 = date limite (+1)
    checked = 0
    for r in range(importer.FIRST_ROW, ws.max_row + 1):
        opening, _ = importer.parse_date(ws.cell(r, 15).value)
        if not opening:
            continue
        expected = {c: importer.parse_date(ws.cell(r, c + 1).value)[0] for c in cols}
        if not expected[24]:
            continue  # J120 cell broken (#NUM!) or empty: covered by the importer flag test
        facts = {"opening": Fact(opening)}
        sent, _ = importer.parse_date(ws.cell(r, 17).value)
        if sent:
            facts["eval_sent"] = Fact(sent)
        by = {e.rule_id: e.due for e in rules.compute(facts, TODAY)}
        assert expected[21] == opening + timedelta(days=1), f"ligne {r}: date limite"
        for c, rid in cols.items():
            if rid and expected[c]:
                assert by[rid] == expected[c], f"ligne {r}: {rid}"
        eval15, _ = importer.parse_date(ws.cell(r, 18).value)
        if sent and eval15:
            assert by["eval_report"] == eval15, f"ligne {r}: +15 j"
        checked += 1
    assert checked >= 30


def ech(facts, **kw):
    return {e.rule_id: e for e in rules.compute(facts, TODAY, **kw)}


def test_ao_11_2026_story():
    # opening 10/08/2026, sent for evaluation 19/08, no report yet
    e = ech({"opening": Fact(date(2026, 8, 10)), "eval_sent": Fact(date(2026, 8, 19))})
    assert e["j120"].due == date(2026, 12, 9) and e["j120"].state == "soon"
    assert e["j120_45"].due == date(2026, 10, 25) and e["j120_45"].state == "late"
    assert e["eval_report"].due == date(2026, 9, 3) and e["eval_report"].state == "late"
    assert e["eval_report"].category == "interne"
    assert e["j120"].category == "contractuel"  # no decree article for offer validity (CC §VI)
    assert [s["date"] for s in e["j120"].steps] == ["10/08/2026", "11/08/2026", "09/12/2026"]


def test_provisional_propagates_and_clears():
    assert ech({"opening": Fact(date(2026, 8, 10), confirmed=False)})["j120"].provisional
    assert not ech({"opening": Fact(date(2026, 8, 10))})["j120"].provisional


@pytest.mark.parametrize("offset,state", [(-1, "late"), (0, "soon"), (14, "soon"), (15, "ok")])
def test_state_boundaries(offset, state):
    assert rules.state_of(TODAY + timedelta(days=offset), TODAY, done=False) == state


def test_expired_j120_unsigned_is_named_and_signed_is_done():
    old = {"opening": Fact(date(2026, 5, 19)), "eval_sent": Fact(date(2026, 5, 22)),
           "eval_received": Fact(date(2026, 7, 6))}
    assert ech(old)["j120"].note_fr == "Validité J120 dépassée, marché non signé"
    assert ech(old, signed=True)["j120"].state == "done"


def test_pv_expected_when_opening_passed_without_evaluation():
    e = ech({"opening": Fact(date(2026, 11, 20))})
    assert e["pv_attendu"].state == "late"
    assert "pv_attendu" not in ech({"opening": Fact(date(2026, 11, 30))})


def test_dossier_state_ignores_milestones():
    state, nxt = rules.dossier_state(rules.compute({"opening": Fact(date(2026, 11, 30))}, TODAY))
    assert state == "ok" and nxt.rule_id == "j120_45"


def test_prorogation_alert_handed_to_j120_once_validity_passed():
    e = ech({"opening": Fact(date(2026, 5, 19))})
    assert e["j120_45"].state == "done" and e["j120"].state == "late"


def test_working_days_skip_weekend_and_holiday():
    # Mon 23/03/2026 − 1 j ouvrable: Sun, Sat and Fri 20/03 (Fête de l'Indépendance) are skipped
    assert rules.add_working_days(date(2026, 3, 23), -1) == date(2026, 3, 19)
    assert rules.add_working_days(date(2026, 3, 19), 1) == date(2026, 3, 23)


def test_shared_data_files_are_well_formed():
    from afi.check_data import check
    assert check() == []
