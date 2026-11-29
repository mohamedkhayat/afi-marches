"""Replay jury questions on the real local model. Never invoked by pytest."""
import json
import os
from pathlib import Path

import httpx
from afi.agent.client import private_endpoint


def run_questions(path):
    base_url = os.getenv("AFI_APP_URL", "http://127.0.0.1:8000")
    if not private_endpoint(base_url):
        raise ValueError("Le banc d'essai nécessite une application locale ou Tailscale")
    results = []
    with httpx.Client(base_url=base_url, timeout=120, trust_env=False) as client:
        for question in (json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()):
            conversation_id, turns = None, []
            selected = []
            fixture_names = {"pv_ouverture_ao11": ["pv_ouverture_ao11"],
                             "dossier_consultation_incomplet": ["dossier_consultation_incomplet"],
                             "offres_synthetiques": ["cahier_criteres", "offre_1", "offre_2", "offre_3"]}
            if any("[fixture:" in message for message in question["turns"]):
                portfolio = client.get("/api/portfolio").json()
                target = next((item for item in portfolio["items"] if item["ref"] == "AO 11/2026"), None)
                if target:
                    for marker, names in fixture_names.items():
                        if any(f"[fixture: {marker}]" in message for message in question["turns"]):
                            for name in names:
                                file = path.parents[2] / "data" / "fixtures" / f"{name}.docx"
                                response = client.post(f"/api/dossiers/{target['id']}/documents", files={"file": (file.name, file.read_bytes())})
                                response.raise_for_status()
                                selected.append(response.json()["id"])
            for message in question["turns"]:
                response = client.post("/api/chat", json={"message": message, "conversation_id": conversation_id,
                    "dossier": "AO 11/2026" if selected else None, "document_ids": selected})
                if response.status_code != 200:
                    turns.append({"status": "unavailable", "text": "", "tool_calls": [], "refused": False})
                    break
                turn = response.json()
                conversation_id = turn["conversation_id"]
                turns.append(turn)
            # What the user sees: the text and the blocks shown under it, not the raw tool results.
            text = "\n".join(turn["text"] + "\n" + json.dumps(
                [block for block in turn.get("blocks", []) if block.get("type") not in ("sources", "articles")],
                ensure_ascii=False) for turn in turns)
            tools ={call["name"] for turn in turns for call in turn["tool_calls"]}
            passed = (all(turn["status"] == "ok" for turn in turns)
                and all(term in text for term in question.get("must", []))
                and not any(term in text for term in question.get("must_not", []))
                # « prepare|check_procedure »: either tool answers the line
                and all(set(spec.split("|")) & tools for spec in question.get("tools", []))
                and (not question.get("refused") or turns[-1]["refused"]))
            results.append({"line": question["line"], "lang": question["lang"], "passed": passed, "turns": turns})
    return results


if __name__ == "__main__":
    root = Path(__file__).parent
    results = run_questions(root / "questions.jsonl")
    (root / "last_run.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    for row in results:
        print(f"{row['line']} ({row['lang']}) {'PASS' if row['passed'] else 'FAIL'}")
    raise SystemExit(0 if all(row["passed"] for row in results) else 1)
