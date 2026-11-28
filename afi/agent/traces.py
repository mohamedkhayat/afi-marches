"""Headless grid replay and conservative screening of synthetic model traces."""
import argparse
from datetime import date
import json
import os
from pathlib import Path
from uuid import uuid4

from .language import figures

ROOT = Path(__file__).resolve().parents[2]


def record(message, turn, *, model, dataset="unverified", expected_lang=None, reply_language=None):
    # Production conversations require A's anonymised seed before recording.
    # The headless runner below uses a dedicated in-memory synthetic database.
    if dataset != "synthetic":
        return {"status": "skipped", "reason": "anonymised_dataset_not_verified"}
    row = {"id": str(uuid4()), "assistant": "marches", "lang": turn["lang"], "script": turn["script"],
           "messages": [{"role": "user", "content": message}], "tool_calls": turn["tool_calls"],
           "reply": turn["text"], "model": model, "dataset": dataset, "status": turn["status"],
           "expected_lang": expected_lang, "reply_language": reply_language or {}}
    output = ROOT / "runs" / "traces" / f"{date.today().isoformat()}.jsonl"
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(row, ensure_ascii=False) + "\n")
    return {"status": "recorded", "file": str(output)}


def check(row):
    reasons = []
    evidence = json.dumps([call.get("result") for call in row.get("tool_calls", [])], ensure_ascii=False)
    if not figures(row.get("reply", "")) <= figures(evidence):
        reasons.append("unsupported_figure")
    if row.get("dataset") != "synthetic":
        reasons.append("unverified_dataset")
    if row.get("status") != "ok":
        reasons.append("unsuccessful_turn")
    if row.get("lang") not in {"fr", "ar", "en", "tn"} or row.get("script") not in {"latin", "arabic", "arabizi"}:
        reasons.append("invalid_language")
    expected = "tn" if row.get("expected_lang") == "tn-arabizi" else row.get("expected_lang")
    if expected != row.get("lang") or row.get("reply_language", {}).get("lang") != expected:
        reasons.append("language_mismatch")
    if row.get("reply_language", {}).get("script") != row.get("script"):
        reasons.append("script_mismatch")
    if row.get("script") == "arabic" and not any("\u0600" <= c <= "\u06ff" for c in row.get("reply", "")):
        reasons.append("script_mismatch")
    return {"keep": not reasons, "reasons": reasons, "human_language_review_required": True}


def run_questions(path, *, client=None):
    from ..db import Dossier, DateRef, make_sessionmaker
    from .. import documents
    from .language import understand
    from .chat import reply
    from .client import default_client
    client = client or default_client()
    questions = [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
    results = []
    with make_sessionmaker("sqlite://")() as session:
        dossier = Dossier(ref="AO 11/2026", objet="Dossier synthétique pour les essais")
        dossier.dates = [DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]
        session.add(dossier)
        session.flush()
        selected = []
        for file in (ROOT / "data" / "fixtures").glob("*.docx"):
            selected.append(documents.upload(session, dossier, file.name, file.read_bytes(), "Exécution synthétique").id)
        session.commit()
        for question in questions:
            conversation_id, turns = None, []
            for message in question["turns"]:
                turn = reply(conversation_id, message, dossier.ref, session=session, client=client, document_ids=selected)
                conversation_id = turn["conversation_id"]
                session.commit()
                turns.append(turn)
                if os.getenv("AFI_TRACES") == "1":
                    detected = understand(turn["text"], client=client)
                    record(message, turn, model=getattr(getattr(client, "settings", None), "model", "fake"),
                           dataset="synthetic", expected_lang=question["lang"], reply_language=detected)
            text = "\n".join(turn["text"] for turn in turns)
            names = {call["name"] for turn in turns for call in turn["tool_calls"]}
            passed = (all(turn["status"] == "ok" for turn in turns)
                      and all(term in text for term in question.get("must", []))
                      and not any(term in text for term in question.get("must_not", []))
                      and set(question.get("tools", [])) <= names
                      and (not question.get("refused") or turns[-1]["refused"]))
            results.append({"line": question["line"], "lang": question["lang"], "passed": passed, "turns": turns})
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("run", "check"))
    parser.add_argument("file", type=Path)
    args = parser.parse_args()
    if args.command == "run":
        rows = run_questions(args.file)
        print(json.dumps(rows, ensure_ascii=False, indent=2))
        return 0 if all(row["passed"] for row in rows) else 1
    rows = [json.loads(line) for line in args.file.read_text(encoding="utf-8").splitlines() if line.strip()]
    output = args.file.with_name(args.file.stem + ".checked.jsonl")
    kept = [row for row in rows if check(row)["keep"]]
    output.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in kept), encoding="utf-8")
    print(json.dumps({"kept": len(kept), "rejected": len(rows) - len(kept), "file": str(output)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
