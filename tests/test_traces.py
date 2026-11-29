from afi.agent.traces import check


def trace(**values):
    return {"reply": "Montant 50", "tool_calls": [{"result": {"amount": 50}}],
            "dataset": "synthetic", "status": "ok", "lang": "fr", "script": "latin",
            "expected_lang": "fr", "reply_language": {"lang": "fr", "script": "latin"}, **values}


def test_trace_rejects_unsupported_figures_and_unverified_datasets():
    assert check(trace())["keep"]
    assert not check(trace(reply="Montant 999"))["keep"]
    assert not check(trace(dataset="unverified"))["keep"]
    assert not check(trace(status="unavailable"))["keep"]


def test_trace_rejects_wrong_script():
    assert not check(trace(script="arabic"))["keep"]
