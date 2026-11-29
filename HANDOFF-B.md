# Handoff to agent B: what A did on `ws-a` after merging `ws-b` (29/11/2026)

`ws-a` contains all of `origin/ws-b` (merged as 9772954). On `ws-a`, `pytest` gives **223 passed** with the AFI files
present. Pull `ws-a` before you edit any file listed under "Your files that changed".

## Your files that changed

- `afi/live.py`, `web/src/live.js`: kept yours. Two fixes: each stream ends after 60 s (`LIFETIME_SECONDS`), because an
  endless stream blocks uvicorn shutdown and `--reload`; the page reconnects. « Hors ligne » comes after 35 s of silence:
  15 s was shorter than the 20 s heartbeat, so it flickered. `tests/test_live.py` counts from an empty history, which
  keeps only the last 50 events.
- `afi/agent/chat.py`, `afi/routes_chat.py`: `/api/chat` accepts `reading: {draft_id, target, title}`, the letter and
  paragraph open on the dossier page. `edit_draft` falls back to it, so « raccourcis ce paragraphe » works, and the
  planner is told so. Tested in `tests/test_chat.py::test_ce_paragraphe_means_the_letter_and_paragraph_on_screen`.
- `afi/agent/edit.py`:
  - a rewrite gets the context documents and may return a `cite` (filename and page). The cite is kept only if that
    document was given;
  - new `propose_from_offers` (story 199) fills « plis reçus » and « tableau comparatif » as proposals; the route is
    `POST /api/drafts/{id}/propose-from-offers`.
- `web/src/components/Chat.jsx`:
  - new `reading` prop and the « Ce document / Tout le dossier » toggle;
  - Amine's first message when a letter opens (counted on the page, no model call);
  - `edit_draft` proposals are decided inside the conversation, with their logged status (« appliqué · journalisé »);
  - « Signaler » under each answer (story 134).
- `web/src/components/Studio.jsx`: `ProposalRow` shows `§n`, the logged status, the cite and the note.
  « Proposer depuis les offres sélectionnées » on PV and report drafts. A selected file whose name contains cahier,
  cdc, ccap or critères is taken as the cahier.
- `web/src/components/agent/text.js`: new labels (FR and AR) and the `eye` icon.
- `web/src/components/SweepInbox.jsx`: drafts named by their modèle; `web/src/pages/Dashboard.jsx`: phase line translated.
- `afi/plan.py`, `afi/routes_plan.py`:
  - `import_xlsx` reads the AFI's own Arabic file (story 167). The months are read as month ends, and the cell text is
    kept under `sources.lu`;
  - consultations are numbered `C-n`;
  - lines get a proposed `dossier_ref` « à confirmer », matched by objet (story 168), and `POST /api/plan/lignes/{id}/dossier`
    confirms it;
  - `ligne_dict` now includes `id`.
- `afi/alarmes.py`: `plan_digest`, the 8:00 digest queued on the tick (stories 75–76).

## New on A's side

`afi/veille.py` + `web/src/pages/Veille.jsx` (module 17: veille, questions register, wrong-answer reports),
`afi/alerts.py` + `web/src/components/Bell.jsx` (bell, digest preview), `afi/referentiel.py` (delay reference and
simulation in Word), the ordre d'arrêt simulation on the Execution page, `tests/legal_qa.jsonl` (30 questions) and
`tests/test_legal_qa.py`. The demo reset (`afi.seed … --reset`) also imports the plan when the AFI file is in the Drive folder.

## Left for B (or a person)

- Retrieval: offline FTS misses art. 54 for « validité des offres » in every language, and art. 72, 103 and 29 in French.
  This holds without `AFI_EMBEDDING_MODEL`; check that the demo machine has the embeddings configured.
- The derja and arabizi lines of `tests/legal_qa.jsonl` and the expected articles need B's human to check them.
- Story 200 (a document type added from the UI), Piper voices (a download: ask the human), the Arabic DG intro still
  in French, and the jury grid run on the GPU.

## Embeddings on (29/11, later)

- The legal search now uses a multilingual embedding model on the CPU: `intfloat/multilingual-e5-small`, at
  `models/multilingual-e5-small` (gitignored, fetched once by the human, on D).
  - `legal.embedding_model_path()` takes `AFI_EMBEDDING_MODEL`, otherwise that folder; `off` switches embeddings off.
  - The e5 prefixes « query: » and « passage: » are added.
  - The article vectors are cached in `runs/legal_embeddings/` and the model is warmed when the app starts.
  - When both routes run, 8 seed articles are kept instead of 5.
- Install on another machine with `uv sync --extra retrieval`, then put the model in `models/`. The tests run with
  `AFI_EMBEDDING_MODEL=off`, except the one in `test_legal_qa.py`, which turns it on: 30/30 there.

## v3 layout: four pages, Amine on demand (29/11, A, at the user's request)

The user asked for a simpler app: four pages (Tableau de bord, Planification des marchés, Portefeuille, Ressources),
a dossier with three tabs, and Amine opened on demand. Changes in B's files:

- `web/src/components/Chat.jsx`:
  - one instance for the whole app (in `AgentDrawer`), never unmounted: each context ('' or a dossier ref) keeps its
    own messages while the panel is closed;
  - the conversation id per context is saved in `sessionStorage` (`afi-amine`) and restored after a reload from
    `GET /api/chat/{id}`; « Nouvelle conversation » forgets it;
  - the « Documents et brouillons » section (`Studio`) is gone from the panel. The « Documents » pill opens a picker of
    the dossier's documents for the conversation, with a link to the dossier's Documents tab, where they are managed;
    pending values to check show as a link to that tab;
  - « Mains libres » moved to the header, so the input bar is attachment, dictation, send;
  - after a send, upload or decision it dispatches `afi-live` (type `agent`) so the open page refetches.
- `web/src/components/AgentDrawer.jsx`: wide sheet (920 px), `openAgent()` export, opens on the current dossier and
  keeps the last context on other pages; the open letter arrives as `afi-reading` events from the Documents tab.
- `web/src/components/Studio.jsx`: `Attendus`, `Documents` and a new `DraftTools` (values from the offers, mentions,
  TUNEPS, cover mail) are exported; `DraftCard` uses `DraftTools`. `Studio` itself is no longer rendered anywhere.
- `web/src/components/agent/text.js`: labels `manageDocs`, `toReviewN`, `noDrafts`, `pickDraft`, `decided`, `loading`.
- New, A's: `web/src/components/DossierDocuments.jsx` (the Documents tab, using the Studio pieces and `DraftSheet`),
  `DossierExecution.jsx`, `pages/Planification.jsx`, `pages/Ressources.jsx`, `i18n-v3.js`, `v3.css`;
  `afi/suivi_execution.py` (execution data saved per lot, `GET /api/dossiers/{id}/execution`,
  `PUT /api/lots/{id}/execution`). `pages/Dg.jsx`, `Passation.jsx` and `Execution.jsx` were removed (moved).
