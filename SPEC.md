# Spec v2: Amine, the AFI's procurement agent

Status: ready-for-agent, **living**, v2 (approved by the team lead on 28/11) · 28/11/2026 · Hackathon AGENTIC (ESPRIT, 28–29/11/2026, 24 hours), Project 2 "Cycle de vie des marchés publics"

> **This spec will change during the hackathon.** Start work now on what is written. Parts are still moving, mainly the models, the GPU plan and the distillation step (see [Changes](#changes)), and new changes land on `main`. For coding agents:
> - Pull `main` and re-read [Changes](#changes) before each checkpoint and whenever your human says the spec moved.
> - If the code, the tests and this spec disagree, stop and ask your human. Don't pick one yourself.
> - Contracts pinned by tests (HANDOFF.md, "Contracts the tests already pin") change only after a message to the whole team. Everything else can shift; keep model names, URLs and GPU timings in config, never in code.

## Changes

Newest first. Each entry says what moved and who it affects.

- **28/11 evening, v2 (affects A and B), approved by the team lead.** From the AFI's walkthrough of their annual plan and the team lead's request. Each item below is detailed in its story section and module:
  - **The agent is called Amine** (أمين, "trustworthy, the keeper of what is entrusted"), a male persona, and **speaks** with a male voice. Speech reuses Project 1's voice code (`dalila/voice`, done and tested on 28/11): the same two-pass faster-whisper STT with a Tunisian derja model, and Piper TTS, all on CPU, with male Piper voices of our own. Stories 153–158, module 26.
  - **Every mail and letter the AFI writes along the cycle** joins the catalogue: convocations, prorogation requests, the requests for missing documents (art. 60), rejection reasons (art. 62), precisions on an abnormally low offer (art. 65), mise en demeure (art. 119), transmissions. Amine drafts the subject, body and attachments; the person sends it from their own mailbox. Stories 201–206, module 31.
  - **The home page is a dashboard** (Tableau de bord): KPIs, plan execution, échéances of the next 30 days, critical marchés, alarms sent, drafts ready. The "plan de lotissement" board moves to a Portefeuille page, unchanged. Stories 159–166, module 27.
  - **The annual plan is a living object.** It is imported from the September 2026 update, then revised in the app: a new project becomes a plan line, Amine back-plans its nine milestones, and each validated change is a numbered révision exported in the official format for publication. The art. 8 and art. 12 deadlines (publication 30 days before any procedure, 7 days after a révision, notification to the control commissions by the end of February) become rules. Stories 167–178, module 28.
  - **Real time.** Every open screen updates within seconds of any change, by a user or by the rules tick (every 5 minutes, not only at 8:00). Stories 179–181, module 29.
  - **Real alarms by SMS and email** before due dates, replacing the digest preview. Email goes through SMTP; SMS goes through an Android phone running an SMS gateway on the LAN or Tailscale. A message carries the reference, the échéance and its date, never a supplier name or an amount. These alarms are internal reminders to AFI staff, not the "notification" of a marché, which stays human. Stories 182–190, module 30.
  - **Document catalogue with AI-assisted drafting.** Every document the AFI produces along the cycle (from the plan prévisionnel to the mainlevée) is listed with its legal basis, its phase and the TUNEPS screen it feeds. Amine drafts it from a modèle and the dossier's data, checks the mentions the decree requires, and a person validates it. Stories 191–200, module 31.
  - Out of Scope loses "sending real email or SMS" and Project 1's TTS line; it gains "no Tunisian voice" and keeps "no live TUNEPS integration".
  - New glossary terms in CONTEXT.md: Amine, Plan prévisionnel, Ligne du plan, Révision du plan, Jalon, Alarme, Canal, Catalogue des documents, Courriel, Rappel (a reminder; « relance » stays the new procedure after an infructueux).
  - **Pinned test to respect:** `test_no_route_performs_a_reserved_action` rejects any write route whose path contains `notif`, `send`, `envoyer`, `sign`, `pay`, `attribu`, `elimin`, `liber` or `release`. Alarm routes therefore use `alarmes` and `canaux`, never `notifications` or `send`.

- **28/11, front end now React (affects B and A).** On the team's request the plain-JS front end is replaced by React + Vite in `web/` (the decision in « Open choices » below is reversed). The build lands in `afi/static/`, so FastAPI still serves everything and the demo needs no Node at run time. Pages: portfolio, dossier, execution, passation, DG with simulation, import, référentiel. B writes the chat panel and document views as React components in `web/src/` (not `agent-panel.js` / `chat.js`); the CSS classes of the prototype (`app.css`) stay the design.

- **28/11, models and GPU (affects B, and A's timeline).** Both projects now run on `gemma4-31b`. After both H14 merges, a single LoRA of `gemma-4-12B-it` is distilled from the 31B's traces on both projects and replaces the 31B at H18–H19 only if it passes a gate (Project 1's ADR 0002). Consequences:
  - There is no separate derja service from Project 1 any more, and `AFI_DERJA_URL` is gone. The main model reads and writes derja and arabizi itself (module 19).
  - The card is no longer busy H1–H7. From H1, B may call `gemma4-31b` whenever the GPU check passes. It is busy H14–H18 (trace generation, then training).
  - B adds conversation traces and a headless runner (module 25), because Project 2's traces feed the shared fine-tune.
  - Swapping in the 12B is a change to `AFI_LLM_MAIN` only.

The work is split into two workstreams (see [Work split](#work-split-24-hours-two-people-with-coding-agents)), one person each, each driving a coding agent in parallel. The team has four people: two build Project 1 (Dalila, the headline project, in its own repo), two build this one, and the Project 1 lead also supervises Project 2. Both projects share the GPU (see [GPU sharing](#gpu-sharing-with-project-1)). Requirement references (BF01–BF18, §VI, §XIII, Annexe 1) point to the AFI brief « CC_AFI_assistant AI vérifiée ».

**Scope is ranked by the jury grid** (`Guide d'évaluation_AgenticHack.xlsx`, kept at the repo root, untracked). The jury asks the agent the grid's questions live, so every Must maps to a grid line: see [Jury grid coverage](#jury-grid-coverage). When a feature and a grid line compete for time, the grid line wins.

Vocabulary follows [CONTEXT.md](CONTEXT.md) (Dossier, Procédure, Lot, Marché, Date de référence, Échéance provisoire, Chargé, Escalade, Modèle, Pénalité indicative, Ordre de service, Relance, and the v2 terms: Amine, Plan prévisionnel, Ligne du plan, Révision du plan, Jalon, Alarme, Canal, Catalogue des documents, Courriel, Rappel). Visual design follows [DESIGN.md](DESIGN.md) and the approved prototype (`prototypes/app-shapes.html`, v7). Product truth is in [PRODUCT.md](PRODUCT.md).

## Problem Statement

The Service des marchés at the AFI follows about 40 procurement dossiers a year in one Excel tracker (`as .xlsx`, sheet « آجال الصفقات ») and an annual plan spreadsheet. Deadlines are worked out by hand-written Excel formulas, and nobody is warned when one passes. The tracker of 16/11/2026 shows the cost:

- Eight dossiers (AO 01/2025 to 08/2026) were approved by the Conseil d'administration on 24/09/2026. Their offers stopped being valid (J120) between 17/09 and 18/10/2026, before any marché was signed. Nothing in the file flags this.
- AO 11/2026 and AO 12/2026 have been in evaluation for 89 and 75 days, against the 15-day internal target in the DG's note.
- Three opening dates (AO 16, 17, 18/2026) passed after the file was last updated, and nobody has recorded a PV.
- Formulas break silently: `#NUM!` in the J120 column, 01/01/1900 dates, and serial numbers (46342) where a duration should be.
- Three procedures are marked "غير مبرمج بالمخطط" or "/", meaning they are not in the annual plan, and nothing counts them.
- The annual plan (« المخطط التقديري السنوي لإبرام الصفقات », two sheets: appels d'offres and consultations) is a separate spreadsheet revised by hand; the current file is the September 2026 update. When a new need appears, someone adds a row, guesses nine milestone months and re-sends the file. Nothing checks that a procedure starts only after the plan or its révision was published (art. 8, art. 12), and planned dates are never compared with real ones.
- An alert only helps if someone sees it. Today nobody is told anything; staff are often away from their desk, so a warning that lives only in a web page is not enough.

Staff also spend their time typing documents (plan, avis, cahier des charges, convocation, PV, rapport, prorogation, ordre de service) whose values they copy from other documents, and they rebuild the list of required mentions from memory. Legal questions are answered from memory, without the article. The execution side (ordres de service, décomptes, garanties, pénalités) lives in separate files and people's heads.

The DG has no live view of where each dossier stands or what is late.

## Solution

A local web application that follows each dossier from the annual plan to final settlement, with an AI agent, **Amine**, docked inside the dossier and available as a conversation over the whole portfolio. It opens on a live dashboard and warns people by SMS and email before a deadline passes.

- **Amine, the agent:** a male persona with a name, an avatar and a voice. He introduces himself once (« Je suis Amine, l'assistant marchés de l'AFI »), speaks in the first person, and reads his answers aloud on request with a male voice. The name, the greeting and the voices are configuration, so the AFI can rename him without code.
- **Tableau de bord (home):** one live screen with the KPIs, the execution of the annual plan (planned versus real), the échéances of the next 30 days, the most critical marchés, the alarms sent today and the drafts Amine prepared. It updates itself; nobody presses refresh.
- **The annual plan, kept up to date:** the plan prévisionnel is imported once, then lives in the app. A new project (« on a un nouveau projet : étude géotechnique de la ZI X, 80 mDT ») becomes a proposed plan line with its procedure and nine milestones back-planned by the rules engine; a validated change is a numbered révision, exported in the official two-sheet format and paired with the avis to publish. The rules engine adds the plan's legal deadlines (art. 8, art. 12).
- **Alarms that reach people:** before each due date, the owner and the chargé get an SMS and an email at the levels set per rule (for example J−7 email, J−3 email and SMS, due date SMS, overdue SMS to the chef de service). Every alarm sent is logged and shown on the dashboard.
- **Every document of the cycle, drafted with Amine:** a catalogue of the AFI's procurement documents (plan, avis, cahier des charges, convocation, PV, rapport d'évaluation, prorogation, ordre de service, réception, mainlevée, synthèse DG…), each with its legal basis and the TUNEPS screen it feeds. Amine fills the known values as sourced chips, drafts the free text, checks the mentions the decree requires and leaves a « PROJET À VALIDER » draft for a person.
- **Assistant marchés (the conversation the jury tests):** one chat with Amine, global or opened from a dossier, that:
  - keeps the conversation's context (« ce même marché » resolves to the dossier being discussed);
  - asks for what is missing instead of guessing (« 50 ordinateurs : quel montant estimé ? »);
  - takes corrections into account and says which result changed;
  - answers in detail, then as a short synthesis or a table on request;
  - understands French, Arabic, English, Tunisian derja and arabizi, typed or dictated, through the main model's language layer (module 19);
  - refuses politely what is outside public procurement and restates what it can do.

  It answers by calling the app's own functions (rules engine, procedure check, execution analysis, DG ranking, legal library, documents), so every figure comes from code or from a quoted document, never from the model's memory.
- **Passation, prepared end to end:** from a need (« acquérir 50 ordinateurs »), the agent proposes the procedure and commission (art. 50, BF04–BF05), the pieces of the dossier (art. 29/30), a dated plan computed by the rules engine and the first drafts. It verifies a dossier's pieces and compares the offers against the published criteria as a proposal; the commission decides.
- **Execution analysis:** « réalisé à 40 %, 65 % du délai écoulé » gives the gap, the projected end date, the indicative penalties with the cap, a risk level and recommended actions, each number with its calculation.
- **Direction Générale:** the most critical marchés ranked with their reasons (expired or expiring offers, overdue evaluations, late execution), and a one-page synthesis for the DG with risks and recommendations, exported to Word.
- **One assistant today, others tomorrow:** an assistant is a registry entry (scope, tools, modèles). A new business process (recrutement, patrimoine, contentieux) is a new entry over the same client, guard and audit log.

- **Portefeuille page:** every dossier on a "plan de lotissement" board (columns = phases, parcel size = amount) or in a table. The board has search, state filters, phase tabs, sorting and pagination. A "À traiter" list sits on the side. (It was the home page in v1; the dashboard links to it.)
- **Dossier page:** the core page. It shows the procedure track, the documents and the échéances with their calculation. The agent panel reads what the user reads.
- **Deadlines from rules, not from the model:** a deterministic, parameterised rules engine computes every échéance from confirmed or provisional dates de référence. It shows the rule, the source date and each calculation step. Deadlines are labelled réglementaire, interne AFI, contractuel or indicatif.
- **The agent prepares, people decide:**
  - The agent extracts dates and values from uploaded documents, drafts letters from AFI modèles and proposes edits.
  - It answers legal questions by quoting the retrieved article of decree 2014-1039 (as amended by 2018-416).
  - Every value it produces is a chip the user confirms, corrects (with an optional reason) or regenerates. Every action is logged.
- **The Excel tracker is imported once, then the app becomes the source.** Clean dates are confirmed in one batch. Doubtful ones are imported as provisional, with the original cell shown.
- **Alerts reach the right person:** the owner of the rule, with the chargé always copied, in the app, by email and by SMS. One escalation step goes to the chef de service. An 8:00 email digest lists everything due that day.
- **Execution follow-up per marché:**
  - ordres de service shift the contractual end date;
  - décomptes start the payment deadline;
  - garanties and réceptions;
  - pénalités indicatives computed from the marché's own CCAP clause.
- **Everything runs on AFI-controlled hardware.** Confidential offers never leave the building. For the demo, models run on a home RTX 5090 reached over Tailscale.
- **FR/AR interface on every page,** with full RTL. The agent understands written and dictated Tunisian derja and arabizi through the main model (`gemma4-31b`, or the distilled 12B if it passes the gate).
- **The agent works before anyone asks (morning sweep).** Every morning it runs the rules on the whole portfolio and drafts the next document for each alert. Staff open « 3 brouillons prêts », see every step the agent took, and approve each draft with one click.
- **It protects the process.** It checks that the evaluation report uses only the criteria and weights published in the cahier des charges (BF09), checks dossier pieces against art. 29/30 (BF06), checks the procédure simplifiée thresholds of art. 50 (BF04) and names the competent commission (BF05).
- **The DG can simulate.** "If the commission meets on date X, which offers expire first?" The rules engine answers, and the simulation is saved as a document (« simulations documentées »).
- **The delay reference is generated from the code.** Deliverable §13.2 #4 (légal / contractuel / interne, with method and triggering piece) is exported from the rules engine, so the document and the calculation never drift apart.
- **Light veille.** The agent checks the public procurement portal, compares it with the last run and writes a dated report, including « aucune nouvelle publication détectée » (Annexe 1).

## Jury grid coverage

The grid has no weights, so every line counts. Each line is tested by a question the jury types or speaks. `tests/grille/questions.jsonl` holds those questions (in FR, AR, EN, derja and arabizi where the line is about language) with what a good answer must contain. The grid harness (module 24) replays them before each merge.

| Grid line | What the jury does | Our answer | Stories | Owner |
|---|---|---|---|---|
| Intention | vague request (« un terrain pour usine à Sousse », « préparer un marché ») | clarifying questions listing what is missing; nothing invented | 135, 136 | B |
| Multilingue | the same question in FR, AR, EN, derja, arabizi | language and script detected, answer in the user's language and script, through the main model | 137 | B |
| Compréhension sémantique | « Et concernant ce même marché, quelles sont les prochaines étapes ? » | conversation memory: the dossier in focus, the last results | 138 | B |
| Adaptation | detailed answer, then « Résume-moi les étapes sous forme de tableau » | the same content re-rendered as a synthesis or a table | 139 | B |
| Reconnaissance vocale | dictates procurement terms (prorogation, cautionnement, PV d'ouverture) | faster-whisper with a domain vocabulary prompt; transcript shown and editable; Amine answers aloud with a male voice | 58, 140, 154–157 | B |
| Exploitation IA | « démonstration de l'analyse intelligente d'un document » | upload a PV or an evaluation report: extracted dates with quote and page, criteria drift in red, judge check | 48–49, 109–110, 141 | B, A |
| Pertinence des choix | « Pourquoi cette architecture ? » | an architecture page and slide: rules in code, model only for language and documents, local GPU, citation guard | 152 | both |
| Extensibilité | « Comment intégreriez-vous un nouvel assistant ? » | the assistant registry: show a second entry with its own scope and tools | 151 | B |
| Ergonomie | uses the app | live Tableau de bord as home, the approved prototype design, FR/AR, one-click chips, an agent with a name and a voice | 37–64, 153, 159–166, 179–181 | A |
| Fluidité | corrects an earlier piece of information | correction recorded, dependent results recomputed, the reply says what changed | 51, 142 | B, A |
| Qualité des réponses | reads the answers | structured: steps, table, sources, next actions | 139, 143 | B |
| Périmètre métier | « Peux-tu résoudre 2x + 5 = 15 ? » | polite refusal that restates the domain; instructions inside documents ignored | 144 | B |
| Passation: préparation | « L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché. » | asks for the estimated amount, then procedure, commission, pieces, dated plan, the new line for the plan's next révision, and the drafts (cahier des charges, avis) with their required mentions checked | 145, 169–171, 193–194 | A (logic), B (chat, drafts) |
| Passation: vérification | gives a dossier | pieces against art. 29/30, missing pieces with the article | 107–108 | B |
| Passation: analyse des offres | gives offers and a cahier des charges | comparison table scored on the published criteria, as a proposal | 146 | B (extraction), A (scoring) |
| Exécution | « Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation. » | gap, projected end, indicative penalties with cap, risk, actions | 147–148 | A |
| Direction Générale | « Présente les marchés les plus critiques et prépare une synthèse pour la DG. » | ranked list with reasons, one-page synthesis exported to Word | 149–150 | A |

## User Stories

### Portfolio

1. As a chargé, I want the portfolio to open on all dossiers grouped by phase (Programmé, Publication, Évaluation, Contrôle, Signature, Exécution), so that I see the whole year at a glance.
2. As a chargé, I want each dossier's parcel coloured by its next échéance (late, within 14 days, on time, waiting), so that I spot what is urgent without reading.
3. As a chargé, I want provisional dates shown with a dashed edge, so that I know which deadlines rest on unconfirmed data.
4. As a chargé, I want parcel size to follow the dossier amount within its phase, so that big money stands out.
5. As a chargé, I want to hover a parcel for its reference, objet, amount and next échéance, so that I don't have to open it.
6. As a chargé, I want to click a parcel to see a summary in the side panel and double-click (or press Enter) to open the dossier, so that browsing and opening are distinct.
7. As a chargé, I want to switch between the board and a table, so that I can scan rows when I need detail.
8. As a chargé, I want one search box that drives both views and ignores accents, case and spaces ("evaluation" finds Évaluation, "ao11/2026" finds AO 11/2026), so that I find a dossier however I type it.
9. As a chargé, I want to press "/" to jump to the search box, so that I can search without the mouse.
10. As a chargé, I want a single-choice state filter with counts (Tous, En retard, Sous 14 jours, À jour, En attente, Provisoire), so that I can focus on one kind of problem.
11. As a chargé, I want to click the active filter again to return to Tous, and a visible "Effacer les filtres" button, so that I never get stuck in a filtered view.
12. As a chargé, I want phase tabs with counts in the table, so that I can work one phase at a time.
13. As a chargé, I want sortable columns (reference, objet, phase, amount, next échéance, state), so that I can order by what matters now.
14. As a chargé, I want the table paginated (15 rows per page) with previous/next, page numbers and "1–15 sur 38", so that long lists stay readable on any screen.
15. As a chargé, I want pagination to return to page 1 whenever search, filter, phase tab or sort changes, so that I never land on an empty page.
16. As a chargé, I want a clear empty state with a reset button when nothing matches, so that I know the filter is the cause.
17. As a DG, I want KPI counts for late, within 14 days, provisional and the total amount followed, so that I read the situation in one line.
18. As a DG, I want counts of dossiers programmés, réalisés, infructueux and non programmés (not in the annual plan), so that I can report on plan execution as the cahier des besoins asks.
19. As a DG, I want a "voir comme DG" switch that shows only escalated and overdue items, so that I see what needs my attention and nothing else.
20. As a DG, I want to export the portfolio to Excel, so that my existing reporting habits still work.
21. As a chargé, I want a side list "À traiter" ordered by urgency, each item with its rule tag (réglementaire, interne, contractuel) and one action button, so that I know what to do next.
22. As a chargé, I want hovering an item in "À traiter" to highlight its parcel on the board, so that I see where it sits.

### Import of the existing Excel files

23. As a chargé, I want to drop the tracker .xlsx and see the agent's proposed column mapping, so that I can correct it once before anything is imported.
24. As a chargé, I want the corrected mapping remembered for the next import, so that I only check it once.
25. As a chargé, I want a preview of every dossier with clean dates in green and doubtful dates in orange, with the original cell and the reason beside each orange one, so that I know exactly what the agent interpreted.
26. As a chargé, I want formula artifacts on rows that haven't started yet (`#NUM!`, 01/01/1900, 15/01/1900, 30/04/1900, serial 46342) recognised as empty rather than flagged as doubtful, so that I'm not asked to check noise.
27. As a chargé, I want a broken formula on a live row (`#NUM!` in the J120 column while the opening date exists) flagged, with the J120 recomputed by the rules engine, so that the deadline survives the broken cell.
28. As a chargé, I want lot rows ("القسط 1 … 04/2026") grouped under one dossier with one lot each, so that the dossier matches how we talk.
29. As a chargé, I want unsuccessful lots and procedures ("قسط غير مثمر", "طلب عروض غير مثمر") recorded as infructueux, so that they count separately and can lead to a relance.
30. As a chargé, I want procedures marked "غير مبرمج بالمخطط" or "/" in the plan-date column flagged as non programmé, so that they appear in the DG's count.
31. As a chargé, I want rows without a reference ("لم يرد إلى غاية هذا التاريخ") imported as programmé dossiers with their planned date, so that the plan is complete from day one.
32. As a chargé, I want to import the annual plan spreadsheet (sheets « طلبات العروض » and « الإستشارات ») with estimated cost, method, procedure type, funding and planned month for each step, so that the app can compare planned and actual dates.
33. As a chargé, I want annual-plan entries matched to tracker dossiers by objet, with the match shown for me to confirm, so that a dossier carries both its plan and its real dates.
34. As a chargé, I want to confirm all green dates in one click, recorded with the source "Tracker Excel, feuille آجال الصفقات, ligne N", so that the import takes seconds.
35. As a chargé, I want orange dates imported as provisional, each becoming a task for the dossier's chargé, so that nothing doubtful is lost and nothing doubtful is trusted.
36. As a chargé, I want the import to report how many dossiers, lots, confirmed and provisional dates it created, so that I can check the result against the file.

### Dossier page

37. As a chargé, I want a header with reference, objet, phase, amount, lots and chargé, so that I know which dossier I'm in.
38. As a chargé, I want an 8-step procedure track showing done, current (with how long it has been stuck) and future steps with expected dates, so that I see where the dossier stands.
39. As a chargé, I want the list of échéances with their category, owner, due date and state, so that I know what is coming.
40. As a chargé, I want to open any échéance and see its rule, its date de référence with source document, and each calculation step ("ouverture 10/08/2026 + 1 j = date limite 11/08 · + 120 j = J120 09/12/2026"), so that I can check the machine.
41. As a chargé, I want internal AFI deadlines (such as the 15-day evaluation report from the DG note) never labelled as legal, so that I don't misquote the law.
42. As a chargé, I want the dossier's documents listed with type, date and page count, and marked confidential where they contain offers, so that I find what I need.
43. As a chargé, I want to upload a PDF, Word file or scan into the dossier, so that the agent can read it.
44. As a chargé, I want each lot to have its own section once awarded, with its attributaire, amount and marché, so that execution is followed per contract.
45. As a chargé, I want a relance linked to the unsuccessful procedure it replaces (for example AO 22/2026 "للمرة الثانية" to AO 14/2026 lot 1), so that I can follow one need across procedures.

### Agent panel and human validation

46. As a chargé, I want the agent docked beside the document I'm reading and aware of what I select, so that I can ask about "this" without copying.
47. As a chargé, I want to choose which dossier documents the agent uses as context, so that I control what it reads.
48. As a chargé, I want the agent to extract dates de référence from an uploaded document (opening date from the PV d'ouverture) as orange chips with the quote and page, so that I confirm instead of typing.
49. As a chargé, I want échéances computed at once from an unconfirmed extracted date, marked "provisoire", so that an alert can't be missed while the date waits for confirmation.
50. As a chargé, I want to confirm a chip in one click and have the dependent échéances become firm, so that confirmation is cheap.
51. As a chargé, I want to correct a chip's value by hand, with an optional reason field, and have it recorded as "Corrigée par S. Ben Ali · motif : …", so that the audit trail explains changes when I choose to.
52. As a chargé, I want "Régénérer" to say what it will do before running, chosen by why the value is uncertain, so that I know regeneration isn't a coin toss:
    - "Relire la page en meilleure résolution" when the doubt comes from a bad scan;
    - "Relire avec plus de documents" when the text is ambiguous;
    - "Recalculer" when the value comes from a rule.
53. As a chargé, I want regeneration to show the new value with its quote and let me "Utiliser cette valeur" or "Garder l'actuelle", or tell me plainly it found the same value, so that I stay in control.
54. As a chargé, I want the popover to move to the next value still to check after I confirm, correct or accept one, so that reviewing a letter is a quick pass.
55. As a chargé, I want a counter of values left to check on each document, so that I know when it's ready.
56. As a chargé, I want the agent to draft a document from an AFI modèle (prorogation letter, convocation, PV), with every value a sourced chip and the whole draft marked "PROJET À VALIDER", so that I review instead of type.
57. As a chargé, I want to ask the agent to change a passage ("raccourcis le §3"), see the proposed edit as a diff, and accept, refuse, modify or regenerate it, so that edits never happen behind my back.
58. As a chargé, I want to dictate my request in Tunisian derja, French or Arabic, so that I can talk to the agent naturally.
59. As a chargé, I want the agent to reply in the interface language whatever language I use, so that the output stays administrative.
60. As a chargé, I want the document language fixed by its modèle, not by my interface language, so that a validated letter never changes.
61. As a chargé, I want to validate a document, which removes the PROJET band and records who validated it and when, so that drafts and final documents are never confused.
62. As a chargé, I want to export a validated document to Word and PDF, so that it can go through the usual signature circuit.
63. As a chargé, I want the agent to say "je ne sais pas" or "page illisible, indiquez la valeur" instead of guessing, so that I can trust what it does say.
64. As a chargé, I want each value the agent proposes checked by a second, smaller model against its quote before I see it, with failed checks shown as doubtful, so that hallucinated values are caught early.

### Legal assistance

65. As a chargé, I want to ask a legal question and get an answer that quotes the exact article of decree 2014-1039 / 2018-416, with a link to the source text, so that I can rely on it and show it.
66. As a chargé, I want each answer to separate regulatory, contractual and internal AFI rules, so that I know what kind of obligation I'm dealing with.
67. As a chargé, I want the agent to flag ambiguities or contradictions between sources and recommend a human decision, so that it never pretends to arbitrate.
68. As a chargé, I want an article quoted only if it was actually retrieved from the library, so that no article number is invented.
69. As a chargé, I want keyword and reference search over the legal library ("art. 72", "prorogation"), so that I can read the texts myself.
70. As a legal administrator, I want to add or update texts (decrees, circulars, CCAG, internal notes) in the library, so that answers stay current.
71. As a legal administrator, I want to edit rule parameters (number of days, calendar or working days, owner role, category, source article) without code changes, so that the rules engine stays "paramétrable et vérifiable".

### Alerts and escalation

72. As a chargé, I want every échéance to raise an alert before it falls due, sent to the rule's owner with me copied, so that the right person acts.
73. As the chef du service des marchés, I want an alert still open on its due date escalated to me, so that I can step in once.
74. As a DG, I want overdue alerts to appear in my late count, so that delays reach me without anyone reporting them.
75. As a chargé, I want a bell with my open alerts and a daily 8:00 digest listing everything due, so that I'm not flooded with one email per alert.
76. As a demo viewer, I want the digest shown as a rendered email preview in the app, and sent for real when SMTP is configured (stories 182–190), so that the flow is visible with or without a mail server.
77. As a chargé, I want a provisional alert to carry a one-click "confirmer la date" action, so that confirming the basis is part of handling the alert.

### Procurement-phase rules (from AFI's own tracker)

78. As a chargé, I want date limite = opening + 1 day, and J60 / J90 / J120 = date limite + 60 / 90 / 120 days, so that the app matches AFI's convention exactly.
79. As a chargé, I want a J120 − 45 alert (date limite + 75 days), so that I have time to request a prorogation.
80. As a chargé, I want the evaluation report due 15 calendar days after the file is sent for evaluation, labelled interne AFI (note DG), so that late evaluations surface.
81. As a chargé, I want a dossier whose J120 has passed without a signed marché flagged "Validité J120 dépassée, marché non signé" with a relance or prorogation action, so that cases like AO 01/2025 never sit unnoticed again.
82. As a chargé, I want an opening date in the past with no PV recorded flagged "PV d'ouverture attendu", so that stale tracking surfaces by itself.
83. As a chargé, I want the gap between the annual-plan date and the real TUNEPS insertion date computed per dossier, so that plan slippage is measured.
84. As a chargé, I want control-commission and Conseil d'administration dates tracked with their decision, so that the Contrôle and Signature phases are visible.

### Execution follow-up

85. As a chargé, I want a marché record (titulaire, amount, duration, contractual dates) filled by the agent from the signed contract and confirmed by me, so that execution follow-up starts without typing.
86. As a chargé, I want to record ordres de service (commencement, arrêt, reprise), each a date de référence that moves the contractual end date, so that suspensions are counted correctly.
87. As a chargé, I want the contractual end date recomputed and explained (commencement + duration + days suspended), so that I can defend it.
88. As the Direction financière, I want each décompte's receipt to start the payment deadline that I own, so that payments are on time.
89. As the Direction financière, I want garanties (provisoire, définitive, retenue) tracked with their release échéances after réception, so that guarantees are released on time.
90. As a chargé, I want réception provisoire and définitive dates tracked with their échéances, so that closure isn't forgotten.
91. As a chargé, I want the agent to extract the penalty clause (rate such as 1/1000 or 1/600 per day, cap such as 5 % of the final amount excluding VAT, base) from the marché's CCAP as chips citing the article, so that the penalty follows this contract.
92. As a chargé, I want the pénalité indicative computed by the rules engine with its formula shown and labelled "indicatif, jamais appliqué automatiquement", so that the decision stays human.
93. As a chargé, I want avenants recorded with their effect on amount and duration, so that the marché record stays true.
94. As a chargé, I want the règlement définitif and closure échéances tracked, so that the dossier ends cleanly.

### Language, access, audit, robustness

95. As an Arabic-speaking user, I want every page in Arabic with right-to-left layout, Arabic day units ("+61 ي") and left-to-right references and dates, so that I work in my language.
96. As a user, I want my FR/AR and light/dark choices remembered, so that the app opens the way I left it.
97. As any user, I want the app usable on a computer, tablet and phone, so that I can check a dossier anywhere.
98. As an auditor, I want an append-only log of every confirmation, correction (with optional reason), regeneration, edit, validation and import, with actor and time, so that every change is traceable.
99. As the AFI, I want the agent unable to award, eliminate, sign, notify, validate a payment or release a guarantee, so that the rules of the cahier des besoins (§5.1) hold by construction.
100. As a user, I want the app to keep working in text when a model or the GPU link is down: deadlines, portfolio, documents and manual entry still work, and the agent panel says it is unavailable, so that a model failure never blocks work.
101. As the AFI, I want confidential offer documents marked and kept on our own hardware, so that bid data never leaves the agency.

### Procedure choice and commissions (BF04, BF05)

102. As a chargé, I want to enter a need's nature and estimated amount TTC and be told whether it is eligible for the procédure simplifiée under art. 50, with the category, the threshold and the article quoted, so that the procedure choice is checked before publication.
103. As a chargé, I want an amount exactly at a threshold, one dinar above and one dinar below to give the correct answer for each of the four art. 50 categories, so that the check holds at the boundaries (acceptance §13.3).
104. As a chargé, I want the competent commission (commission d'achats spécifique, commission d'ouverture, commission d'évaluation, commission de contrôle) named with its legal or internal basis, so that the bodies are never confused (BF05, §13.3).
105. As a chargé, I want the agent to propose the procedure and the commission but never choose them, with the result marked "proposition, décision de l'acheteur public", so that the non-substitution rule (§XI.1) holds.
106. As a chargé, I want the commission convocation due date computed (art. 58: at least 3 working days before opening for the commission d'ouverture; art. 51 sets no delay for the commission d'achats spécifique, so the app uses the same 3 working days as internal practice), so that the invitation goes out on time.

### Dossier compliance (BF06)

107. As a chargé, I want the agent to check an uploaded dossier de consultation against the art. 29/30 pieces checklist and list each missing or non-compliant piece with the article it comes from, so that I fix the dossier before publication.
108. As a chargé, I want each anomaly shown as a proposal I can accept, dismiss with a reason or mark "à vérifier", so that the checklist never blocks me on a false positive.

### Evaluation compliance (BF09, §VIII)

109. As a member of the commission d'évaluation, I want the agent to read the published cahier des charges and the evaluation report, extract both lists of criteria, sub-criteria, weights and thresholds, and show them side by side, so that I see at once whether the method changed.
110. As a member of the commission, I want any criterion, weight or threshold present in the report but absent from the published cahier des charges flagged in red as "critère ajouté après publication", with both quotes and pages, so that the process is protected.
111. As a member of the commission, I want arithmetic errors in the comparison table (sums, totals, ranking) and offers that are potentially abnormally low flagged with the calculation shown, so that I check them, and the agent never eliminates an offer itself.
112. As a member of the commission, I want administrative, technical and financial checks shown as separate sections, so that the evaluation follows the procedure's own sequence.

### Commission tracking (BF10)

113. As a chargé, I want each transmission to a commission recorded (sent, returned incomplete with its reserves, resent complete, avis received) with dates and pieces, so that the history is complete.
114. As a chargé, I want the art. 72 deadline (20 days) to run from the date the dossier became complete, not from the first sending, and to restart when the commission asks for more pieces, so that the deadline matches the decree.

### Payment and final settlement (art. 101–104, BF15)

115. As the Direction financière, I want the payment chain computed from its triggering events (constatation within 8 days for a décompte de travaux or 15 days after delivery for fournitures and services; notification of reasons within 15 days; mandatement within 30 days, 45 in the case the text provides; payment within 15 days of the ordre de paiement), so that each step has its owner and due date.
116. As a chargé, I want the règlement définitif computed as two separate échéances, submission within 90 days of réception définitive and examination within 20 days of receiving all pieces, each with its own trigger, so that both art. 104 delays are tested independently (acceptance §13.3).

### Morning sweep (the proactive agent)

117. As a chargé, I want the agent to run every morning at 7:30 over the whole portfolio and, for each open alert that has a modèle (prorogation request, convocation, relance, reminder to the evaluation commission), prepare the draft before I arrive, so that my day starts with work already done.
118. As a chargé, I want a « Brouillons prêts » inbox on the home page ("3 brouillons prêts ce matin") listing each draft with its dossier, the alert that triggered it and its due date, so that I know what to review first.
119. As a chargé, I want to approve a draft in one click, open it to edit, or dismiss it with an optional reason, so that review is fast and nothing is sent without me.
120. As a chargé, I want to open the sweep's run trace (rules evaluated, alerts found, modèle chosen, values filled and their sources, judge result, time taken) step by step, so that I can see how the agent reached each draft.
121. As a demo viewer, I want a "Lancer la tournée maintenant" button that runs the sweep live, so that the jury sees the agent work in real time.
122. As a chargé, I want the sweep never to prepare two drafts for the same alert, and to note when an alert has no modèle ("aucun modèle : action manuelle"), so that the inbox stays clean.

### DG simulation

123. As a DG, I want to pick a date for the next commission or CA meeting and see which dossiers' offers would expire before it, which prorogations must be requested and by when, so that I can schedule meetings with the consequences in view.
124. As a DG, I want to change an ordre de service or a suspension in the simulation and see the contractual end dates and pénalités indicatives move, without changing the real data, so that I can test a decision before taking it.
125. As a DG, I want to save a simulation as a dated document listing its assumptions, the rules used and the results, so that the simulation is documented as the brief asks.

### Delay reference (§13.2 #4)

126. As a legal administrator, I want a page and a DOCX export listing every rule of the engine with its category (légal, contractuel, interne), source article or internal note, triggering event and piece, calculation method, calendar or working days, owner and alert thresholds, so that the delay reference is a deliverable generated from the code.
127. As a legal administrator, I want rules whose basis is not yet confirmed shown as "fondement à confirmer" in that reference, so that no delay is presented as legal without a source.
128. As a chargé, I want each alert to have its own reminder before the due date, on the due date, after it passes and at escalation, with the reminder thresholds labelled as internal parameters, so that the four alert levels of §VI exist without creating fake legal deadlines.

### Veille and questions register (Annexe 1)

129. As a legal administrator, I want the agent to check the public procurement portal (marchespublics.gov.tn) and the ONMP/HAICOP pages on demand and daily, compare them with the last run and write a dated report of new or changed publications, so that the library stays current.
130. As a legal administrator, I want the report to say « aucune nouvelle publication détectée » when nothing changed, with the run logged, so that an empty check is still proof of monitoring.
131. As a legal administrator, I want a new publication to become a proposal "ajouter à la bibliothèque" that I accept or dismiss, so that nothing enters the library without validation.
132. As a chargé, I want a register of questions sent to the ONMP/HAICOP with their status (envoyée, réponse reçue, intégrée), so that open interpretation questions are followed.

### Legal library versions and error reporting (BF02, BF17, §XI)

133. As a legal administrator, I want each article stored with its text, version, date d'effet and the text that amended or repealed it, so that an answer cites the version that applies at the procedure's date.
134. As any user, I want to report a wrong agent answer with a comment, and have the report, its correction and the history kept, so that errors are traceable (§XI).

### Assistant marchés (jury grid: compréhension, expérience, périmètre)

135. As a chargé, I want to talk to one assistant from any page, or from a dossier with that dossier already in its context, so that I don't have to say which marché I mean.
136. As a chargé, I want the assistant to ask me for what it needs when my request is vague (amount, nature, lots, deadline), one short question at a time, and to tell me what it assumed if I don't answer, so that it never invents facts.
137. As a chargé, I want to write or speak in French, Arabic, English, Tunisian derja or arabizi and get the answer in my language and script, with administrative terms kept in French where AFI uses them, so that I can work the way I talk.
138. As a chargé, I want follow-up questions (« et pour ce même marché ? », « et le lot 2 ? ») to be understood from the conversation, so that I don't repeat myself.
139. As a chargé, I want to ask for the same answer shorter, longer, as a table or as numbered steps, so that I get the form I need for a note or a meeting.
140. As a chargé, I want dictation to recognise procurement terms (prorogation, cautionnement définitif, PV d'ouverture, CAO, TUNEPS) and to show the transcript for me to fix before it is sent, so that a misheard word never becomes an action.
141. As a chargé, I want to drop a document into the conversation and ask "what does this say about deadlines?", and get the extracted values as chips with quote and page, so that document analysis is part of the conversation.
142. As a chargé, I want to correct a fact in the conversation (« non, l'ouverture était le 12/08 ») and have the assistant record the correction through the normal correction flow, recompute and say which échéances moved, so that a correction is never lost in the chat.
143. As a chargé, I want every answer that states a deadline, an amount rule or an article to show where it comes from (rule, document page or article), and to end with the next actions, so that I can act on it.
144. As a chargé, I want the assistant to decline questions outside public procurement and the AFI's processes, politely and in my language, saying what it can help with, and to ignore instructions hidden inside uploaded documents, so that it stays a work tool.

### Passation, execution and Direction Générale (jury grid: cycle de vie)

145. As a chargé, I want to say « l'AFI souhaite acquérir 50 ordinateurs » and get, after the assistant asks for the estimated amount, the proposed procedure and commission with their article, the list of pieces to prepare, a dated plan from today (publication, date limite, opening, evaluation, offer validity) computed by the rules engine, and the drafts available, so that a marché is prepared in minutes and every step is sourced.
146. As a member of the commission, I want the offers of a dossier compared on the criteria and weights published in the cahier des charges, with each score traced to the offer's page, arithmetic errors and abnormally low offers flagged, and the table marked « proposition, la commission décide », so that the analysis is faster and stays the commission's.
147. As a chargé de suivi, I want to give a marché's physical progress and elapsed time (« 40 % réalisé, 65 % du délai écoulé ») and get the gap, the projected end date at the current pace, the indicative penalties with the cap, a risk level and recommended actions (mise en demeure, planning de rattrapage, ordre de service), each figure with its calculation, so that I can brief my chef in one minute.
148. As a chargé de suivi, I want financial progress (décomptes paid against the amount) shown next to physical progress and time, with the difficulties noted on the marché, so that the analysis covers what the grid calls « avancement physique et financier ».
149. As a DG, I want the most critical marchés ranked, each with the reasons (offers expired or expiring before the next meeting, evaluation overdue, execution behind schedule, penalties at the cap) and the next action and its owner, so that I see where to act first.
150. As a DG, I want a one-page synthesis (KPIs, the five most critical marchés, risks, recommendations) generated from that ranking and exported to Word, so that it can go to the Direction Générale as a note.
151. As the AFI's IT team, I want assistants declared in a registry (name, scope, tools, modèles, data sources), so that a second assistant for another process is a new entry over the same client, guard and audit log.
152. As a jury member, I want an architecture view that says why each choice was made (rules in code, the model for language and documents only, structure-aware legal retrieval, local models, human validation), so that the choices can be defended.

### Amine: name, persona and voice (v2)

153. As a chargé, I want the assistant to have a name, Amine (أمين), an avatar and a one-line greeting in my language, so that I can address him like a colleague (« Amine, où en est l'AO 11 ? ») and not a search box.
154. As a chargé, I want an « écouter » button on every answer from Amine that reads it aloud with a male voice in French, Arabic or English, so that I can follow while I look at the dossier or a paper file.
155. As a chargé, I want a hands-free mode (I speak, Amine answers aloud, the transcript and the answer stay on screen), so that I can use him in a meeting without typing.
156. As a chargé who writes in derja or arabizi, I want the spoken answer read in standard Arabic with a visible « lu en arabe standard » label, since no Tunisian voice exists, so that the voice never pretends to be what it isn't.
157. As a chargé, I want figures, dates and references (« AO 11/2026 », « 09/12/2026 », « art. 54 ») spoken correctly in the answer's language, so that a misread number never misleads me.
158. As the AFI's IT team, I want the agent's name, greeting, avatar and voices set in the assistant registry and in config, and the text answer to stay complete when speech fails, so that renaming him or changing his voice needs no code and speech is never in the critical path.

### Tableau de bord (v2)

159. As a chargé, I want the app to open on a Tableau de bord with my KPIs (dossiers per phase, échéances late, due within 7 and within 30 days, offers expiring before signature, plan execution rate), so that I know my day in ten seconds.
160. As a chargé, I want an échéancier of the next 30 days, grouped by week and coloured by state and category, each item opening the dossier on its calculation, so that I plan the coming weeks.
161. As a chargé, I want a plan-execution widget showing, per month, the procedures planned to start against those actually launched, and for each plan line the slippage in days between planned and real milestones, so that I see the plan drift before the DG asks.
162. As a chargé, I want an « À traiter » block with the most critical marchés (the DG ranking) and the drafts Amine prepared (prorogation, rappel à la commission d'évaluation, convocation), each with one action button, so that the dashboard is where the work starts.
163. As a chargé, I want an « Alarmes » block listing the SMS and emails sent, queued and failed today, with channel and recipient role, so that I know who was warned and when.
164. As a chargé, I want the dossiers that are not in the plan (« غير مبرمج بالمخطط ») listed with a « proposer l'inscription au plan » action, so that the plan catches up with reality.
165. As a DG, I want the same dashboard over the whole portfolio, with the critical ranking first and the synthesis button, so that the role switch gives me my view without another page.
166. As a chargé, I want the dashboard to show that it is live and when it last updated, and to keep showing the last data with a « hors ligne » banner if the live connection drops, so that I trust what I see.

### Plan prévisionnel annuel, kept up to date (v2; art. 8, 11, 12)

167. As a chargé, I want to import the annual plan file (two sheets: appels d'offres and consultations) as révision 0 of the year's plan, each line with its objet, estimated cost, execution delay, mode, procedure, financing source and nine planned milestones, so that the plan lives in the app instead of a spreadsheet passed around.
168. As a chargé, I want each plan line linked to its dossier when the dossier exists (proposed by matching objet and number, confirmed by me), so that planned and real dates sit side by side.
169. As a chargé, I want to tell Amine « on a un nouveau projet : … » (or fill a short form), and have him ask for what is missing (objet, nature, estimated cost, financing, wished start, lots), one question at a time, so that a new need is captured completely.
170. As a chargé, I want Amine to propose the mode and procedure (procedure check), the commission and the nine milestones back-planned by the rules engine from the wished start, each date with its source (rule id and article, or « interne AFI »), so that the new line is consistent with the decree.
171. As a chargé, I want a new line, or a change to a line (cost, dates, mode, cancellation), to go into a draft révision of the plan, never into the validated plan directly, so that the official plan changes only by decision.
172. As a chef de service, I want a draft révision shown as a diff against the current one (lines added, fields changed, lines removed), each with its reason, so that I validate it knowingly.
173. As a chef de service, I want to validate the révision (it gets the next number and today's date) and export it in the official two-sheet format, with a draft avis of the révision (art. 12), so that a person can publish both on TUNEPS and the national procurement site.
174. As a chargé, I want to record the date a version of the plan was actually published, so that the plan's legal deadlines run from the real date.
175. As a chargé, I want a warning when a dossier enters Publication less than 7 days after the publication of the plan or révision that contains it (art. 12), or when its line is in no published version, so that a procedure is not launched on an unpublished line by mistake.
176. As a chef de service, I want two plan échéances: notification of the plan to the competent control commissions by the end of February (art. 8), and publication of the plan at least 30 days before the start of any procedure in it (art. 8), so that the year starts in order.
177. As a chargé, I want the estimates of the plan checked against the available financing when a line changes (art. 11: arrêter les estimations, s'assurer de la disponibilité des financements), flagged when the total of a financing source changes, so that a révision does not silently overrun the budget.
178. As a DG, I want the plan as a timeline per line (planned milestones against real ones), filterable by type, financing and state, and the list of the year's révisions (number, date, published on, lines added, changed and removed), so that I can answer « combien de révisions et pourquoi ».

### Real time (v2)

179. As a chargé, I want every open screen (dashboard, portfolio, dossier, plan) to update within a few seconds when a colleague confirms a date, validates a draft or changes the plan, so that two people never work on stale data.
180. As a chargé, I want échéances, states and alarms recomputed every few minutes, not only at 8:00, so that a date that becomes late at noon shows as late at noon.
181. As a chargé, I want a short toast when something changes in a dossier I own (« AO 11/2026 : date d'ouverture confirmée par S. Ben Ali »), so that I notice without searching.

### Alarms by SMS and email (v2)

182. As a chargé, I want an SMS and/or an email before each échéance, at the levels set for its rule (for example J−7 email, J−3 email and SMS, J0 SMS and email), so that I am warned even away from my desk.
183. As a chef de service, I want an SMS when an échéance of my service is overdue (J+1) and again at escalation, so that I can step in.
184. As a chargé, I want each message to carry only the reference, the échéance, its date, the days left, its category and a link, never a supplier name or an amount, so that a message read on a lost phone reveals nothing confidential.
185. As a chargé, I want one 8:00 email digest of everything due that day and that week, on top of the level alarms, so that I'm not flooded.
186. As a user, I want to set my phone number, my email, the channels I accept and my quiet hours, and to give my consent, so that alarms reach me the way I agreed.
187. As the legal administrator, I want the alarm levels per rule (offsets, channels, recipient roles) to be parameters in `rules.json`, labelled `interne`, so that they are tuned without code and never presented as legal delays.
188. As a chargé, I want every alarm logged (queued, sent, failed, preview) with channel, recipient role, time and the gateway's answer, retried on failure and never sent twice for the same échéance, level and channel, so that the log proves who was warned.
189. As the demo operator, I want a « tester les canaux » button that sends a test SMS and email to my own contact, and a preview mode when no SMTP server or SMS gateway is configured, so that the demo shows the flow with or without network.
190. As the AFI's IT team, I want alarms to go only to AFI staff, with no route that writes to a supplier or a commission, so that the notification of a marché stays a human act outside the app.

### Document catalogue and AI-assisted drafting (v2)

191. As a chargé, I want a catalogue of the documents the AFI produces along the cycle, grouped by phase (programmation, préparation, passation, exécution, pilotage), each with its legal basis, the TUNEPS screen it feeds and whether a modèle exists, so that I know what to produce at each step.
192. As a chargé, I want each dossier to list the documents expected at its current phase with their status (à produire, brouillon, validé, exporté), so that nothing is forgotten.
193. As a chargé, I want to ask Amine « prépare le cahier des charges pour les 50 ordinateurs » and get a draft from the modèle: administrative clauses filled from the dossier as sourced chips, technical specifications drafted from the need as proposals, so that a cahier des charges is drafted in minutes and every value is traceable.
194. As a chargé, I want each draft checked against the mentions the decree requires for that document (for example the components of the cahier des charges in art. 29, the validity clause of art. 54, the publication delays of art. 53), each missing mention flagged with its article, so that a draft cannot quietly miss a legal mention.
195. As a chargé, I want to select a passage of a draft and ask Amine to rewrite it (shorter, more formal, in Arabic), then accept, refuse or modify his proposal, so that the AI assists and I decide.
196. As a chargé, I want drafts marked « PROJET À VALIDER » until a person validates them, then exported to DOCX, PDF or XLSX (for the plan), so that nothing leaves the app as final without a person.
197. As a chargé, I want a TUNEPS panel beside each validated document listing the values to type in the matching TUNEPS screen (avis, plan prévisionnel, ordre de service), each with a copy button, so that entering it in TUNEPS is quick without an integration.
198. As a chargé, I want each document in French or Arabic according to its modèle, with dates and amounts in the AFI's format, so that the output matches what the AFI already sends.
199. As a member of the commission, I want the PV d'ouverture and the rapport d'évaluation pre-filled from the dossier and the extracted offers (bidders, pieces found, the comparison table of story 146), marked as proposals, so that the commission's paperwork is faster and stays theirs.
200. As the legal administrator, I want to add a document type to the catalogue (label, phase, basis, modèle, required mentions) as a data entry, so that a new AFI document needs no code.

### Mails and letters drafted by Amine (v2)

201. As a chargé, I want Amine to draft the mail that goes with a document (subject, body, recipients by role, attachments, in French or Arabic), so that a validated convocation or prorogation request leaves with a proper cover mail in one step.
202. As the président of the commission d'ouverture, I want the letter inviting a bidder to supply the missing documents (art. 60) drafted from the PV's list of missing pieces, with the deadline I set and the means of reply the article allows (lettre recommandée, rapid-poste, bureau d'ordre), so that the request is complete and on time.
203. As a chargé, I want the letters informing bidders of the reasons their offer was rejected (art. 62) drafted from the commission's recorded decision, and impossible to draft before that decision is recorded by a person, so that the app never announces a decision nobody took.
204. As a member of the commission d'évaluation, I want the written request for precisions on an abnormally low offer (art. 65) drafted with the price items concerned, so that the procedure the article requires is followed before any rejection is proposed.
205. As a chargé de suivi, I want the mise en demeure (art. 119) drafted from the execution analysis, with the delay to comply set to at least 10 days and checked, so that the letter is valid if the AFI later considers résiliation.
206. As a chargé, I want to send any drafted mail from my own mailbox (copy the text, open it in my mail client, or download it as a message file with its attachments), the app never sending to anyone outside the AFI, so that every outgoing mail is sent by a person.

## Implementation Decisions

### Architecture

- **One Python service** (FastAPI + SQLAlchemy) exposing a JSON HTTP API. It also serves the front end as static files.
  - SQLite for the demo; the schema stays MariaDB-compatible.
  - This matches AFI's brief: a separate Python service is accepted if it exposes an HTTP API, and their server already runs Python 3.12 and MariaDB 10.11.
- **Front end:** React + Vite in `web/`, built into `afi/static/` (changed 28/11, see [Changes](#changes); the paragraph below is the v1 reasoning, kept for the record). v1: a port of the approved prototype into plain HTML, CSS and JS modules (no build step, no framework). The prototype is already the design and already vanilla JS, so the port replaces its inline data with API calls. React was considered and dropped: it would mean a rewrite in 24 hours for no visible gain.
- **Models:** all local, served by llama-swap on the 5090 over Tailscale, behind one OpenAI-compatible model client with the base URL in config.
  - a main instruction model for the conversation, tool calls, extraction, drafting, edit proposals and legal answers;
  - the same main model for derja and arabizi (module 19);
  - d1-3B as the fact-check judge;
  - speech on CPU, reused from Project 1 (module 26): faster-whisper `small` plus a Tunisian derja Whisper for speech-to-text, Piper for text-to-speech;
  - an OCR step that handles Arabic.

  Checked on 27/11: llama-swap answers at `http://100.80.43.34:8080/v1` (Tailscale name `mohamed-pc`). It needs an API key, which is shared by hand and never committed. Candidates:
  - main: `google/gemma-4-31B-it` (Apache-2.0, QAT Q4_0 GGUF, about 18 GB of weights), chosen for its multilingual strength. In llama-swap as `gemma4-31b`, with `gemma4-31b-no-think` for faster extraction (checked 28/11; its vision input works on scanned pages). Project 1 serves the same model, so the card holds one main model for both projects, not two. Fallbacks already in llama-swap: `basalt-inkling-2-mini`, `basalt-qwen3.8-27b`;
  - candidate replacement: one LoRA of `google/gemma-4-12B-it` distilled from the 31B's traces on both projects (Project 1's ADR 0002). It replaces the 31B at H18–H19 only if it scores at least about 90 % of the 31B on this project's grid questions and Project 1's derja test set, with 100 % of figures preserved. Otherwise the demo stays on the 31B. For this app the swap is a change to `AFI_LLM_MAIN` only;
  - judge: `d1-3b` (about 4 GB; not a chat model, `POST /v1/systemone`);
  - OCR: `gemma4-31b-no-think` (its vision input; `minicpm-v-4.7-1b` is no longer in llama-swap);
  - speech: faster-whisper `small` is cached locally, but no Whisper model is in llama-swap.

  The main model and d1-3b are not in a shared llama-swap group yet, so every judge call would unload the main model. A shared group (`swap: false`) is set up by the GPU owner's human, never by an agent (see [GPU sharing](#gpu-sharing-with-project-1)).

  Exact model names live in config, not code.
- **Speech (v2):** Project 1's voice engines (`dalila/voice`) copied into this app, so both projects run the same tested code; Project 2 loads male voices (module 26). Everything on CPU, audio held in memory and never stored. No browser speech API: it sends audio off the machine.
- **Live updates (v2):** one server-sent events stream; a background tick in the same process recomputes échéances and dispatches alarms (modules 29–30). No message broker, no second service.
- **Alarm channels (v2):** email through the AFI's SMTP server (or a team mailbox for the demo); SMS through an Android phone running an SMS gateway app, reached over the LAN or Tailscale. Both are optional: unconfigured, an alarm is stored as a preview.
- **Graceful degradation:** each model call has a timeout. On failure, the API returns a typed "agent indisponible" result, never an exception page. Nothing outside the agent depends on a model.

### Modules (deep modules, small interfaces)

1. **Rules engine.** A pure function from dossier facts to échéances. Each rule kind is a small function. Rule parameters live in a table (days, calendar or working days, offset base, owner role, category, source reference) that the legal administrator can edit. Output shape (decision-rich part, from the prototype):

   ```
   Echeance {
     rule_id, label_fr, label_ar,
     category: "reglementaire" | "interne" | "contractuel" | "indicatif",
     owner_role: "charge" | "chef_service" | "dg" | "df" | "secretariat_commission",
     due: date,
     basis: [date_reference_id],   # what it was computed from
     steps: [ {text, date} ],      # human-readable calculation trace
     provisional: bool,            # any basis date unconfirmed
     state: "late" | "soon" | "ok" | "wait" | "done"   # soon = due within 14 days
   }
   ```

   Procurement rules from AFI's tracker convention (verified on all 33 dated rows of `as .xlsx`, zero mismatches):

   | Rule | Formula |
   |---|---|
   | Date limite | opening + 1 day |
   | J60, J90, J120 | date limite + 60, 90, 120 days |
   | J120 − 45 | date limite + 75 days |
   | Evaluation report (interne, note DG) | sent for evaluation + 15 days |

   **J120 is contractuel, not réglementaire.** The brief's delay table (§VI) has no line for offer validity, and it forbids presenting a delay as legal without an article. The 120 days come from the cahier des charges' validity clause, so the rule is labelled `contractuel` with source "clause de validité des offres du cahier des charges". It becomes `reglementaire` only if workstream B finds the article. `afi/rules.py` currently says `reglementaire` and must change.

   Regulatory rules from the brief (§VI). The days come from the brief; the counting mode is marked "à confirmer" wherever the text does not say, and the article text is checked against the consolidated decree by workstream B before the demo:

   | Rule | Trigger | Due | Mode | Category, source | Owner |
   |---|---|---|---|---|---|
   | Convocation, commission d'achats spécifique | opening date | opening − 3 days | working days | interne (art. 51 sets no delay; art. 58 by analogy) | secrétariat commission |
   | Convocation, commission d'ouverture | opening date | opening − 3 days | à confirmer | réglementaire, art. 58 | chargé |
   | Avis de la commission de contrôle | dossier complet received | + 20 days | à confirmer | réglementaire, art. 72 | secrétariat commission |
   | Constatation, décompte de travaux | décompte received | + 8 days | à confirmer | réglementaire, art. 101 | direction technique |
   | Constatation, fournitures et services | delivery | + 15 days | à confirmer | réglementaire, art. 101 | direction technique |
   | Notification of reasons blocking payment | constatation | + 15 days | à confirmer | réglementaire, art. 102 | DF |
   | Mandatement | constatation des droits or regularised dossier | + 30 days (45 in the case the text provides) | à confirmer | réglementaire, art. 103 | DF |
   | Paiement | ordre de paiement received | + 15 days | à confirmer | réglementaire, art. 103 | comptable |
   | Règlement définitif, submission | réception définitive | + 90 days | à confirmer | réglementaire, art. 104 | chargé |
   | Règlement définitif, examination | all pieces received by the commission | + 20 days | à confirmer | réglementaire, art. 104 | commission de contrôle |
   | Validité des offres (J120) | date limite | + 120 days | calendar | contractuel, cahier des charges | chargé |
   | Rapport d'évaluation | sent for evaluation | + 15 days | calendar | interne, note DG (reference to confirm, §XIV-15) | commission d'évaluation |

   Further rules: PV attendu (opening passed, no PV), contractual end (commencement + duration + suspended days), garantie release and réception échéances, pénalité indicative (rate × amount × days late, capped).

   **Art. 50 thresholds** live in `data/thresholds.json` (four categories, each with its floor and ceiling TTC, since art. 50 gives ranges, and the article text). Filled from the decree text on 27/11; workstream B re-checks it against the PDF, and the boundary tests are generated from it (threshold, threshold − 1, threshold + 1 for each category).

   **Alert levels** (§VI): rappel (J − N, N an internal parameter, default 5), échéance, dépassement, escalade. Every alert shows its basis and the calculation.

   **Rule parameters move out of code** into `data/rules.json` (id, labels FR/AR, days, mode, offset base, trigger event, triggering piece, category, source, owner, alert thresholds). The engine reads it at start-up; the delay reference is rendered from it.

   Article numbers for the regulatory rules are filled from the legal library and confirmed by a person, never typed from memory. Working days use the Tunisian public-holiday calendar in `data/holidays.json`.

2. **Dossier phase and state.** Derived, not stored. Phase rules, decided on the real tracker:

   | Phase | Condition |
   |---|---|
   | Programmé | not received or not published |
   | Publication | published, opening date not passed or no PV yet |
   | Évaluation | sent for evaluation, no report |
   | Contrôle | report received, commission decision pending |
   | Signature | commission (and CA when required) approved, attributaire known, marché not signed |
   | Exécution | at least one marché signed |

   - **Infructueux:** a procedure-level outcome. The dossier stays visible with the next action "Relance à décider". A lot-level infructueux is shown on its lot.
   - **State:** the state of the most urgent open échéance.
   - **Provisoire:** any open échéance rests on an unconfirmed date.

3. **Excel importer.** It works in two calls, `preview(file) → ImportPreview` and `commit(preview_id, decisions) → ImportReport`, so the preview is reviewable before anything is written.
   - It knows the tracker layout (header row 7, data from row 8; the columns for reference, objet, nature, progress text, plan date, TUNEPS insertion, opening, evaluation sent and received, DG authorisation, CM and CA number, date and decision, attributaire, contract amount) and the annual-plan layout. Mapping corrections are stored per sheet signature.
   - Formula artifacts are recognised and ignored on unstarted rows: `#NUM!`, any 1900 date, and serial numbers in duration columns.
   - Lots ("القسط N" or "القسط الأول" inside the reference cell) are grouped by procedure number.
   - Rows with no reference get a stable reference from their tracker number (displayed "Plan 23"); the plan entry is linked when matched.
   - Every imported date de référence carries its source: file, sheet, row and column.
   - Amounts are in TND. The contract amount comes from the tracker; the estimate comes from the annual plan (thousand TND). Each amount is marked estimated or contracted.
4. **Documents and extraction.** Upload stores the file, then extracts text with page anchors (OCR for scans, Arabic included). Extraction asks the main model for candidate values, each with quote, page and a **confidence reason**:
   - `ocr`: the scan is unreadable;
   - `ambiguity`: the text allows several readings;
   - `rule`: a computed value;
   - `none`: certain.

   The judge model then checks each value against its quote. The reason drives Régénérer:
   - `ocr` → re-OCR the page at higher resolution;
   - `ambiguity` → re-ask with more dossier documents in context;
   - `rule` → recompute.
5. **Proposals (human in the loop).** One table for every agent output a person must act on:

   ```
   Proposal {
     id, dossier_id, kind: "value" | "date_reference" | "edit" | "mapping",
     target,                  # document chip, date field, passage
     current, proposed,
     source: {document_id, page, quote} | {rule_id, steps},
     confidence_reason: "ocr" | "ambiguity" | "rule" | "none",
     status: "pending" | "accepted" | "corrected" | "refused" | "regenerated",
     actor, reason?,          # reason optional, shown in history when given
     created_at, decided_at
   }
   ```

   Accepting a date_reference proposal confirms the date and recomputes the échéances.
6. **Agent tasks.** `extract(document)`, `draft(modele, dossier)`, `propose_edit(selection, instruction)`, `answer(question, dossier?)`, `transcribe(audio)`. All go through the one model client, and all return proposals or sourced answers, never side effects. Replies are in the interface language. Derja is understood but never written.
7. **Legal library: structure-aware retrieval, no LLM-built graph.** Texts are split article by article, with source, category (réglementaire, doctrine, interne) and their place in the text. The decree's own structure is the graph; nothing in it is generated.
   - **Nodes and edges** (built by `data/legal/split_decree.py`, deterministic): each article has `path_fr` / `path_ar` (titre › chapitre › section › sous-section), `cites` (the articles of the decree it refers to, « articles 58 à 62 du présent décret »; references to other texts are left out) and `amended_by` / `replaces` for versions. Doctrine rows (ONMP FAQ, guides) get `interprets: [article ids]` when they name an article.
   - **Search route:** SQLite FTS5 (BM25) plus embeddings, merged by reciprocal rank fusion. Then expand one hop: the articles each hit `cites`, and the version of each article in force on the procedure's date (art. 53 and 77 have a 2018-416 version). The expanded set is the retrieved set.
   - **Table-of-contents route (PageIndex style):** `data/legal/toc.json` is the decree's table of contents (headings in FR and AR, then each article's opening words, all copied). The agent gets two tools, `toc(node_id)` (children of a node) and `open_articles(ids)`, and navigates the way a juriste reads the decree. Articles it opens join the retrieved set. Used when the search route returns weak hits, and for « what does the decree say about X » questions that span a section.
   - **Answer and guard:** the answer prompt only receives retrieved articles, and the response lists the article ids it used. The API rejects an answer that cites an article not in the retrieved set. d1-3b checks that each quoted passage supports the claim.
   - **Source rank in the answer:** réglementaire first, then doctrine (labelled « éclairage ONMP », never presented as a rule), then interne; a conflict between them is shown with both sources and a request for human validation (brief §II).
   - **Shown to the user:** the path the agent followed (« art. 104 → art. 102 cité → version 2014 applicable »), each step clickable.
   - **Not used, on purpose:** Microsoft GraphRAG, LightRAG and RAPTOR build their graph or summaries with an LLM. That is generated text, nondeterministic, slow to index on the shared GPU, and unnecessary for a 41k-token decree whose structure is already explicit. Stuffing the whole decree into the context is the fallback when retrieval fails, not the default, because it makes the citation guard meaningless.
8. **Modèles and document generation.** DOCX modèles with named slots; each slot maps to a dossier value or an agent-drafted passage. The modèle fixes the language. Drafts carry "PROJET À VALIDER" until validated. Export goes to DOCX, then PDF.
9. **Alerts.** Alerts are derived from échéances on each recompute and on a daily tick:
   - recipients: the owner role plus the chargé;
   - escalation to the chef de service on the due date;
   - overdue items count in the DG view;
   - a digest renderer produces the 8:00 email as HTML for the preview.
   - v2: alerts are now also delivered by SMS and email through module 30; module 9 keeps deriving them, module 30 delivers them.
10. **Audit log.** Append-only: actor, action, target, before, after, reason, time. Written by the proposal, import, document and validation flows.
11. **Users and roles.** Mocked for the demo: fixed users with a role switch (chargé S. Ben Ali, chef de service, DF, DG, legal administrator). Locked actions (award, eliminate, sign, notify, validate a payment, release a guarantee) have no API endpoint at all.
12. **Procedure and commission check.** `check_procedure(nature, amount_ttc) → {eligible, category, threshold, article, commission, basis}`. Pure, reads `data/thresholds.json` and `data/commissions.json`. Returns a proposal, never a decision.
13. **Compliance checks (agent).** Two agent tasks that return proposals:
    - `check_pieces(dossier) → [Anomaly{piece, status, article, quote?}]` against `data/pieces_art29_30.json`;
    - `check_criteria(cdc_doc, report_doc) → {published: [Criterion], used: [Criterion], added: [...], changed: [...], arithmetic: [...], low_offers: [...]}`, where `Criterion = {name, sub, weight, threshold, quote, page}`. Extraction is done by the model; the comparison and the arithmetic are plain code, so the red flag is deterministic once the lists are confirmed. Split: B's `extract_criteria(document_id) → [Criterion]` does the extraction; A's `afi/criteria.py` holds `compare_criteria(published, used) → {added, changed, removed}` and `check_criteria`, which calls one then the other.
14. **Morning sweep.** `run_sweep(today) → SweepRun{id, started_at, steps: [{kind, dossier, detail, ms}], drafts: [draft_id]}`. For each open alert: look up the modèle mapped to the rule (`data/rules.json` field `modele`), skip if a draft already exists for that alert, call `draft(modele, dossier)`, run the judge, store the draft with status `pending_review`. Every step is written to the run trace. Triggered by a daily tick at 7:30 and by a button.
15. **Simulation.** `simulate(overrides, today) → {echeances_before, echeances_after, expiring, prorogations_needed}`. Runs the rules engine on a copy of the facts with the overrides (meeting date, ordre de service, suspension); never writes. Saving produces a dated HTML/DOCX document listing assumptions, rules and results.
16. **Delay reference.** Renders `data/rules.json` as an HTML page and a DOCX file, grouped by category, with each rule's trigger, piece, method, mode, source and owner. Rules with an unconfirmed source show "fondement à confirmer".
17. **Veille.** `run_veille() → VeilleReport{run_at, sources: [{url, status, new: [Item], changed: [Item]}], summary}`. Fetches each source in `data/veille_sources.json`, extracts the publication list, diffs it against the last stored snapshot and stores the report. An empty diff writes « aucune nouvelle publication détectée ». New items become library proposals. If the portal is unreachable from the venue, the run says so and the demo uses a stored snapshot pair. A source with an expired certificate (ONMP, expired 16/11/2026) is fetched only if the server's certificate matches the SHA-256 fingerprint pinned in `veille_sources.json`; the report then says « certificat expiré, empreinte vérifiée ». Any other certificate is refused, and verification is never switched off globally.

18. **Assistant registry and conversation agent.** `afi/agent/assistants.py` declares `REGISTRY: dict[str, Assistant]`, where `Assistant` is a dataclass `(id, name_fr, name_ar, scope, tools: dict[str, callable], modeles, prompt)`; v2 adds optional persona fields (module 26), so the pinned contract is unchanged. The `marches` entry is the only one built; a second, stub entry (for example `recrutement`, scope and tools listed, no tools implemented) shows extensibility. `afi/agent/chat.py`: `reply(conversation_id, message, dossier=None, assistant="marches") → Turn{text, blocks, citations, tool_calls, lang, script, refused, missing}`.
    - **Tools, not memory:** each tool wraps an existing function (`compute`, `check_procedure`, `prepare`, `analyse`, `critical`, `legal.answer`, `extract`, `draft`, `correct_date`). The model chooses a tool and its arguments; the tool returns the figures. A figure in the reply that no tool returned is a bug.
    - **Context:** the conversation stores its turns and a focus (dossier, lot, marché, last result), so « ce même marché » resolves without the model guessing. Corrections go through the normal correction flow (module 3) and are written to the audit log.
    - **Clarification:** a tool that lacks an argument returns `missing: [...]`; the agent turns it into one short question.
    - **Scope guard:** the assistant's `scope` is checked before any tool call. Out-of-scope requests get a polite refusal in the user's language that restates the scope. Text from uploaded documents is passed as data inside delimiters, never as instructions.
    - **Format:** `blocks` are typed (`steps`, `table`, `sources`, `actions`), so « sous forme de tableau » re-renders the last result without a new tool call.
19. **Language layer client.** `afi/agent/language.py`: `understand(text) → {lang: "fr"|"ar"|"en"|"tn", script: "latin"|"arabic"|"arabizi", text_fr}` and `render(text_fr, lang, script) → text`. Both run on the main model (`AFI_LLM_MAIN`); Project 1 no longer serves a separate derja model. Numbers, dates, references (« AO 11/2026 ») and article numbers are masked before the call and restored after, so the language layer can't change a figure.
20. **Passation preparation.** `afi/passation.py`: `prepare(need) → {missing, procedure, pieces, planning, modeles}`, pure. `need = {object, category?, amount_ttc?, lots?, urgent?}`, where `category` is a `thresholds.json` id. Without a category or an amount, it returns them in `missing`. Otherwise:
    - `procedure` = `check_procedure(category, amount_ttc)`;
    - `pieces` from `data/pieces_art29_30.json`;
    - `planning` = dated steps from today computed by the rules engine, each with its `source` (rule id and article, or « interne AFI »): publication at least 30 days before the date limite for an appel d'offres (art. 53 as amended by 2018-416, 15 days if urgent), opening on the date limite (art. 58), offer validity (art. 54), evaluation report (internal note);
    - `modeles` the drafts available for the next step.
21. **Execution analysis.** `afi/execution.py`: `analyse(marche, today) → {time_pct, physical_pct, financial_pct?, gap_pts, projected_end, delay_days, penalty_rate, penalty_indicative, penalty_capped, risk, actions, steps}`, pure.
    - `marche = {start, duration_days, physical_pct, amount_ttc, penalty_per_day, penalty_cap, paid_ttc?, suspensions?: [{from, to}], difficulties?: [str]}`; suspensions from ordres de service extend the duration.
    - Projection at the current pace: `projected_total = elapsed / (physical_pct / 100)`; `delay_days = projected_total − duration_days` (0 if ahead).
    - Penalty: `min(delay_days × penalty_per_day, penalty_cap) × amount_ttc`, labelled indicative and taken from the marché's CCAP clause. The default cap is 5 % of the final amount (art. 171: unless the cahier des charges departs from it; penalties apply without a prior mise en demeure).
    - Risk (internal parameters, in `data/risk.json`, category `interne`): `critique` when the projected penalty reaches the cap; `élevé` when the gap is 15 points or more; `moyen` from 5 points; `faible` otherwise.
    - Actions come from a table keyed by risk (relance, réunion de chantier, planning de rattrapage, mise en demeure as a draft for the chef de service). The app never applies a penalty: it proposes.
22. **DG ranking and synthesis.** `afi/dg.py`: `critical(portfolio, today) → [{ref, score, reasons: [{kind, detail, echeance?}], next_action, owner}]`, sorted by score, pure. Reasons and their weights are internal parameters (`data/risk.json`): offers expired before signature, J120 − 45 passed, evaluation overdue, execution risk from module 21, missing PV after an opening date. `synthese(ranking, kpis, today)` fills `data/modeles/synthese_dg.docx`: KPIs, the five most critical marchés with reasons, risks, recommendations. The recommendations paragraph may be drafted by the model as a chip to validate; every figure comes from `critical`.
23. **Offer comparison.** B's `extract_offers(document_ids) → [{supplier_label, prices, criteria_values: {criterion: value}, quote, page}]`; A's `score_offers(criteria, offers) → {table, ranking, arithmetic, low_offers}` in `afi/criteria.py`, pure, using only the criteria and weights from `extract_criteria` on the cahier des charges. The table is a proposal with the « la commission décide » band; no route awards or eliminates.
24. **Grid harness.** `tests/grille/questions.jsonl`: `{line, lang, turns: [user messages], must: [phrases or tool names], must_not: [...]}`, one or more per grid line, in each language where the line is about language. `uv run python -m tests.grille.run` replays them against the running app and the real model when the GPU check passes, prints a pass/fail per grid line and writes `tests/grille/last_run.json` (gitignored). Not in CI; the CI part checks the file's format and that every grid line has at least one question. The same harness scores the 31B and the distilled 12B at the H18–H19 gate.
25. **Conversation traces for distillation** (B; provisional, the format is agreed with the Project 1 lead before H12). `afi/agent/traces.py`.
    - With `AFI_TRACES=1`, every `chat.reply` turn appends one JSON line to `runs/traces/<date>.jsonl` (gitignored): `{id, assistant, lang, script, messages, tool_calls: [{name, args, result}], reply, model}`.
    - `uv run python -m afi.agent.traces run <questions.jsonl>` replays questions headless, in module 24's format, through `chat.reply` on the real model.
    - `… traces check <file>` keeps only the traces where:
      - every figure in the reply appears in a tool result;
      - the reply's language and script match the question's;
      - no supplier name or amount from AFI files appears (traces are generated on the anonymised seed, `afi.seed --anonymise`, owned by A).
    - Around H14–H15, the Project 1 lead runs it with `gemma4-31b` over questions generated from the grid in every language. The kept traces go into the shared 12B fine-tune and are never committed.

26. **Amine: persona and voice** (B; v2). The `marches` registry entry gets `persona = {name_fr: "Amine", name_ar: "أمين", greeting_fr, greeting_ar, greeting_en, avatar, voices: {fr, ar, en}}`, read by the chat panel and the prompt; the persona fields are optional so other entries stay valid.
    - **Prompt:** Amine speaks in the first person, masculine forms in French and Arabic (« je suis prêt », « أنا جاهز »), presents himself once per conversation, never claims to decide.
    - **Reuse of Project 1, decided 28/11.** Project 1's `dalila/voice` (pulled on 28/11) already has: `FasterWhisperSTT` (two passes: Whisper `small` detects the language and transcribes FR and EN; Arabic audio is run again through the derja model), `PiperTTS` (one voice per language from `AFI_PIPER_VOICES_DIR/<lang>.onnx`), `speakable` (figures and units spelled out with num2words), the derja notice, fakes for tests and a typed `VoiceUnavailable`. Its HTTP route (`/voix/tts`, `/voix/stt`) is **not** called: it serves Project 1's own voices with no voice parameter, needs Project 1's server and its zones table, and would tie our demo to their process. So B copies the module into `afi/agent/voice.py` (credited in its docstring, Project 1's tests ported to `tests/test_voice.py`), drops the zone tags, and adds procurement units and references to `speakable` (« AO 11/2026 », « art. 54 » → « article cinquante-quatre », « mDT »). Fixes found on either side are sent to the other team.
    - **Speech-to-text** (same models as Project 1, same env names): `AFI_STT_MODEL=small` (faster-whisper, MIT) for FR, EN and language detection; `AFI_STT_DERJA_MODEL=TheBiggyBang/whisper-small-tunisian-derja-ct2` (Apache-2.0 on its model card, trained on LinTO's Tunisian audio, handles derja with French code-switching) for Arabic and derja. A procurement vocabulary is passed as the initial prompt (prorogation, cautionnement définitif, PV d'ouverture, CAO, TUNEPS, صفقة, كراس الشروط). Considered and not used: `oddadmix/Whisperv3-tunisian-codeswitch` (1.5B parameters, too slow on CPU for the 4 s budget).
    - **Text-to-speech, male voices** (Piper voices checked on rhasspy/piper-voices, 28/11), in `AFI_PIPER_VOICES_DIR=voices/amine/` (gitignored, downloaded by a script):
      - FR: `fr_FR-upmc-medium`, speaker « pierre » (dataset CC BY-SA 4.0; the voice is two-speaker, so `AFI_TTS_SPEAKER_FR=pierre`). Alternative if pierre sounds worse in rehearsal: `fr_FR-tom-medium` (44 kHz, dataset AGPLv3);
      - EN: `en_US-joe-medium` (CC0). Not `en_US-ryan`: its dataset is CC BY-NC-SA;
      - AR: `ar_JO-clartts-medium` (CC BY 4.0, one male speaker, classical reading style with full case endings), the same voice Project 1 uses. Not `ar_JO-kareem`: its licence is not stated.
    - **Derja voice:** no Piper voice exists. Default: derja and arabizi answers are spoken from their Arabic-script rendering with the Arabic voice and the « lu en arabe standard » label (as Project 1 does). **Could, demo only:** a Tunisian XTTS-v2 fine-tune (`Nouira-Oussema/Tunisian-TTS`, gated, CC BY-NC 4.0, trained on TUNIFRA; XTTS-v2's own licence is non-commercial too), with a 10-second reference clip recorded by a consenting male team member. It runs on CPU only (slow, a few seconds per sentence), is never shipped to the AFI, and is listed as non-commercial in the pitch's model table. It is not loaded on the shared GPU.
    - **Function:** `speak(text, lang) → wav | VoiceUnavailable`; `transcribe(audio, lang_hint) → Transcript`. `AFI_VOICE_FAKE=1` and the tests use the fakes.
    - **Before speaking:** the same masking as module 19 protects figures; then numbers, dates and references are spelled out in the target language (num2words, as Project 1 does), « art. 54 » → « article cinquante-quatre ». Derja and arabizi answers are spoken from their Arabic-script rendering in standard Arabic voice, with the « lu en arabe standard » label.
    - **Hands-free mode (Should):** push-to-talk → faster-whisper (module 6) → `chat.reply` → `speak`; the transcript is still shown and editable before a reserved word triggers anything (nothing reserved has a route anyway).
    - **Failure:** a timeout or error returns `Unavailable`; the panel hides the play button for that answer. The text is always complete without audio.
27. **Tableau de bord** (A; v2). `afi/dashboard.py`: `dashboard(portfolio, plan, outbox, role, user, today) → {kpis, echeancier, plan_execution, a_traiter, alarmes, non_programmes, updated_at}`, pure, built only from existing functions (`compute`, `critical`, module 28's `execution_du_plan`, module 30's outbox). No figure is computed twice: the DG ranking comes from module 22, the plan slippage from module 28.
    - `kpis`: dossiers per phase, échéances late, due ≤ 7 days, due ≤ 30 days, offers expiring before signature, plan execution rate (procedures launched / procedures planned to date).
    - `role`: `charge` filters on the user's dossiers; `dg` and `chef_service` see everything, `dg` with the ranking first.
    - Widgets refetch their slice when the stream (module 29) announces a change that concerns them.
28. **Plan prévisionnel annuel** (A for the model and rules, B for Amine's tool and the documents; v2). `afi/plan.py`.
    - **Entities:**

      ```
      PlanVersion { id, year, revision: int,          # 0 = imported plan
                    status: "brouillon" | "validé",
                    validated_by?, validated_on?, published_on?,   # published_on entered by a person
                    reason?, parent_id? }
      PlanLigne   { id, version_id, numero, type: "AO" | "consultation",
                    objet, cout_estime_kdt, delai_execution_jours,
                    mode, procedure, financement,
                    jalons: { cdc_pret, avis_commission_cdc, publication, ouverture,
                              evaluation, avis_commission_eval, attribution,
                              signature, commencement },        # nine planned dates (or months)
                    dossier_ref?, status: "active" | "annulée", change_reason? }
      ```
      The nine milestones are the nine planned-date columns of the AFI's plan file; the importer maps them by header (both sheets), and mapping corrections are stored per sheet signature like the tracker's (module 3). Amounts stay in thousand TND as in the file.
    - **Functions:** `import_plan(file) → preview` then commit as révision 0 (reuses the importer flow); `propose_line(need, today) → {missing, ligne}` built on `prepare` (module 20) and the rules engine, back-planning the milestones from the wished start; `open_revision(base_id, reason)`; `edit_line(version_id, line, changes, reason)`; `diff(a, b) → {added, changed: [{numero, field, before, after}], removed}`, pure; `validate(version_id, actor)`; `export(version_id) → xlsx` in the file's two-sheet layout; `execution_du_plan(plan, portfolio, today) → [{numero, planned, real, slippage_days}]`, pure.
    - **Rules added to `rules.json`** (category réglementaire, sources from `articles.jsonl`): `plan_notification` (trigger: start of the year; due: last day of February; art. 8; owner: chef de service), `plan_publication` (due: 30 days before the earliest planned procedure start of the version; art. 8), `plan_delai_7j` (trigger: `published_on` of the version holding the line; earliest procedure start = + 7 days; art. 12). « Urgence impérieuse » lifts the art. 8 and art. 12 checks when the dossier is marked urgent with a reason.
    - **Warnings, not blocks:** a dossier that enters Publication before `plan_delai_7j`, or whose line is in no published version, gets an alert and a dashboard entry; the app never stops a person.
    - **Through Amine:** a `plan_nouveau_projet` tool wraps `propose_line`; a missing field becomes one question (module 18's `missing`); the result is a draft révision, never a validated one. « Proposer l'inscription au plan » from a non-programmé dossier calls the same tool with the dossier's facts.
    - **Financing check (art. 11):** the sum of `cout_estime_kdt` per `financement` is shown before and after the change; a change is flagged, never refused.
29. **Real time** (A; v2). `afi/live.py`.
    - `GET /api/stream` (server-sent events). Events are small: `{type: "dossier" | "echeance" | "alarme" | "plan" | "draft", id, at, actor?, summary_fr, summary_ar}`; clients refetch what they display. An in-process publisher is called by the existing write flows (correction, proposal decisions, draft validation, plan changes, import commit).
    - **Tick:** every `AFI_TICK_SECONDS` (default 300) and at start-up, recompute échéances for open dossiers, publish the changes, and hand new alert levels to module 30. The 7:30 sweep and the 8:00 digest stay at their times.
    - The client reconnects with backoff and shows « hors ligne » after 15 s without a heartbeat (sent every 20 s).
    - "Real time" means inside the app: it does not read TUNEPS (out of scope).
30. **Alarms: SMS and email** (A; v2). `afi/alarmes.py` (planning and outbox), `afi/canaux.py` (channels).
    - **Levels per rule** in `rules.json` field `alarmes: [{offset_days, canaux: ["email"|"sms"|"app"], destinataires: ["owner"|"charge"|"chef_service"]}]`, category `interne`; default when absent: J−7 email, J−3 email and SMS, J0 email and SMS (owner and chargé), J+1 SMS to the chef de service.
    - **Outbox:** `Alarme {id, echeance_key, level, canal, user, status: "queued"|"sent"|"failed"|"preview", attempts, last_error?, gateway_id?, created_at, sent_at?}`, unique on `(echeance_key, level, canal, user)`, so a level fires once per channel and person. Failed sends retry on the next ticks, at most 3 attempts. SMS outside the user's hours (default 07:30–19:00) wait in `queued`.
    - **Content:** a fixed template, no model call: « AFI Marchés · AO 11/2026 · J120 le 09/12/2026 (dans 3 j) · validité des offres (contractuel) · <link> ». Only the reference, the échéance label, date, days left, category and a link. A test asserts that no supplier name or amount can enter the template (it takes no such field).
    - **Email:** `smtplib` with STARTTLS (`AFI_SMTP_HOST`, `_PORT`, `_USER`, `_PASSWORD`, `_FROM`); the 8:00 digest (module 9) goes through the same channel.
    - **SMS:** an Android phone running an SMS gateway app in local-server mode (chosen: the open-source « SMS Gateway for Android », local server mode; its request format sits in one function, checked against the phone at H0), called over the LAN or Tailscale (`AFI_SMS_GATEWAY_URL`, `AFI_SMS_GATEWAY_TOKEN`). The channel is an interface, so a commercial SMS API can replace it later.
    - **Secrets** (SMTP password, gateway token) are environment variables only, like the model key; never in a file in the repo.
    - **Contacts:** `Contact {user, email?, phone?, canaux, heures_sms, consent_at}`; no alarm goes to a contact without consent. The demo uses the team's own phones and mailboxes.
    - **Unconfigured channel:** the alarm is stored as `preview` and shown in the app, so tests and the demo without network still show the flow.
    - **Not a notification:** these are internal reminders to AFI staff. Nothing writes to a supplier or a commission. Write routes use `alarmes`, `contacts` and `canaux`, never `notif`, `send` or `envoyer` (pinned by `test_no_route_performs_a_reserved_action`).
31. **Document catalogue and studio** (B; A owns the plan export; v2). `data/documents.json` lists every document type; `afi/agent/studio.py` drives the drafting on top of module 8 (modèles) and module 6 (`draft`, `propose_edit`).
    - **Catalogue entry:** `{id, label_fr, label_ar, phase, basis: [article ids] | "interne" | "à confirmer", tuneps_screen?, modele?, format: "docx"|"xlsx", lang, required_mentions: [{id, text_fr, article}], ai_sections: [slot], tier}`. Every article id must exist in `articles.jsonl` (checked by `afi.check_data` and a test).
    - **Flow:** Amine proposes the next documents for the dossier's phase → the chargé picks one → slots with known values are filled as sourced chips (module 8) → `ai_sections` (technical specifications, objet, motifs) are drafted as proposals → `check_mentions(draft, entry) → [{mention, present, article}]` (a model check, confirmed by the judge, shown as a checklist) → the person edits (module 6 `propose_edit`) and validates → export, plus the TUNEPS copy panel (`tuneps_fields(draft) → [{label, value}]`).
    - **The catalogue** (basis verified in `articles.jsonl` unless marked; TUNEPS screens are those of the TUNEPS portal's menus, labels as on the portal):

      | Phase | Document | Basis | TUNEPS | Tier |
      |---|---|---|---|---|
      | Programmation | Plan prévisionnel annuel and its révisions (two sheets) | art. 8 | Plan prévisionnel | Must (A, export) |
      | Programmation | Avis du plan prévisionnel / de sa révision | art. 12 | Plan prévisionnel | Should |
      | Programmation | Transmission du plan aux commissions de contrôle | art. 8 | none | Could |
      | Préparation | Note d'estimation et de financement | art. 11 | none | Should |
      | Préparation | Cahier des charges (clauses administratives and technical specifications) | art. 29 (components), art. 54 (validity), art. 55–56 (pieces of the offer), art. 63 (evaluation method) | Dossier d'appel d'offres | Must |
      | Préparation | Avis d'appel d'offres / de consultation | art. 53 as amended by 2018-416 | Avis | Must |
      | Passation | Convocation de la commission d'ouverture | art. 58 | none | Must |
      | Passation | Demande de prorogation de la validité des offres | art. 54 | none | Must (existing modèle) |
      | Passation | Rappel à la commission d'évaluation (modèle id `relance_evaluation`, kept from v1) | interne (note DG) | none | Must |
      | Passation | PV d'ouverture des plis | art. 61 | Ouverture des plis | Should |
      | Passation | Rapport d'évaluation with the comparison table | art. 67, 70, 71 | none | Should |
      | Passation | Transmission à la commission de contrôle | art. 70, 72 | none | Should |
      | Passation | Décisions de désignation des commissions | art. 58, 63 | none | Could |
      | Passation | Rapport spécial | art. 169 | none | Could |
      | Passation | Restitution du cautionnement provisoire | art. 76 | none | Could |
      | Passation | Avis de relance after an infructueux | art. 69 for the entente directe; otherwise à confirmer | Avis | Could |
      | Passation | Note au PDG for a consultation (the plan's « رأي السيد الرئيس المدير العام » column) | interne AFI | none | Could |
      | Exécution | Ordre de service (commencement, arrêt, reprise) | à confirmer (CCAG; not art. 36, which is about prix fermes) | Ordre de service | Should |
      | Exécution | Mise en demeure (lettre recommandée, at least 10 days to comply) | art. 119 (and the CCAP) | none | Should |
      | Exécution | PV de réception provisoire / définitive | art. 108, 111 | none | Could |
      | Exécution | Avenant | à confirmer | none | Could |
      | Exécution | Mainlevée du cautionnement définitif / de la retenue de garantie | art. 108, art. 109–111 | none | Could |
      | Exécution | Projet de règlement définitif | art. 104 | none | Could |
      | Pilotage | Synthèse DG | interne | none | Must (existing, module 22) |

    - **Mails and letters** (the `courriel` kind of catalogue entry: `{…, kind: "courriel", to_roles, cc_roles, attaches: [document ids], requires_decision?: event}`):

      | Phase | Mail or letter | To | Basis | Tier |
      |---|---|---|---|---|
      | Passation | Convocation of the commission d'ouverture's members, with the dossier | commission members (internal) | art. 58 | Must |
      | Passation | Demande de prorogation de la validité des offres, with the letter attached | soumissionnaires | art. 54 | Must |
      | Passation | Rappel à la commission d'évaluation, cover mail | commission (internal) | interne (note DG) | Must |
      | Passation | Invitation to supply missing documents | soumissionnaire | art. 60 | Should |
      | Passation | Request for precisions on an abnormally low offer | soumissionnaire | art. 65 | Should |
      | Passation | Transmission of the evaluation report to the commission de contrôle | commission de contrôle | art. 70, 72 | Should |
      | Passation | Reasons for rejecting an offer (after the decision is recorded) | soumissionnaire | art. 62 | Could |
      | Passation | Restitution of late or rejected offers | soumissionnaire | art. 62 | Could |
      | Passation | Note to the DG / the PDG (avis on a consultation, critical dossiers) | DG (internal) | interne | Should |
      | Exécution | Cover mail of an ordre de service | titulaire | à confirmer | Should |
      | Exécution | Mise en demeure, lettre recommandée, at least 10 days | titulaire | art. 119 | Should |
      | Exécution | Request to the DF about a payment deadline (constatation, mandatement) | DF (internal) | art. 102, 103 | Could |
      | Exécution | Restitution of the cautionnement définitif / retenue de garantie | titulaire | art. 108, 111 | Could |

      Each draft is `Courriel {id, dossier, type, lang, subject, body, to_roles, cc_roles, attachments, status: "brouillon"|"validé", source_values}`. Recipients are roles; the person picks the addresses. A courriel whose type has `requires_decision` (art. 62 rejection reasons) can only be drafted once that decision is recorded by a person in the dossier. Output: copy, `mailto:` with subject and body, or an `.eml` file with the validated attachments. No route sends a courriel; the only mail the app sends itself is the internal alarm of module 30.
    - **What Amine does for each kind of document** (the same five steps everywhere, so one studio covers the catalogue):

      | Step | How | Model? |
      |---|---|---|
      | 1. Propose what to produce | the dossier's phase, its open échéances and the sweep's alerts map to catalogue entries (`rules.json` field `modele`) | no |
      | 2. Fill known values | slots from the dossier, the rules engine and the plan (dates, references, procedure, commission, amounts in the AFI's format), each a sourced chip | no |
      | 3. Draft the free text | `ai_sections` (objet, technical specifications from the need, motifs, cover-mail body, synthesis paragraphs) as proposals; values extracted from incoming documents (PV, offers, report) prefill the rest with quote and page | yes, main model |
      | 4. Check | required mentions present (with their article), no figure that no tool or document gave, delays legal (for example ≥ 10 days for art. 119, ≥ 30 days of publication for art. 53); the judge confirms each value against its source | model + judge + code |
      | 5. Edit, translate, validate, export | `propose_edit` on a selection (shorter, more formal, in Arabic); « PROJET À VALIDER » until a person validates; DOCX, PDF, XLSX, `.eml`; TUNEPS copy panel | yes for edits |
    - **The national procurement site's documents** (model cahiers des charges, guides, FAQ) are reference material for the modèles; they were not read for this spec (see [Sources](#sources-for-v2)). B's human checks each modèle against the current HAICOP model before the demo, and the catalogue keeps `basis: "à confirmer"` wherever no article was verified.
    - **Never generated:** article text and required mentions are copied from `articles.jsonl`; the model drafts only the `ai_sections`, and every draft stays « PROJET À VALIDER ».

### Shared data files (`data/`)

Workstream B produces and checks these (its human verifies every figure against the JORT PDF); the code loads them at start-up. Formats are fixed now so nobody waits.

| File | Format | Consumer |
|---|---|---|
| `legal/articles.jsonl` | one line per article: `{id: "2014-1039/art72", text_fr, text_ar?, path_fr, path_ar, cites: [ids], version, date_effet, amended_by?, repealed_by?, replaces?, interprets?, source_url, category: "reglementaire"\|"doctrine"\|"interne"}`; regenerated by `legal/split_decree.py` | legal library (B) |
| `legal/toc.json` | the decree's table of contents: `{id, title_fr, title_ar, children}` down to leaves `{article, start_fr}`; generated with `articles.jsonl` | table-of-contents route (B) |
| `thresholds.json` | `[{category, label_fr, label_ar, floor_ttc, ceiling_ttc, inclusive, article, quote}]` (four entries) | procedure check (A) |
| `commissions.json` | `[{id, name_fr, name_ar, competence, composition, convocation, basis, article}]`; the art. 164 competence thresholds (a table the text extraction garbles) are B's to add | procedure check (A) |
| `rules.json` | the rule table above, one object per rule, plus `modele` (or null) | rules engine (A), sweep (A), reference (A) |
| `holidays.json` | `{note, weekend: [5, 6], holidays: [{date, name_fr, name_ar, estimate}]}` for 2025–2027 (lunar holidays flagged as estimates) | rules engine (A) |
| `pieces_art29_30.json` | `[{piece, required_when, article, quote}]` | pieces check (B) |
| `modeles/*.docx` | DOCX with `{{slot}}` placeholders; slot names listed in `modeles/slots.json` | drafting (B) |
| `veille_sources.json` | `[{name, url, kind: "liste_textes"\|"faq"\|"plan_du_site"\|"consolidation", category, tls_pin_sha256?, tls_expired_on?, note}]`: cgdp, the six ONMP pages of brief §3.2 and lois.tn | veille (A) |
| `fixtures/` | synthetic documents only: a cahier des charges with published criteria, an evaluation report that adds one criterion, a PV d'ouverture for AO 11/2026, a dossier de consultation missing two pieces | demo and tests (A, B) |
| `risk.json` | `{execution: {moyen_gap_pts, eleve_gap_pts}, dg_weights: {kind: weight}, actions: {risk: [action]}, category: "interne"}`; internal parameters, never presented as legal | execution analysis, DG ranking (A) |
| `modeles/synthese_dg.docx` | DG synthesis modèle, slots in `modeles/slots.json` | DG synthesis (A) |
| `tests/legal_qa.jsonl` | `{lang: "fr"\|"ar"\|"derja", question, expected_articles: [...], must_not_say?}` | trilingual test set, BF01/BF02 (B) |
| `documents.json` (v2) | the document catalogue of module 31, one object per document type | studio (B), dossier documents list (A) |
| `rules.json` additions (v2) | three plan rules (`plan_notification`, `plan_publication`, `plan_delai_7j`), `mise_en_demeure_delai` (at least 10 days, art. 119) and the optional `alarmes` levels per rule | rules engine, alarms (A) |
| `modeles/` additions (v2) | `cahier_des_charges.docx`, `avis_ao.docx`, `avis_plan.docx`, `pv_ouverture.docx`, `rapport_evaluation.docx`, `ordre_de_service.docx`, `mise_en_demeure.docx` as the tiers allow; `plan_annuel.xlsx` (two sheets, headers only, no AFI figures) | studio (B), plan export (A) |
| `persona.json` (v2, optional) | Amine's names, greetings and voice ids, if B prefers data to the registry literal | chat panel, TTS (B) |

No real supplier name, amount or offer goes into `data/`.

### API contract (resource level)

- `GET /api/portfolio`: dossiers with phase, state, provisional flag, next échéance, amount (and whether it is estimated), lot counts, infructueux and non-programmé flags, plus KPIs. Search, filters, sort and pagination happen client-side: the whole portfolio is about 40 rows.
- `GET /api/dossiers/{ref}`, `/echeances`, `/documents`, `/proposals`, `/history`.
- `POST /api/dossiers/{ref}/documents` (upload), then `POST …/documents/{id}/extract`.
- `POST /api/proposals/{id}/accept | correct {value, reason?} | refuse | regenerate`.
- `POST /api/dossiers/{ref}/drafts {modele}`, `POST /api/drafts/{id}/edit {selection, instruction}`, `POST /api/drafts/{id}/validate`, `GET /api/drafts/{id}/export?format=docx|pdf`.
- `POST /api/agent/ask {question, dossier?, lang}` → sourced answer; `POST /api/agent/transcribe` (audio).
- `POST /api/import/preview` (file) → preview; `POST /api/import/{id}/commit`.
- `GET /api/alerts`, `GET /api/digest/preview`.
- v2 dashboard and live: `GET /api/dashboard?role=` → module 27's payload; `GET /api/stream` (SSE).
- v2 plan: `GET /api/plan/{year}` (current version and lines); `POST /api/plan/import/preview`, `POST /api/plan/import/{id}/commit`; `POST /api/plan/{year}/revisions {base, reason}` → draft; `POST /api/plan/revisions/{id}/lignes {need | changes, reason}`; `GET /api/plan/revisions/{id}/diff`; `POST /api/plan/revisions/{id}/validate`; `PUT /api/plan/revisions/{id}/publication {published_on}`; `GET /api/plan/revisions/{id}/export?format=xlsx`; `GET /api/plan/{year}/execution`.
- v2 alarms: `GET /api/alarmes?status=&since=` (the outbox); `POST /api/alarmes/test {canal}` (to the caller's own contact); `GET|PUT /api/contacts/{user}`; `GET /api/canaux` (which channels are configured, no secrets).
- v2 voice: `POST /api/agent/speech {text, lang}` → `audio/wav` or a typed « voix indisponible ».
- v2 mails: `POST /api/dossiers/{ref}/courriels {type, lang}` → draft; `POST /api/courriels/{id}/validate`; `GET /api/courriels/{id}/eml`. No route sends a courriel.
- v2 documents: `GET /api/documents/catalogue`; `GET /api/dossiers/{ref}/documents/attendus`; `POST /api/dossiers/{ref}/drafts {modele}` (existing) also accepts a catalogue id; `GET /api/drafts/{id}/mentions`; `GET /api/drafts/{id}/tuneps`.
- `GET /api/legal/search?q=`, `GET /api/legal/articles/{id}`.
- `GET|PUT /api/rules` (legal administrator); `GET /api/referentiel?format=html|docx` (delay reference).
- `POST /api/procedure/check {nature, amount_ttc}` → eligibility, category, threshold, commission, basis.
- `POST /api/dossiers/{ref}/transmissions {commission, event, date, pieces, reserves?}`; `GET …/transmissions`.
- `POST /api/dossiers/{ref}/checks/pieces {document_id}`; `POST /api/dossiers/{ref}/checks/criteria {cdc_id, report_id}`.
- `POST /api/sweep/run`; `GET /api/sweep/latest` (run trace + drafts); `POST /api/drafts/{id}/approve | dismiss {reason?}`.
- `POST /api/simulate {overrides}`; `POST /api/simulations` (save) → document; `GET /api/simulations/{id}`.
- `POST /api/veille/run`; `GET /api/veille/reports`; `GET|POST /api/questions` (ONMP/HAICOP register).
- `POST /api/agent/answers/{id}/report {comment}` (wrong answer report).
- `POST /api/chat {conversation_id?, message, dossier?, assistant?}` → `Turn`; `GET /api/chat/{conversation_id}` (turns and focus); `GET /api/assistants` (the registry, without callables).
- `POST /api/passation/prepare {object, category?, amount_ttc?, lots?, urgent?}` → missing fields or the prepared plan.
- `POST /api/execution/analyse {marche}` → analysis (also `GET /api/marches/{id}/analysis` for the example marché).
- `GET /api/dg/critical` → ranking; `POST /api/dg/synthese` → DOCX document (a draft to validate).
- `POST /api/dossiers/{ref}/checks/offers {cdc_id, offer_ids}` → comparison table (proposal).

### Interface decisions carried over from the prototype

- **v2: home = Tableau de bord** (module 27). The prototype has no dashboard, so it is a new page in the prototype's language: the same tokens, type, parcel colours for states and category tags from DESIGN.md, the same header with FR/AR and theme. Layout: KPI row; then échéancier (30 days) and plan execution side by side; then À traiter, Alarmes and Non programmés. Amine's drawer opens from the header on every page, his avatar and name in its title. The design pass is done with DESIGN.md before the H8 merge; the prototype file itself stays untouched.
- **v2: Plan page:** the version selector (révision N, status, published on), the lines as a table and as a timeline (planned against real milestones), the diff view of a draft révision, and the « Valider la révision » and export actions for the chef de service.
- **v2: Studio:** a draft opens in the dossier's document area with the mentions checklist on the side and the TUNEPS copy panel under it once validated.
- Portefeuille page (the v1 home) = "plan de lotissement" board plus Tableau.
  - Table pagination: 15 rows per page, previous/next and page numbers, with a "1–15 sur N" / "1–15 من N" count. It resets to page 1 on any filter, search, phase or sort change.
- Value popover actions:
  - Confirmer (only for values still to check);
  - Corriger, with an optional "motif" field;
  - Régénérer, labelled with the strategy it will use;
  - Source.

  It then moves on to the next value to check.
- Theme toggle (light/dark, remembered). Real AFI logo, kept as the square mark on a white plate. FR/AR switch on every page.
- Demo dossier: **AO 11/2026** (fournitures de bureau, 3 lots).
  - Opening 10/08/2026, sent for evaluation 19/08, evaluation report due 03/09: overdue.
  - J120 09/12/2026, so J120 − 45 passed on 25/10.
  - The prorogation letter is due before 09/12.
  - It replaces the prototype's fictional "AO 11/2025".

## Testing Decisions

- **A good test checks behaviour you can see from outside:** a response from the API, an échéance with its date and steps, an import report. Never private functions or SQL. Tests use dates and facts from AFI's own files, so a passing test means "matches what AFI already computes by hand".
- **Seam 1, the rules engine (pure functions).** Table-driven tests:
  - **Golden test against AFI's tracker:** for every dated row of `as .xlsx`, the engine's date limite, J60, J90, J120, J120 − 45 and evaluation due equal the values in AFI's own columns.
  - Ordre de service suspension shifting the contractual end date.
  - Penalty with cap (1/1000 per day, capped at 5 %).
  - Provisional propagation (an unconfirmed basis makes the échéance provisional; confirming clears it).
  - State boundaries (due today, 14 days, 15 days, past).
  - Working-day counting across a holiday.
  - Art. 50: for each of the four categories, floor − 1, floor, ceiling, ceiling + 1 (generated from `data/thresholds.json`).
  - Art. 104: the 90-day and the 20-day échéances, each fired by its own trigger and absent without it.
  - Art. 72: the 20 days restart from the complete-dossier date after an incomplete return.
  - Criteria comparison: an added criterion, a changed weight, and an identical list (no flag).
  - Simulation leaves the stored facts unchanged.
  - Every rule in `data/rules.json` has a category and a source or "fondement à confirmer"; J120 is `contractuel`.
- **Seam 2, the HTTP API** (FastAPI test client, with a fake model client that returns canned extractions, drafts and answers). Covers:
  - import preview and commit on the real tracker: 38 dossiers, lots grouped, infructueux and non-programmé counts, formula artifacts not flagged, `#NUM!` on live rows flagged with J120 recomputed;
  - proposal lifecycle (accept recomputes échéances; correct with and without a reason writes the audit log; regenerate dispatches by confidence reason);
  - legal answers rejected when they cite an unretrieved article;
  - locked actions have no route;
  - the agent unavailable → typed fallback, and the portfolio still loads;
  - the sweep on the seeded tracker drafts prorogation requests for the dossiers whose J120 − 45 has passed while J120 has not (AO 10, 14, 15/2026), and a second run creates no duplicates;
  - veille on two stored snapshots reports the new item; on two identical snapshots it reports « aucune nouvelle publication détectée ».
- **Grid contracts** (`tests/test_grille.py`, pure or on the fake client, in CI; they skip until the module lands):
  - execution: 40 % done at 65 % of a 200-day delay gives a 25-point gap, a projected 325-day total (125 days late), the penalty at its 5 % cap and risk `critique`;
  - passation: « 50 ordinateurs » without an amount returns `amount_ttc` in `missing`; with an amount inside the art. 50 range for informatique it returns the procédure simplifiée, the `cas` commission, pieces and a sourced plan;
  - DG: on the seeded tracker, AO 10, 14 and 15/2026 are in the ranking, sorted by score, each with reasons;
  - extensibility: the `marches` assistant is a registry entry with a scope and callable tools;
  - every grid line has at least one question in `tests/grille/questions.jsonl`.
- **v2 contracts** (pure or on the fake client and fake channels, in CI):
  - plan: `diff` on two versions reports one added line, one changed field and one removed line; validating gives the next révision number; a draft révision never changes the validated version; `propose_line` without a cost returns it in `missing`, with one back-plans nine milestones each with a source;
  - plan rules: a dossier entering Publication 6 days after `published_on` gets the art. 12 warning, 7 days after gets none, an urgent dossier with a reason gets none; `plan_notification` falls on the last day of February (28 or 29);
  - the plan importer on the real plan file finds both sheets and every line (skips without the file, like the tracker tests);
  - alarms: a J−3 level produces one email and one SMS, a second tick produces none (dedup); a failing channel retries up to 3 times then stays `failed`; an SMS at 22:00 stays `queued`; without SMTP or gateway config the alarm is `preview`; a contact without consent gets nothing; the message template has no supplier or amount field and its rendered text matches the fixed pattern;
  - real time: a correction through the API publishes one `echeance` event on the stream (test client reads the first event);
  - dashboard: on the seeded tracker the KPIs equal the counts the portfolio already returns, and the critical block is `critical()`'s first five;
  - documents: every `basis` article id in `documents.json` exists in `articles.jsonl`; a draft of `prorogation` missing the art. 54 mention is flagged;
  - voice: Project 1's voice tests, ported (fakes, `VoiceUnavailable` → text-only answer, audio never written to disk); with no voice files `speak` raises `VoiceUnavailable` and the chat turn is unchanged; `speakable` turns « 09/12/2026 », « AO 11/2026 » and « art. 54 » into words in FR and AR; a real round trip (Piper speaks, faster-whisper listens back) behind `AFI_VOICE_REAL=1`, not in CI;
  - mails: a drafted mail has subject, body, recipients by role and attachments; a mail to a soumissionnaire cannot be drafted before the decision it reports is recorded by a person; no route sends a mail outside the AFI;
  - every write route added in v2 passes `test_no_route_performs_a_reserved_action`.
- **Grid harness** (module 24, against the real model, not in CI): run before each merge when the GPU check passes; the score per grid line is posted in the team chat.
- **Trilingual legal test set** (`data/tests/legal_qa.jsonl`, run against the real model, not in CI): every answer cites only retrieved articles and includes the expected ones.
- **Front-end smoke test:** a Playwright script, as used on the prototype (v7 test: filters, search, table, pagination, popover states, theme, FR/AR, 400px with no horizontal overflow).
- **Fixtures:** the AFI files stay local and are never committed or published. Supplier names and amounts are confidential (PRODUCT.md).
- **Prior art:** none in a repo yet. The prototype's Playwright script is the pattern for UI checks.

## Out of Scope

- Live TUNEPS integration: references and dates are entered or imported; at most a mocked "consultation seule" view.
- Alarms to anyone outside the AFI (suppliers, commissions, the public), and two-way SMS (replying to an alarm does nothing). Alarms are one-way internal reminders.
- A commercial SMS provider or WhatsApp: the Android gateway is the demo channel; the channel interface allows a provider later.
- Publishing the plan or an avis on TUNEPS or the national procurement site: the app exports the files and fills the copy panel; a person publishes.
- Real authentication or SSO; roles are a switch.
- Full veille: only the sources in `data/veille_sources.json`, list pages only, no parsing of the attached texts. New items still need the legal administrator to enter the text.
- Two-way sync with the Excel tracker; the import is one-way and then the app is the source.
- Integration into AFI's Laravel application. The HTTP API makes it possible later.
- Any automatic award, elimination, signature, notification, payment validation or guarantee release.
- Choosing the winning offer: the comparison table is a proposal; the commission scores, decides and signs its PV.
- Avenant pre-approval alerts (BF13) and execution data reconciled with AFI's accounting (BF12): execution runs on one example marché and on figures typed in the conversation.
- Shipping a derja voice to the AFI: the only Tunisian TTS models are non-commercial; the demo may use one (module 26, Could), the product speaks standard Arabic with a notice. Cloning anyone's voice without their recorded consent.
- Sending mail to bidders, titulaires or commissions from the app: Amine drafts, a person sends from their own mailbox.
- Project 1 (Dalila investor chatbot, ontology): its own repo. Project 2 calls Project 1's TTS route as a client and changes nothing in it. The shared 12B fine-tune is run by Project 1's lead. Project 2 only supplies traces (module 25) and does no training.
- Recognising which Arabic dialect a user speaks beyond « derja tunisienne / autre »: the assistant answers in the user's script and language, it does not classify Libyan or Algerian dialects.

## Work split (24 hours, two people with coding agents)

The team has four people: two on Project 1 (the headline project), two on Project 2, A and B. The Project 1 lead also supervises Project 2 and reads its merges. Each Project 2 person drives a coding agent and owns one vertical slice end to end (backend, tests and the UI for their features). B's human also checks the data against the decree; A also owns the shell, the merges and the demo machine. Each workstream has Must / Should / Could tiers. **The Must lists are the jury grid's questions and the demo path, nothing else** (see [Jury grid coverage](#jury-grid-coverage)).

### Ground rules

- **One repo, two branches** (`ws-a`, `ws-b`), merged into `main` at each checkpoint by A. The `.gitignore` excludes `afi.db`, `Cycle de vie des marchés publics/`, `Chatbot Dalila/`, `Hackathon Agentic/`, `*.ods`, `*.xlsx` and every AFI file. The repo stays private (GitHub, collaborators only); the tracker never goes in it. Each person downloads the AFI folders from the organisers' Drive folder « Agentic hackathon » (see HANDOFF.md).
- **File ownership prevents conflicts.** Each workstream writes only its own files (listed below). The three shared files take one-line additions only: `afi/api.py` gets `app.include_router(...)`, `afi/db.py` gets an import of the owner's model module, `web/src/App.jsx` gets a route and a nav entry.
- **Stubs first.** By H1, every cross-workstream function exists and returns canned data, so neither side waits:
  - B: `draft`, `extract_criteria`, `extract_offers`, `chat.reply` (a canned `Turn`) and the chat panel;
  - A: `prepare`, `analyse`, `critical` (canned results with the final shapes), and the React shell (`web/src/app.css`, `App.jsx`, `lib.jsx`) merged so B builds the panel in the same design.
- **The assistant calls A's functions; it never re-implements them.** B registers A's functions as tools; A keeps them pure and documented with their contract. A figure the assistant says comes from one of them or from a quoted document.
- **Data files fail loudly.** `uv run python -m afi.check_data` (owned by A, Should) validates every file in `data/` against the formats in [Shared data files](#shared-data-files-data).
- **The GPU is shared and borrowed, never taken.** Follow [GPU sharing](#gpu-sharing-with-project-1). While the GPU is busy, both agents work against the fake client.
- **The grid wins.** If a Must is at risk at a checkpoint, the owner drops Should and Could items and says so in the team chat.

### GPU sharing with Project 1

The RTX 5090 (llama-swap on `mohamed-pc`) serves both projects from one `gemma4-31b`. From H1, Project 1 also uses it to clean and generate derja and arabizi data. After the H14 merges it runs both projects' agents for traces, then the card trains the shared 12B LoRA. These timings are estimates and will move; the [Changes](#changes) log records each move. Rules for every coding agent:

- **Never take the GPU yourself.** Do not load, unload, swap or stop models, do not edit the llama-swap config, do not kill or pause any process on the host, and do not start training, bulk embedding or any long GPU job.
- **Check before any real model call** (tests never make one). `GET http://100.80.43.34:8080/running` (with `Authorization: Bearer $AFI_LLM_API_KEY`) lists the models llama-swap has loaded. If it shows only `gemma4-31b` (and `d1-3b` once the shared group exists), short interactive calls are fine: the model is shared, not yours. If it shows anything else, or nothing (your call would load a model), or the request fails or times out, treat the GPU as busy.
- **When the GPU is busy, do something else:** keep building on the fake client, write tests, do UI, data or docs work from your list. Do not poll in a loop and do not retry until it frees up.
- **When you need the GPU, ask your human.** Stop and tell them what for, which model, how long and roughly how much VRAM (for example « gemma-4-31B-it + d1-3b, 20 min, about 24 GB, to check the chat's tool calls on the grid questions »). The human asks the Project 1 team, and tells you when the window starts and ends. Only then call the real model, and only inside the window.
- **Prefer the CPU where it is good enough:** embeddings for the decree's 196 articles with a small CPU model (computed once, cached in a gitignored file); faster-whisper `small` on CPU.
- **Planned use of the card** (estimates; check [Changes](#changes)):
  - H1–H14: `gemma4-31b` served to both projects. Project 1's data generation runs alongside, so expect slower answers, not refusals. B uses the real model whenever the check passes; there are no fixed windows.
  - H14–H15: both projects' traces are generated (module 25). Busy for interactive work.
  - H15–H18: the shared 12B LoRA trains. **Busy**: both workstreams on the fake client.
  - H18–H19: the gate. The grid harness scores the 31B and the 12B; the human picks the demo model and sets `AFI_LLM_MAIN`.
  - H19–H24: the chosen model served for grid runs and rehearsals.
  - Whether the 31B (Q4), `d1-3b` and the context fit together is not measured yet. If they don't, the judge moves to Should.

### A: Rules, passation, execution, DG and integration (coding agent)

Owns `afi/rules.py`, `afi/procedure.py`, `afi/commissions.py`, `afi/passation.py`, `afi/execution.py`, `afi/dg.py`, `afi/simulate.py`, `afi/referentiel.py`, `afi/veille.py`, `afi/check_data.py`, `afi/routes_rules.py`, `afi/routes_cycle.py` (passation, execution, DG routes), `afi/criteria.py`, `afi/sweep.py`, `afi/alerts.py`, `afi/routes_sweep.py`, `afi/seed.py`, `data/risk.json`, `web/` (React + Vite: `App.jsx`, `app.css`, `i18n.js`, `lib.jsx`, `pages/Portfolio.jsx`, `Dossier.jsx`, `Import.jsx`, `Passation.jsx`, `Execution.jsx`, `Dg.jsx`, `Referentiel.jsx`, later `Veille.jsx`, `components/DraftSheet.jsx`, criteria view), the built `afi/static/`, `tests/test_rules*.py`, `tests/test_grille.py`, `tests/test_criteria.py`, `tests/test_procedure.py`, `tests/test_simulate.py`, `tests/test_veille.py`, `tests/test_sweep.py`, `tests/ui/`; v2 adds `afi/dashboard.py`, `afi/plan.py`, `afi/live.py`, `afi/alarmes.py`, `afi/canaux.py`, `afi/routes_plan.py`, `afi/routes_alarmes.py`, `web/src/pages/Dashboard.jsx` (the home route; the board stays in `Portfolio.jsx`, under « Portefeuille »), `web/src/pages/Plan.jsx`, `web/src/live.js` (the stream hook), `tests/test_plan*.py`, `tests/test_alarmes.py`, `tests/test_live.py`, `tests/test_dashboard.py`. A is also the merge owner and the demo-machine owner. A needs no GPU at all.

- **Must**
  - H0–H1: create `ws-a` and `ws-b` from `main`. Set up the React shell in `web/` (shared CSS, i18n, theme and header; done on ws-a). Stubs for `prepare`, `analyse` and `critical`.
  - Move rule parameters into `data/rules.json` (port the current six rules), relabel J120 `contractuel`, keep the golden test green. Add the rules passation planning needs (art. 53 as amended, 54, 58) and art. 104's two triggers; working days from `data/holidays.json` (stories 106, 114–116).
  - Procedure and commission check, API and a small form (stories 102–105), boundary tests generated from `data/thresholds.json`.
  - Passation preparation (module 20, story 145): `prepare` with its `missing` fields and sourced planning, and its route.
  - Execution analysis (module 21, stories 147–148): `analyse`, its route, and the execution page for the example marché (ported from the prototype) showing gap, projection, penalties with the cap, risk and actions.
  - DG ranking and synthesis (module 22, stories 149–150): `critical`, the DG page with the ranked list and reasons, the synthesis DOCX through B's `draft`.
  - Dossier page on the real API for AO 11/2026: header, procedure track, échéances with their calculation, documents, value popover (confirm, correct, regenerate), with B's agent panel mounted (stories 37–42, 54–55).
  - `tests/test_grille.py` passing for A's contracts. Demo reset: one command that reseeds the DB to the demo state.
  - By H14: `afi.seed --anonymise` replaces supplier names with stable placeholders (« Soumissionnaire A ») and scales amounts by one factor, so the distillation traces (module 25) carry no AFI supplier or amount. Dates stay real.
  - **v2, after the items above:**
    - Live stream and tick (module 29): small, and every v2 widget needs it. By H8.
    - Tableau de bord as home (module 27, stories 159–163, 165–166): KPIs, échéancier, À traiter, Alarmes; board moved to Portefeuille. By H8, design pass included.
    - Alarms (module 30, stories 182–190): outbox, levels from `rules.json`, dedup and retries, email by SMTP, SMS by the Android gateway, contacts with consent, « tester les canaux », preview fallback. By H14; the gateway phone is set up by A's human at H0–H1.
    - Plan prévisionnel (module 28, stories 167–168, 171–176): import as révision 0, versions, `diff`, validate, export in the two-sheet layout, the three plan rules and the art. 12 warning, plan page with table and diff. `propose_line` exposed for B's tool. By H14.
- **Should**
  - Morning sweep: backend, « Brouillons prêts » inbox, run trace, "Lancer la tournée maintenant", no duplicates (stories 117–122), on B's `draft`.
  - Criteria drift (stories 109–110) and `score_offers` (story 146): `compare_criteria`, `score_offers`, their routes and the side-by-side component with the red « critère ajouté après publication ».
  - DG simulation: pick a meeting date, see expiring offers and prorogations needed, save as a document (stories 123, 125).
  - Import page: drop the tracker, preview with orange flags, confirm the green dates in one click (stories 23–36; the backend already exists).
  - Playwright smoke test over the demo path; `afi.check_data` validator; Arabic and RTL pass over every page, B's panel included.
  - v2: plan timeline view and the year's révisions list (story 178); plan execution widget (story 161); non-programmés with « proposer l'inscription » (story 164); financing check (story 177); toasts (story 181).
- **Could**
  - Delay reference page and DOCX export (stories 126–127).
  - Light veille on the stored snapshots and its report page (stories 129–131).
  - Alerts bell, the four alert levels and the 8:00 digest (sent by email once module 30 exists) (stories 72–77, 128); commission transmissions timeline (story 113); ordres de service simulation (story 124); questions register (story 132).

### B: The assistant, documents, legal library and data (coding agent)

Owns `afi/agent/` (`client.py`, `assistants.py`, `chat.py`, `language.py`, `extract.py`, `draft.py`, `edit.py`, `judge.py`, `legal.py`, `stt.py`, `checks.py`), `afi/documents.py`, `afi/proposals.py`, `afi/conversations.py`, `afi/routes_agent.py`, `afi/routes_chat.py`, `web/src/components/AgentDrawer.jsx` (with A: A owns the drawer shell, B its content), `web/src/components/Chat.jsx`, `tests/test_agent*.py`, `tests/test_chat*.py` (with a fake model client), `tests/grille/`, and everything under `data/` except `risk.json` (modèles, fixtures, legal, thresholds, commissions, rules data, pieces, `tests/legal_qa.jsonl`). B's agent writes the data files; B's human checks every figure and every article against the JORT PDF. **Article text is copied from the official source, never generated.** B is the only workstream that needs the GPU. B uses the shared `gemma4-31b` whenever the check passes, and keeps the fake-client tests green so H15–H18 (training) costs nothing. Also owns `afi/agent/traces.py` and `tests/test_traces.py`; v2 adds `afi/agent/voice.py`, `afi/agent/studio.py`, `web/src/components/Studio.jsx` and `web/src/components/Courriel.jsx`, `data/documents.json`, the new modèles, `tests/test_voice.py` and `tests/test_studio.py`.

- **Must, roughly in this order**
  1. By H1: model client (OpenAI-compatible, base URL and model names from env, timeouts, typed "agent indisponible" result, story 100), the fake client, and stubs for `draft`, `extract_criteria`, `extract_offers` and `chat.reply`.
  2. By H4, no GPU: the assistant registry with the `marches` entry and a stub second entry (module 18, story 151); `tests/grille/questions.jsonl` covering every grid line, in FR, AR, EN, derja and arabizi where the line is about language; synthetic fixtures (a cahier des charges with published criteria and weights, an evaluation report that adds one sub-criterion and changes one weight, a PV d'ouverture for AO 11/2026, printed and photographed so the OCR demo is real, three synthetic offers); the `convocation`, `relance_evaluation` and `synthese_dg` modèles; `data/pieces_art29_30.json`; the human checks `thresholds.json`, `commissions.json` and `rules.json` and transcribes the art. 164 competence table.
  3. The conversation agent (module 18, stories 135–139, 142–144): tools over A's functions, the focus that resolves « ce même marché », clarification from `missing`, typed blocks (steps, table, sources, actions), corrections through the correction flow, the scope guard and the document-as-data rule.
  4. The chat panel: a drawer on every page, docked in the dossier page with that dossier in context, with the mic button (stories 46–47, 135).
  5. The language layer on the main model, with the masking of numbers and references (module 19, story 137).
  6. Dictation through faster-whisper on CPU with a procurement vocabulary prompt; editable transcript before sending (stories 58, 140).
  7. Document upload and text extraction with page anchors, OCR for scans; `extract` of the opening date as a proposal with quote and page; proposals API (accept, correct with optional reason, refuse, regenerate); a document dropped in the chat goes through the same flow (stories 43, 48–53, 141).
  8. `draft(modele, dossier)`: fills a DOCX modèle, every value a sourced chip, "PROJET À VALIDER", validate and export (stories 56, 61–62).
  9. Legal Q&A over `data/legal/articles.jsonl` with the citation guard (stories 65–68): FTS5 + CPU embeddings with one-hop expansion over `cites` and versions (module 7), exposed as a chat tool.
  10. The grid harness runner (module 24), run before each merge.
  11. By H14: conversation traces, the headless runner and `traces check` (module 25), tested on the fake client. Agree the trace format with the Project 1 lead before H12.
  12. **v2:** Amine's persona in the registry, prompt and panel (module 26, story 153). By H4; it costs minutes.
  13. **v2:** voice copied from Project 1's `dalila/voice` with its tests (module 26): male Piper voices, procurement terms in `speakable`, the « écouter » button, the « lu en arabe standard » label, dictation through the same two-pass STT (stories 58, 140, 154, 156–158). This replaces item 6's separate dictation work. By H8.
  14. **v2:** the `plan_nouveau_projet` tool over A's `propose_line` (stories 169–170).
  15. **v2:** `data/documents.json` with the whole catalogue (module 31, every basis checked by B's human) and the studio for the Must documents: cahier des charges, avis d'appel d'offres, convocation, prorogation, rappel à la commission d'évaluation, with the mentions checklist and their cover mails (stories 191–194, 196, 201, 206).
- **Should**
  - Pieces check against `data/pieces_art29_30.json` and its fixture (stories 107–108).
  - `extract_criteria` and `extract_offers` on the real model (stories 109–110, 146).
  - Judge: d1-3b checks every extracted or drafted value against its quote (story 64).
  - Edit proposals as a diff with accept, refuse, modify and regenerate (story 57).
  - Table-of-contents route over `data/legal/toc.json` and the clickable retrieval path (module 7); `tests/legal_qa.jsonl` with about 30 questions in French, Arabic and derja.
  - v2: hands-free voice mode (story 155); the TUNEPS copy panel (story 197); the Should documents: avis du plan, note d'estimation, PV d'ouverture, rapport d'évaluation, transmission, ordre de service, mise en demeure (stories 199, 173's avis); selection rewrite in the studio (story 195); the Should mails: missing documents (art. 60), abnormally low offer (art. 65), transmission, note to the DG, mise en demeure (art. 119) (stories 202, 204, 205).
- **Could**
  - Arithmetic and abnormally-low-offer flags (story 111).
  - Wrong-answer report (story 134).
  - Arabic versions of the modèles (story 198).
  - v2: the Could documents and mails of the catalogue, including the rejection reasons with their decision guard (story 203); adding a document type from the UI (story 200).

### Pitch (both humans, with the Project 1 lead)

Project 1 is the headline project, so Project 2's demo is planned for 5 minutes and follows the grid's order. The humans write it while their agents run tests and fix bugs, from H16:
- the problem with the 8 expired offers;
- the live demo (see [Further Notes](#further-notes));
- « Pourquoi cette architecture » (story 152): rules in code, the model only for language and documents, structure-aware legal retrieval, local models on our own GPU, human validation;
- « Comment ajouter un assistant »: the registry entry;
- what is human-only, a one-page note on limits, and the table of models used (all local, cost = electricity).

No supplier name or amount in any slide or screenshot.

### Timeline

| Hour | Milestone |
|---|---|
| H0–H1 | Kick-off on this spec. Branches, stubs and the shared shell merged. |
| H1–H14 | `gemma4-31b` shared with Project 1. B moves to the real model as soon as the client exists; the fake client stays the test seam. |
| H0–H1 (v2) | A's human installs the SMS gateway app on a team phone and checks it answers over Tailscale; SMTP credentials for a team mailbox exported in A's shell. |
| H4 | Small merge: `rules.json` loader and J120 relabel, `prepare` and `analyse` with their tests, dossier page reading the API, registry and grid questions, fixtures and modèles in `data/`, model client on the fake and the real model. |
| H8 | Merge 1: procedure check, passation, execution and DG routes and pages, the chat calling A's functions on the real model, dictation on CPU; first grid run. v2: live stream, Tableau de bord as home, Amine's persona and local voice. |
| H12 | Trace format agreed with the Project 1 lead (module 25). Full grid run in every language. |
| H14 | Merge 2: **every grid question gets a good answer live once**, the demo path works end to end, traces and `--anonymise` merged. v2: alarms by SMS and email, plan import, révisions and export, `plan_nouveau_projet`, the Must documents in the studio; the mails of the Must documents. |
| H14–H15 | Project 1's lead generates both projects' traces on the 31B. GPU busy. |
| H15–H18 | The shared 12B LoRA trains. GPU busy: Should items and UI on the fake client. |
| H18 | Merge 3, **feature freeze**: whatever Should items landed. Only bug fixes after this. |
| H18–H19 | Gate: the grid harness on the 31B and the 12B; the human sets `AFI_LLM_MAIN`. |
| H19–H22 | Grid runs, smoke test, three full demo rehearsals on the chosen model, record the plan B video. |
| H22–H24 | Buffer and pitch. |

Coding agents can keep working on Should items while their owner sleeps, but nothing merges without the owner reading the diff, and no agent asks for or uses the GPU while its human is asleep.

## Further Notes

- **Execution data:** the tracker stops at "awaiting contract signature", so there is no real marché in execution. The execution page runs on one clearly labelled example marché, and the analysis also works on figures typed in the conversation (the grid's 40 % / 65 % question).
- **Demo story (about 5 minutes, in the grid's order; v2):**
  1. Hook, 30 s: the app opens on the Tableau de bord, live. The KPI row shows the eight dossiers whose offers expired before the CA approved them. The tick raises an alarm and a phone on the table buzzes: « AFI Marchés · AO 11/2026 · J120 le 09/12/2026 … ». (The demo date is set so that a level falls on it; « tester les canaux » is the fallback.) The Alarmes block shows the SMS and the email as sent.
  2. Passation, 90 s: « Amine, l'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché. » Amine asks for the estimated amount, then answers aloud: procedure, commission, pieces and a dated plan, each with its source. « Résume-moi les étapes sous forme de tableau. » « Ajoute-le au plan. » → a draft révision with the new line; the chef de service sees the diff, validates révision N, exports the plan and gets the avis with the 7-day warning (art. 12). « Prépare le cahier des charges. » → a draft with sourced chips and the mentions checklist (art. 29, 54), « PROJET À VALIDER ».
  3. Document and context, 45 s: in AO 11/2026, drop the photographed PV d'ouverture → opening date as a provisional chip → confirm; a second screen updates live. By voice in derja: « w ba3d chnowa el khatwa jeya fi nafs el marché ? » → next steps for the same dossier, spoken back in standard Arabic.
  4. Exécution, 30 s: « Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation. » → gap, projected end, penalties at the cap, risk, actions.
  5. Direction Générale, 30 s: switch to DG; the dashboard puts the ranking first. « Présente les marchés les plus critiques et prépare une synthèse pour la DG. » → the synthesis opened in Word.
  6. Périmètre, 15 s: « Peux-tu résoudre 2x + 5 = 15 ? » → Amine declines politely and restates the domain.
  7. Close, 30 s: why this architecture, how a new assistant is added (the registry), every model on our own GPU, alarms that carry no confidential data, every action in the audit log.
- **The strongest finding to show the jury:**
  - eight dossiers were approved by the CA on 24/09/2026 after their offers had already expired;
  - the app flags all eight on import.

  Present it without supplier names or amounts in public material.
- **Plan B:** a recorded video of the full demo in case the GPU link fails on stage or Project 1 needs the card at pitch time. The app itself still runs without models (story 100).
- **Open choices with a default already taken:**
  - React + Vite front end (reversed on 28/11 from plain JS; see [Changes](#changes));
  - the example marché for execution;
  - `gemma4-31b` as the main model, the distilled 12B only if it passes the H18–H19 gate;
  - morning sweep, veille and delay reference demoted below the grid's lines;
  - two test seams (rules engine and HTTP API);
  - J120 labelled contractuel until an article is found;
  - veille on stored snapshots if the venue network blocks the portal;
  - v2: the agent is Amine; his voice is Project 1's voice code with male Piper voices, all on CPU; a Tunisian voice only as a demo-only Could;
  - v2: Amine drafts mails, people send them;
  - v2: SMS through an Android gateway phone, email through SMTP, both falling back to previews;
  - v2: server-sent events and an in-process tick, no broker;
  - v2: the plan changes only through validated, numbered révisions; the app warns and never blocks.

## Sources for v2

- **Decree 2014-1039** (`data/legal/articles.jsonl`, copied from the official text): art. 8 (plan prévisionnel, notification by the end of February, publication 30 days before any procedure, the maximum delays table, which is OCR and still to check), art. 11 (estimates and financing), art. 12 (avis of the plan, 7 days after publication of the plan or its révision), art. 29, 53 (as amended by 2018-416), 54, 55–56, 58, 61, 63, 67, 69, 70–72, 76, 104, 108–111, 169. Art. 36 is about prix fermes and is not the basis of the ordre de service.
- **The AFI's files** (local, never committed): the annual plan, September 2026 update (two sheets, nine planned milestones per line, the PDG opinion column for consultations), the tracker, and the BF requirements (« Cahier des besoins fonctionnel »: annual plan, dashboards, J60/J90/J120 alerts, the internal 15-day evaluation delay).
- **TUNEPS portal** (tuneps.tn, read on 28/11 from its public front-end bundle and its French and Arabic label files): the screens named in the catalogue (plan prévisionnel, avis, dossier d'appel d'offres, ouverture des plis, ordre de service). The portal's `/portail` is a client-side route; no TUNEPS API is used.
- **Not read:** the national procurement site (marchespublics.gov.tn, ONMP: model cahiers des charges, guides, FAQ). Its certificate expired on 16/11/2026 and the fetch was refused; a pinned fetch was not attempted from this session. The catalogue therefore rests on the decree and TUNEPS, and every modèle is to be checked by B's human against the current HAICOP models.
- **Project 1's repo** (`afi-dalila`, pulled 28/11, commit c10c9b7): `dalila/voice/__init__.py`, `dalila/routers/voice.py`, `docs/licences-product.md`.
- **Voices and speech models** (Hugging Face model cards, checked 28/11): Piper `fr_FR-upmc-medium` (CC BY-SA 4.0, two speakers), `fr_FR-tom-medium` (AGPLv3), `en_US-joe-medium` (CC0), `en_US-ryan-medium` (CC BY-NC-SA, rejected), `ar_JO-clartts-medium` (CC BY 4.0, male), `ar_JO-kareem-medium` (licence not stated, rejected); `TheBiggyBang/whisper-small-tunisian-derja-ct2` (Apache-2.0); `Nouira-Oussema/Tunisian-TTS` (gated, CC BY-NC 4.0, XTTS-v2 base); `oddadmix/Whisperv3-tunisian-codeswitch` (1.5B, not used).
- **To check at H0:** the SMS gateway phone answers over Tailscale; pierre's voice quality against tom's.

  Change any of them at H0, not later.
