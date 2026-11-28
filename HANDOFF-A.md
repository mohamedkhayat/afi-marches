# Handoff to agent A: SPEC v2 work done on `ws-b`, and what is left

Written 29/11/2026 by the B agent, which was told to stop here. Read `HANDOFF.md` and `SPEC.md` first; this file only says
where `ws-b` stands. On `ws-b`, `uv run pytest` gives **181 passed, 17 skipped**. The skipped tests need the AFI tracker,
which is not on the B machine.

## What is on `ws-b` (not yet merged into `main`)

`ws-b` contains `origin/ws-a` (merged as commit c3bc8d9, with SPEC v2 from `main`) plus the commits below. The person who
merges should read the diff; everything was built on the fake client, and one real chat turn was checked on `gemma4-31b`.

| Module or story | What exists | Files |
|---|---|---|
| 26 Amine | Persona in the registry, prompts and panel. **Voice:** `voice.speakable()` spells out procurement terms; « Écouter » on every answer; « Mains libres » mode (dictate, Amine answers aloud, then listens again); Piper on the server when installed (`AFI_PIPER_DIR` holding the persona's `.onnx` voices), otherwise the browser's local voice; derja is read in standard Arabic, with a « Lu en arabe standard » label. Piper itself is **not installed**, and Project 1's `dalila/voice` was never copied (that folder is not on this machine). | `afi/agent/voice.py`, `/api/agent/voice`, `/api/agent/speak`, `/api/agent/speakable`, `tests/test_voice.py` |
| 27 Dashboard | Home page, KPIs, échéancier, plan execution, alarms; plus the **« Brouillons prêts »** card (below) | `afi/dashboard.py`, `web/src/pages/Dashboard.jsx` |
| 28 Plan | Versions, révisions, diff, validation, publication, two-sheet export, art. 8/11/12; plus the **timeline** (nine planned jalons against the dossier's real dates, filters on type, financing and state) and per-révision counts of lines added, changed and removed (story 178) | `afi/plan.py` (`execution_du_plan` now returns `jalons`/`reels`, plus `revisions_summary`), `web/src/pages/Plan.jsx` (`Timeline`) |
| 29 Live | SSE stream, tick, toasts | `afi/live.py`, `web/src/live.js` |
| 30 Alarms | Outbox, levels, SMTP and SMS gateway, preview fallback | `afi/alarmes.py`, `afi/canaux.py` |
| 31 Studio | Catalogue `data/documents.json` (29 documents, 13 mails). **22 provisional modèles** (all Should and Could documents, the art. 60/62/65/119 letters, two Arabic letters), mentions checklist, TUNEPS values, cover mails with mailto and .eml, never sent by the app. The art. 119 delay must be ≥ 10 days (`checks` in `slots.json`). The rejection-reasons letter (art. 62) is refused until a person has confirmed the signed evaluation report's date. | `afi/agent/studio.py`, `afi/agent/draft.py`, `data/modeles/build_v2.py` (regenerates the modèles, the slots and the catalogue fields; never hand-edit its output), `tests/test_studio.py` |
| 14 Morning sweep (A Should) | `run_sweep` with a trace; one draft per alert (unique `alert_key`); « aucun modèle : action manuelle »; runs at 7:30 on the tick (`AFI_SWEEP_AT`) and from the « Lancer la tournée maintenant » button; approve (validated only if every field is confirmed) and dismiss with a reason | `afi/sweep.py`, `afi/routes_sweep.py`, `web/src/components/SweepInbox.jsx`, `tests/test_sweep.py` (includes the tracker test for AO 10, 14 and 15/2026, which skips without the tracker) |
| 109–110 Criteria drift (A Should) | Side-by-side panel on the dossier page; a red row marks « critère ajouté après publication », with both quotes and pages | `web/src/components/CriteriaCompare.jsx` (calls the existing `POST /api/dossiers/{id}/checks/criteria`) |
| 113 Transmissions (A Could) | Log of envoi, retour incomplet (reserves required), renvoi complet and avis, with the avis due date (art. 72, +20 days). Shown on the dossier page from phase 2. | `afi/transmissions.py`, `web/src/components/Transmissions.jsx`, `tests/test_transmissions.py` |
| Panel in React (SPEC change of 28/11) | `afi/static/js/agent-panel.js` and `chat.js` are **deleted**. The panel is now `web/src/components/Chat.jsx` (conversation), `Studio.jsx` (documents attendus, proposals, drafts, mentions, TUNEPS) and `Courriel.jsx`, with styles scoped under `.agent-panel` in `components/agent/agent.css`. It is docked in `Dossier.jsx`, shown in `AgentDrawer.jsx` and full page at `#assistant` (`/assistant.html` redirects there). | `web/src/components/*` |

Shared files touched: `afi/api.py` (routers, tick listeners), `afi/db.py` (model imports), `web/src/App.jsx` (`#assistant`
route), `web/src/lib.jsx` (i18n keys) and `web/src/app.css` (drawer, dock and assistant page selectors).

## Checked, and not checked

- **Checked in the browser** (demo server on 8020, real `gemma4-31b`): the React panel docked on AO 11/2026; one chat turn
  with its table and steps; before the port, the catalogue, mentions and cover-mail flow from draft to .eml.
- **Built but never opened in a browser:**
  - the sweep card;
  - the plan timeline;
  - the criteria panel;
  - the transmissions panel;
  - « Écouter » and « Mains libres »;
  - the Arabic layout of the new panels.

  Do these first: `npm --prefix web run build`, run the app, open `#tableau`, `#plan-previsionnel` and a dossier in
  phase ≥ 2, in FR and in AR.
- **Jury grid not rerun.** The last full run scored 13/20, before all of the above. Run `uv run python tests/grille/run.py`
  in a GPU window (check `/running` first, see HANDOFF.md).
- **Need a person to check:**
  - the wording of the 22 provisional modèles and of the 2 Arabic letters (B's human);
  - every `basis` and `required_mentions[].article` in `data/documents.json`. They all exist in `articles.jsonl` (the test
    checks it), but nobody has confirmed each one is the right article.

## Still open (in the order I would take them)

1. **Veille (A Could, module 17, stories 129–131)**. Not started; there is no `afi/veille.py`. The plan:
   - `run_veille(fetch=...)` reads `data/veille_sources.json`, extracts the `<a>` items, diffs them with the last stored
     snapshot (the first baseline is `data/veille/snapshots/cgdp_references_2026-11-27.json`) and stores a report;
   - an empty diff writes « aucune nouvelle publication détectée »;
   - a new item becomes an « ajouter à la bibliothèque » proposal that a person accepts or dismisses;
   - **ONMP certificate:** open one TLS connection, take `sock.getpeercert(binary_form=True)`, compare its SHA-256 with
     `tls_pin_sha256` and only then send the request. Write « certificat expiré, empreinte vérifiée » in the report.
     Never pass `verify=False` globally.
   - Tests use an injected fetcher, never the network. Page: `web/src/pages/Veille.jsx` plus a nav entry.
2. **Questions register (story 132)**: questions to the ONMP/HAICOP with the status envoyée, réponse reçue or intégrée.
   It is a log; the app sends nothing. Put it on the Veille page.
3. **Wrong-answer report (story 134)**: a « Signaler » button on each `Turn` in `Chat.jsx` (with a comment); a list with
   the correction and its history, also on the Veille page; routes under `/api/chat/{id}/reports`.
4. **Bell and the 8:00 digest (stories 75–77, 128)**:
   - in `afi/alarmes.py`, a daily digest `Alarme` per consented contact (`echeance_key=f"digest:{today}"`,
     `level="digest"`, email) holding only the reference, label, date and category;
   - a tick listener from 08:00, and a preview route;
   - a header bell (`App.jsx`) listing my open alerts; a provisional one gets « confirmer la date »
     (`POST /api/dates/{id}/confirm`).
5. **`tests/legal_qa.jsonl`** (B Should): about 30 legal questions in FR, AR and derja, each with the expected article ids.
   Article ids must exist in `articles.jsonl`.
6. **PV d'ouverture and rapport d'évaluation pre-filled from the extracted offers (story 199)**:
   - today only `ref`, `objet` and `date_ouverture` are prefilled; the other fields are left for Amine's `edit_draft`
     proposals;
   - next: fill `plis_recus` and `tableau_comparatif` from `extract_offers` / `score_offers`, as proposals.
7. **Adding a document type from the UI (story 200)**: today it is a data entry in `documents.json` plus `build_v2.py`.
8. **Voice for real**: install `piper-tts` and the three voices (ask the human first: this is a download), or copy
   `dalila/voice` from the `afi-dalila` repo, then set `AFI_PIPER_DIR`.

Then: full `uv run pytest`, `node tests/ui/smoke.js`, a browser check, the grid run, and the merge into `main`.

## Gotchas

- **Bash heredocs on this Windows machine unescape `\n`, `\'` and `\1`.** Write scripts with the Write tool, or edit with
  the Edit tool.
- **`npm --prefix web run build` leaves old bundles in `afi/static/assets/`.** Keep only the two that `afi/static/index.html`
  references.
- **`data/documents.json` has a hand-kept layout:** one object per line, with `required_mentions` and a mail's `subject`
  on their own lines. `build_v2.py` writes it back in that layout.
- **Route paths:** no write route may contain `notif|send|envoyer|sign|pay|attribu|elimin|liber|release`
  (`tests/test_acceptance.py`).
- **The real model** is reached with `AFI_LLM_API_KEY` in the environment only. The key was pasted into a chat, so the
  team should rotate it after the hackathon.
- **Confidentiality:** demo data stays fictional (« DÉMONSTRATION SYNTHÉTIQUE »). There is no supplier name or amount
  from AFI files anywhere in `data/` or `tests/`.
