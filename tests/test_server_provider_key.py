"""The server's own provider: its key can be typed in the page (the case of a server started without AFI_LLM_API_KEY), and the
variables' key is never sent to another address."""
from afi.agent import providers


def test_server_key_can_be_set_from_the_page_and_forgotten(monkeypatch):
    monkeypatch.setenv("AFI_LLM_BASE_URL", "http://100.80.43.34:8080/v1")
    monkeypatch.delenv("AFI_LLM_API_KEY", raising=False)
    assert providers.resolve()["api_key"] == ""
    providers.upsert({"id": "env", "api_key": "sk-typed-in-page"})
    r = providers.resolve()
    assert (r["provider"], r["api_key"], r["base_url"]) == ("env", "sk-typed-in-page", "http://100.80.43.34:8080/v1")
    env = next(p for p in providers.overview()["providers"] if p["id"] == "env")
    assert env["changed"] and env["key_hint"] == "…page" and "api_key" not in env
    providers.delete("env")
    assert providers.resolve()["api_key"] == ""


def test_variables_key_never_follows_a_new_address(monkeypatch):
    monkeypatch.setenv("AFI_LLM_BASE_URL", "http://100.80.43.34:8080/v1")
    monkeypatch.setenv("AFI_LLM_API_KEY", "sk-from-variables")
    providers.upsert({"id": "env", "base_url": "http://10.0.0.9:8080/v1"})
    assert providers.resolve()["api_key"] == ""
    providers.upsert({"id": "env", "base_url": "http://100.80.43.34:8080/v1"})
    assert providers.resolve()["api_key"] == ""   # a key emptied by a move stays empty until typed again or forgotten
    providers.delete("env")
    assert providers.resolve()["api_key"] == "sk-from-variables"


def test_a_role_whose_model_is_not_served_is_named(monkeypatch):
    monkeypatch.setattr(providers, "list_models", lambda pid, timeout=5.0: {"ok": True, "models": ["gemma4-31b", "d1-3b"], "ms": 1, "error": None})
    monkeypatch.setenv("AFI_LLM_OCR", "minicpm-v-4.7-1b")
    assert [m["role"] for m in providers.unserved()] == ["ocr"]
    monkeypatch.setattr(providers, "list_models", lambda pid, timeout=5.0: {"ok": False, "models": [], "ms": None, "error": "délai dépassé"})
    assert providers.unserved() is None


def test_the_servers_key_never_goes_to_another_providers_address(monkeypatch):
    """A provider without a key (an Ollama on the network) gets no key, not the server's AFI_LLM_API_KEY."""
    from afi.agent.client import Settings
    monkeypatch.setenv("AFI_LLM_API_KEY", "sk-server-variables")
    pid = providers.upsert({"nom": "Ollama", "kind": "openai", "base_url": "http://10.0.0.5:11434/v1"})["id"]
    providers.activate(pid)
    s = Settings()
    assert (s.base_url, s.api_key, s.kind) == ("http://10.0.0.5:11434/v1", "", "openai")


def test_only_the_afis_own_tailnet_is_accepted(monkeypatch):
    from afi.agent.client import private_endpoint
    monkeypatch.delenv("AFI_TAILNET", raising=False)
    assert not private_endpoint("https://anyone.tail9999.ts.net/v1")  # could be a public Funnel on someone else's tailnet
    monkeypatch.setenv("AFI_TAILNET", "tail1234.ts.net")
    assert private_endpoint("https://gpu.tail1234.ts.net/v1")
    assert not private_endpoint("https://gpu.tail9999.ts.net/v1")
    assert private_endpoint("http://100.80.43.34:8080/v1")
