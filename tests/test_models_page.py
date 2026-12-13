"""Administration › Modèles: providers on the AFI's network only, keys masked and kept outside the repo, switching models."""
import json

from afi.agent import providers
from afi.agent.client import Settings


def test_only_private_addresses_and_masked_keys(client):
    assert client.post("/api/modeles/fournisseurs", json={"nom": "OpenAI", "base_url": "https://api.openai.com/v1", "api_key": "sk-x"}).status_code == 422
    r = client.post("/api/modeles/fournisseurs", json={"nom": "Ollama", "kind": "openai", "base_url": "http://192.168.1.20:11434/v1", "api_key": "k-abcdefgh1234"})
    assert r.status_code == 200
    page = client.get("/api/modeles").json()
    assert "k-abcdefgh1234" not in json.dumps(page) and any(p["key_hint"] == "…1234" for p in page["providers"])
    assert set(page["roles"]) == {"main", "judge", "ocr"}


def test_switching_reaches_the_settings(client):
    pid = client.post("/api/modeles/fournisseurs", json={"nom": "vLLM", "kind": "openai", "base_url": "http://100.64.1.2:8000/v1"}).json()["id"]
    client.post("/api/modeles/activer", json={"provider": pid, "models": {"main": "qwen4-35b", "judge": "d1-3b"}})
    s = Settings()
    assert (s.base_url, s.model, s.judge, s.kind) == ("http://100.64.1.2:8000/v1", "qwen4-35b", "d1-3b", "openai")
    client.post("/api/modeles/activer", json={"provider": "env"})
    assert Settings().kind == "llama-swap" and providers.load()["active"] is None


def test_health_says_what_is_wrong_and_where_to_fix_it(client):
    h = client.get("/api/sante").json()
    keys = {c["cle"] for c in h["checks"]}
    assert keys >= {"modele", "echeances", "alarmes", "tournee", "veille"}
    m = next(c for c in h["checks"] if c["cle"] == "modele")
    assert m["etat"] == "panne"  # no key in the tests: said in words, with the page that fixes it
    assert next(a for a in h["alertes"] if a["cle"] == "modele")["href"] == "administration/modeles"


def test_changing_the_address_drops_the_stored_key(client):
    pid = client.post("/api/modeles/fournisseurs", json={"nom": "P", "base_url": "http://10.0.0.5:8000/v1", "api_key": "k-secret-1234"}).json()["id"]
    client.post("/api/modeles/fournisseurs", json={"id": pid, "base_url": "http://10.0.0.6:8000/v1"})
    assert providers.get(pid)["api_key"] == ""
