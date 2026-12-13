"""« État d'Amine »: is everything working, and if not, what to do; in words a non-specialist reads. The assistant's model, the alarm
channels and the outbox, the morning sweep, the veille, and the deadlines that are late or close. Each problem becomes an alert with
one action and the page that fixes it. Reads only: nothing is sent, nothing is loaded on the GPU (the status reads /running only)."""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from . import alarmes, store
from .alerts import open_alerts
from .db import Dossier


def router(db, now):
    r = APIRouter(prefix="/api")

    @r.get("/sante")
    async def health(s=Depends(db)):
        from .agent import providers
        from .agent.client import default_client
        from .sweep import SweepRun
        from .veille import VeilleProposal, VeilleRun

        checks, alerts = [], []

        def add(key, title, state, detail, action=None, href=None):
            checks.append({"cle": key, "titre": title, "etat": state, "detail": detail})
            if state != "ok":
                alerts.append({"cle": key, "niveau": "critique" if state == "panne" else "attention", "titre": title, "detail": detail,
                               "action": action, "href": href})

        st = await run_in_threadpool(lambda: default_client().status())
        model, prov = st.get("model"), providers.resolve()["nom"]
        words = {"missing_api_key": "aucune clé API n'est enregistrée pour le serveur de modèles", "endpoint_not_private": "l'adresse du serveur de modèles n'est pas sur le réseau de l'AFI",
                 "gpu_check_failed": "le serveur de modèles ne répond pas", "gpu_busy": "le GPU partagé est occupé par un autre travail"}
        if st["status"] == "ready":
            add("modele", "Assistant Amine", "ok", f"« {model} » chez {prov}, prêt")
        elif st["status"] == "busy":
            add("modele", "Assistant Amine", "attention", f"{words['gpu_busy']} : Amine répondra dès qu'il sera libre")
        else:
            add("modele", "Assistant Amine", "panne", f"{words.get(st.get('code'), 'indisponible')} : Amine ne peut pas répondre", "Configurer le modèle", "administration/modeles")
        if st["status"] in ("ready", "busy"):
            for m in await run_in_threadpool(providers.unserved) or []:  # e.g. an OCR model removed from llama-swap
                add(f"role_{m['role']}", m["label"], "panne" if m["role"] == "main" else "attention",
                    f"« {m['model']} » n'est pas servi par {prov} : choisissez un modèle disponible", "Choisir un modèle", "administration/modeles")

        today = now()
        views = [store.dossier_view(row, today) for row in s.scalars(select(Dossier).order_by(Dossier.id))]
        open_ = open_alerts(views, today)
        late, soon = [a for a in open_ if a["days"] < 0], [a for a in open_ if 0 <= a["days"] <= 7]
        if late:
            add("echeances", "Échéances", "attention", f"{len(late)} échéance(s) dépassée(s), {len(soon)} dans les 7 jours", "Voir l'échéancier", "echeances")
        else:
            add("echeances", "Échéances", "ok", f"aucune échéance dépassée · {len(soon)} dans les 7 jours")

        week = datetime.now() - timedelta(days=7)
        rows = list(s.scalars(select(alarmes.Alarme).where(alarmes.Alarme.created_at >= week)))
        failed = sum(a.status == "failed" for a in rows)
        email, sms = alarmes.canaux.email_configured(), alarmes.canaux.sms_configured()
        if failed:
            add("alarmes", "Alarmes", "panne", f"{failed} alarme(s) non envoyée(s) cette semaine", "Voir les alarmes", "administration")
        elif not (email or sms):
            add("alarmes", "Alarmes", "attention", "ni e-mail ni SMS configuré : les alarmes restent des aperçus que personne ne reçoit", "Configurer les canaux", "administration")
        else:
            add("alarmes", "Alarmes", "ok", f"{len(rows)} alarme(s) cette semaine · canaux : {', '.join(c for c, on in (('e-mail', email), ('SMS', sms)) if on)}")

        sweep = s.scalar(select(SweepRun).order_by(SweepRun.id.desc()))
        if sweep is None or (today - sweep.today).days > 1:
            add("tournee", "Tournée du matin", "attention", "pas de tournée depuis plus d'un jour : les retards du jour n'ont pas été relevés", "Voir le tableau de bord", "tableau")
        else:
            add("tournee", "Tournée du matin", "ok", f"faite le {sweep.started_at:%d/%m à %H:%M}")

        run = s.scalar(select(VeilleRun).order_by(VeilleRun.id.desc()))
        pending = len(list(s.scalars(select(VeilleProposal).where(VeilleProposal.status == "pending"))))
        if run is None:
            add("veille", "Veille juridique", "attention", "la veille n'a jamais tourné", "Lancer la veille", "ressources/veille")
        else:
            ko = [x for x in run.sources if x.get("status") != "ok"]
            cert = [x for x in ko if "certificat" in (x.get("note") or "")]
            if ko:
                detail = f"{len(ko)} site(s) sur {len(run.sources)} non lus"
                if cert:
                    detail += f", dont {len(cert)} dont le certificat de sécurité a changé (à vérifier par une personne avant de l'accepter)"
                add("veille", "Veille juridique", "attention", detail, "Voir la veille", "ressources/veille")
            else:
                add("veille", "Veille juridique", "ok", f"{len(run.sources)} site(s) lus le {run.run_at:%d/%m}" + (f" · {pending} proposition(s) à examiner" if pending else ""))

        order = {"critique": 0, "attention": 1}
        return {"etat": "panne" if any(a["niveau"] == "critique" for a in alerts) else "attention" if alerts else "ok",
                "verifie_le": datetime.now().isoformat(timespec="seconds"), "checks": checks, "alertes": sorted(alerts, key=lambda a: order[a["niveau"]])}

    return r
