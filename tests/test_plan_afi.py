"""The AFI's own plan file (story 167) and the proposed line ↔ dossier links (story 168). A synthetic workbook in the
AFI's layout; the real file, when present locally, is checked by counts only (no AFI amount or objet in the tests)."""
from io import BytesIO
from pathlib import Path

import pytest
from openpyxl import Workbook, load_workbook

from afi import plan
from afi.db import Dossier, make_sessionmaker

REAL = next(Path(__file__).parent.parent.joinpath("Cycle de vie des marchés publics").glob("المخطط التقديري*.xlsx"), None)


def afi_layout():
    book = Workbook()
    ao = book.active
    ao.title = "طلبات العروض"
    for _ in range(6):
        ao.append([])
    ao.append(["رقم", "الموضوع", "الكلفة التقديرية بالألف دينار", "آجال الإنجاز", "طريقة الإبرام", "الإجراءات (3)",
               "مصدر التمويل (4)", "التاريخ التقديري"])
    ao.append([None] * 7 + ["لإعداد كراس الشروط", "للإعلان عن المنافسة", "لفتح العروض", "لتعهد لجنة الشراءات",
                            "للإحالة الملف على لجنة الصفقات", "لإجابة لجنة الصفقات", "لنشر النتائج", "لتبليغ الصفقة", "لبداية الإنجاز"])
    ao.append([1, "أشغال تهيئة منطقة تجريبية", 100, 90, "طلب عروض", "عادي", "الوكالة", "فيفري 2026", "مارس 2026", "أفريل 2026",
               "جويلية وأوت 2026", "ماي 2026", "جوان 2026", "جوان 2026", "حانفي 2027", "غير محدد"])
    ao.append(["الكلفة الجملية بالألف دينار", None, 100])
    ao.append([":(4)", "ميزانية"])
    c = book.create_sheet("الإستشارات")
    for _ in range(6):
        c.append([])
    c.append(["رقم", "الموضوع", "الكلفة التقديرية بالألف دينار", "آجال الإنجاز", "التمويل", "التاريخ التقديري"])
    c.append([None] * 5 + ["لإعداد كراس الشروط", "للإعلان عن المنافسة", "لفتح العروض", "لتعهد لجنة الشراءات",
                           "للإحالة على السيد الرئيس المدير العام", "رأي السيد الرئيس المدير العام", "لنشر النتائج", "لتبليغ الصفقة", "لبداية الإنجاز"])
    c.append([1, "دراسة تجريبية", 30, 30, "الدولة", "مارس 2026", "مارس 2026", "أفريل 2026", "أفريل 2026", "أفريل 2026",
              "أفريل 2026", "أفريل 2026", "أفريل 2026", "ماي 2026"])
    out = BytesIO()
    book.save(out)
    return out.getvalue()


def test_the_afi_layout_is_read_by_header_with_months_as_month_ends():
    ao, cons = plan.import_xlsx(afi_layout())
    assert (ao["numero"], ao["type"], cons["numero"], cons["type"]) == ("1", "AO", "C-1", "consultation")
    assert ao["jalons"]["cdc_pret"] == "2026-02-28" and ao["jalons"]["evaluation"] == "2026-08-31"  # « جويلية وأوت » → August
    assert ao["jalons"]["signature"] == "2027-01-31"  # the « حانفي » typo still reads as janvier
    assert ao["jalons"]["commencement"] is None and ao["sources"]["lu"]["commencement"] == "غير محدد"  # unread, kept as read
    assert ao["jalons"]["transmission"] == "2026-05-31" and cons["jalons"]["avis_commission_eval"] == "2026-04-30"
    assert cons["mode"] == "consultation" and cons["financement"] == "الدولة"


def test_links_are_one_to_one_above_the_threshold_and_skip_non_programmed():
    lignes = [{"numero": "1", "objet": "أشغال تهيئة المنطقة الصناعية ألف"}, {"numero": "2", "objet": "دراسة مرورية باء"}]
    links = plan.propose_links(lignes, [("AO 1/2026", "أشغال تهيئة المنطقة الصناعية ألف", False),
                                        ("AO 2/2026", "أشغال تهيئة المنطقة الصناعية ألف ", False),
                                        ("AO 3/2026", "دراسة مرورية باء", True)])
    assert set(links) == {"1"} and links["1"][0] in ("AO 1/2026", "AO 2/2026")


def test_import_links_and_a_person_confirms():
    with make_sessionmaker("sqlite://")() as s:
        s.add(Dossier(ref="AO 1/2026", objet="أشغال تهيئة منطقة تجريبية"))
        s.flush()
        version = plan.commit_import(s, 2026, plan.import_xlsx(afi_layout()), "S. Ben Ali")
        row = next(r for r in version.lignes if r.numero == "1")
        assert row.dossier_ref == "AO 1/2026" and "à confirmer" in row.sources["dossier_ref"]
        assert plan.confirm_link(s, row.id, "S. Ben Ali").sources["dossier_ref"] == "confirmé par S. Ben Ali"


@pytest.mark.skipif(REAL is None, reason="plan de l'AFI absent (confidentiel, jamais commité)")
def test_the_real_plan_reads_every_numbered_line():
    book = load_workbook(REAL, data_only=True)
    numbered = sum(isinstance(row[0], (int, float)) for title in plan.AFI_SHEETS for row in book[title].iter_rows(values_only=True))
    lignes = plan.import_xlsx(REAL.read_bytes())
    assert len(lignes) == numbered and all(l["jalons"]["ouverture"] for l in lignes)


def test_a_month_range_across_years_takes_each_month_with_its_own_year():
    assert plan.afi_month("ديسمبر 2026 وجانفي 2027") == "2027-01-31"
    assert plan.afi_month("جويلية وأوت 2026") == "2026-08-31"
