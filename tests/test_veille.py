"""Veille (module 17, stories 129–132, 134): diff against the last list, « aucune nouvelle publication détectée », proposals
decided by a person, the pinned certificate, the questions register and wrong-answer reports. No network: an injected
fetcher, and a local TLS server for the pin."""
import ssl
import threading
from datetime import date
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from fastapi.testclient import TestClient

from afi import veille
from afi.api import create_app
from afi.db import make_sessionmaker

PAGE = '<a href="/a.pdf">Décret n° 1039 de 2014 réglementant les marchés publics</a><a href="#">menu</a>'


def fake(pages):
    def fetcher(source):
        if source["url"] not in pages:
            raise OSError("hors ligne")
        return pages[source["url"]], ""
    return fetcher


@pytest.fixture
def session():
    with make_sessionmaker("sqlite://")() as s:
        yield s


def test_links_keep_titled_content_links_only():
    chrome = '<nav><a href="/x">Les membres du Gouvernement et leurs cabinets</a></nav>'              '<div class="region-footer"><p><a href="/y">Contactez les bureaux régionaux de la présidence</a></div>'
    assert veille.links(chrome + PAGE, "https://x.tn/fr/") == [
        {"title": "Décret n° 1039 de 2014 réglementant les marchés publics", "url": "https://x.tn/a.pdf"}]


def test_first_look_is_a_baseline_then_only_changes_are_reported(session, monkeypatch):
    src = {"name": "Source", "url": "https://x.tn/fr/"}
    monkeypatch.setattr(veille, "sources", lambda: [src])
    monkeypatch.setattr(veille, "baseline", lambda source: None)
    first = veille.run_veille(session, fetcher=fake({src["url"]: PAGE}))
    assert first.summary == veille.NOTHING_NEW and "premier relevé" in first.sources[0]["note"]
    again = veille.run_veille(session, fetcher=fake({src["url"]: PAGE}))
    assert again.summary == veille.NOTHING_NEW  # story 130: an empty check is still logged
    more = PAGE + '<a href="/b.pdf">Arrêté du 1er décembre 2026 relatif aux seuils</a>'
    third = veille.run_veille(session, fetcher=fake({src["url"]: more}))
    assert third.summary.startswith("1 publication") and third.sources[0]["new"][0]["url"] == "https://x.tn/b.pdf"
    [p] = session.query(veille.VeilleProposal).all()
    assert p.status == "pending" and p.title.startswith("Arrêté")  # story 131: nothing enters the library by itself


def test_an_unreachable_source_is_said_and_does_not_reset_the_list(session, monkeypatch):
    src = {"name": "Source", "url": "https://x.tn/fr/"}
    monkeypatch.setattr(veille, "sources", lambda: [src])
    monkeypatch.setattr(veille, "baseline", lambda source: [{"title": "Décret n° 1039 de 2014 réglementant", "url": "https://x.tn/a.pdf"}])
    down = veille.run_veille(session, fetcher=fake({}))
    assert down.sources[0]["status"] == "injoignable" and "injoignable" in down.summary


def test_cgdp_baseline_is_the_stored_snapshot():
    cgdp = next(s for s in veille.sources() if "cgdp" in s["url"])
    assert len(veille.baseline(cgdp)) == 13


def test_every_onmp_source_is_pinned_and_no_other():
    for s in veille.sources():
        assert bool(s.get("tls_pin_sha256")) == ("marchespublics.gov.tn" in s["url"])


@pytest.fixture
def tls_server(tmp_path):
    """A local HTTPS server with a self-signed certificate: like the ONMP's expired one, the normal check fails."""
    import shutil
    import subprocess
    if not shutil.which("openssl"):
        pytest.skip("openssl absent")
    subprocess.run(["openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes",
                    "-keyout", str(tmp_path / "k.pem"), "-out", str(tmp_path / "c.pem"), "-days", "1", "-subj", "/CN=localhost"],
                   check=True, capture_output=True)
    der = ssl.PEM_cert_to_DER_cert((tmp_path / "c.pem").read_text())

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(PAGE.encode())

        def log_message(self, *a):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(tmp_path / "c.pem", tmp_path / "k.pem")
    server.socket = ctx.wrap_socket(server.socket, server_side=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"https://127.0.0.1:{server.server_port}/fr/", veille.fingerprint(der)
    server.shutdown()


def test_the_pinned_certificate_is_read_and_any_other_refused(tls_server):
    url, pin = tls_server
    html, note = veille.fetch({"url": url, "tls_pin_sha256": pin})
    assert "Décret" in html and note == veille.PINNED_NOTE
    with pytest.raises(ssl.SSLError):
        veille.fetch({"url": url, "tls_pin_sha256": "00:" * 31 + "00"})
    with pytest.raises(ssl.SSLError):
        veille.fetch({"url": url})  # no pin: the normal check alone decides
    assert ssl.create_default_context().verify_mode == ssl.CERT_REQUIRED  # nothing switched off globally


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(veille, "fetch", fake({}))
    return TestClient(create_app("sqlite://", today=date(2026, 11, 28)))


def test_proposal_accept_and_dismiss_routes(client, monkeypatch):
    src = {"name": "Source", "url": "https://x.tn/fr/"}
    monkeypatch.setattr(veille, "sources", lambda: [src])
    monkeypatch.setattr(veille, "baseline", lambda source: [])
    monkeypatch.setattr(veille, "fetch", fake({src["url"]: PAGE}))
    run = client.post("/api/veille/run").json()
    assert run["summary"].startswith("1 publication") and run["sources"][0]["count"] == 1
    [p] = client.get("/api/veille").json()["proposals"]
    assert client.post(f"/api/veille/proposals/{p['id']}/accept").json()["status"] == "accepted"
    assert client.post(f"/api/veille/proposals/{p['id']}/dismiss").status_code == 409


def test_questions_register_moves_forward_only(client):
    q = client.post("/api/questions", json={"organisme": "HAICOP", "objet": "Délai de prorogation des offres",
                                            "sent_on": "2026-11-20"}).json()
    assert q["status"] == "envoyée"
    assert client.post(f"/api/questions/{q['id']}/status", json={"status": "réponse reçue"}).status_code == 422  # no answer
    q = client.post(f"/api/questions/{q['id']}/status", json={"status": "réponse reçue", "answer": "Avis du 25/11"}).json()
    assert q["status"] == "réponse reçue" and len(q["history"]) == 2
    assert client.post(f"/api/questions/{q['id']}/status", json={"status": "envoyée"}).status_code == 422
    assert client.post(f"/api/questions/{q['id']}/status", json={"status": "intégrée"}).json()["status"] == "intégrée"


def test_a_wrong_answer_report_keeps_its_correction_and_history(client):
    x = client.post("/api/chat/c1/reports", json={"turn": 3, "answer": "J120 le 10/12", "comment": "Mauvaise date"}).json()
    assert x["status"] == "ouvert"
    x = client.post(f"/api/reports/{x['id']}/correct", json={"correction": "J120 le 09/12/2026"}).json()
    assert x["status"] == "corrigé" and [h["step"] for h in x["history"]] == ["signalé", "corrigé"]
    assert client.get("/api/reports").json()[0]["correction"] == "J120 le 09/12/2026"


def test_any_error_of_one_source_is_its_status_and_the_others_are_read(monkeypatch):
    srcs = [{"name": "Bad", "url": "https://bad.tn/"}, {"name": "Good", "url": "https://good.tn/"}]
    monkeypatch.setattr(veille, "sources", lambda: srcs)

    def fetcher(source):
        if "bad" in source["url"]:
            raise LookupError("unknown encoding: windows-1256x")
        return PAGE, ""
    rows = [row for _, row in veille.collect(fetcher)]
    assert [r["status"] for r in rows] == ["injoignable", "ok"] and rows[1]["items"]


def test_the_tick_only_starts_the_daily_run_in_its_own_thread(session, monkeypatch):
    started = []
    monkeypatch.setattr(veille, "due_today", lambda s, now=None: True)
    monkeypatch.setattr(veille.threading, "Thread", lambda **k: type("T", (), {"start": lambda self: started.append(k["target"])})())
    veille.on_tick(session, [], date(2026, 11, 28))
    assert started == [veille.daily] and not session.query(veille.VeilleRun).count()  # nothing fetched in the tick
