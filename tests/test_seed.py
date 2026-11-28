"""--anonymise: no supplier name or real amount survives; the same supplier keeps one label."""
from afi.db import Dossier, ImportBatch, Lot, make_sessionmaker
from afi.seed import SCALE, anonymise


def test_anonymise_replaces_names_and_scales_amounts():
    s = make_sessionmaker("sqlite://")()
    s.add(Dossier(ref="AO 1/2026", objet="x", lots=[Lot(num=1, attributaire="Société X", amount=1000.0),
                                                    Lot(num=2, attributaire="Société X", amount=None),
                                                    Lot(num=3, attributaire="Société Y", amount=500.0)]))
    s.add(ImportBatch(filename="as .xlsx", preview={"dossiers": [{"lots": [{"attributaire": "Société X"}]}]}))
    s.commit()
    assert anonymise(s) == 2
    lots = s.query(Lot).order_by(Lot.num).all()
    assert [l.attributaire for l in lots] == ["Soumissionnaire A", "Soumissionnaire A", "Soumissionnaire B"]
    assert lots[0].amount == 1000 * SCALE and lots[1].amount is None
    assert s.query(ImportBatch).one().preview == {}
