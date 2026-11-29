"""DG simulation (story 123): « if the commission meets on date X, which offers expire first? » Pure; never writes."""
from datetime import date


def simulate(views: list[dict], meeting: date, today: date) -> dict:
    """views: store.dossier_view dicts. Offers still valid today but expiring before the meeting need a prorogation."""
    expiring = []
    for v in views:
        ech = {e["rule_id"]: e for e in v["echeances"]}
        j120 = ech.get("j120")
        if v["infructueux"] or not j120 or j120["state"] == "done":
            continue
        due = date.fromisoformat(j120["due"])
        if today <= due < meeting:
            ask = date.fromisoformat(ech["j120_45"]["due"]) if "j120_45" in ech else today
            expiring.append(dict(ref=v["ref"], id=v["id"], objet=v["objet"], j120=j120["due"], days_before_meeting=(meeting - due).days,
                                 prorogation_by=max(ask, today).isoformat(), provisional=j120["provisional"]))
    expiring.sort(key=lambda x: x["j120"])
    return dict(meeting=meeting.isoformat(), today=today.isoformat(), expiring=expiring,
                assumptions=["Validité des offres = date limite + 120 j (clause du cahier des charges, art. 54)",
                             "Prorogation à demander au plus tard à J120 − 45 j (convention AFI), sinon dès aujourd'hui"])
