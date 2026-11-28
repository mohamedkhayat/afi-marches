# Spec: AFI Marchés, the procurement follow-up agent

Status: ready-for-agent, **living** · 28/11/2026 · Hackathon AGENTIC (ESPRIT, 28–29/11/2026, 24 hours), Project 2 "Cycle de vie des marchés publics"

> **This spec will change during the hackathon.** Start work now on what is written. Parts are still moving, mainly the models, the GPU plan and the distillation step (see [Changes](#changes)), and new changes land on `main`. For coding agents:
> - Pull `main` and re-read [Changes](#changes) before each checkpoint and whenever your human says the spec moved.
> - If the code, the tests and this spec disagree, stop and ask your human. Don't pick one yourself.
> - Contracts pinned by tests (HANDOFF.md, "Contracts the tests already pin") change only after a message to the whole team. Everything else can shift; keep model names, URLs and GPU timings in config, never in code.

## Changes

Newest first. Each entry says what moved and who it affects.

- **28/11, front end now React (affects B and A).** On the team's request the plain-JS front end is replaced by React + Vite in `web/` (the decision in « Open choices » below is reversed). The build lands in `afi/static/`, so FastAPI still serves everything and the demo needs no Node at run time. Pages: portfolio, dossier, execution, passation, DG with simulation, import, référentiel. B writes the chat panel and document views as React components in `web/src/` (not `agent-panel.js` / `chat.js`); the CSS classes of the prototype (`app.css`) stay the design.

- **28/11, models and GPU (affects B, and A's timeline).** Both projects now run on `gemma4-31b`. After both H14 merges, a single LoRA of `gemma-4-12B-it` is distilled from the 31B's traces on both projects and replaces the 31B at H18–H19 only if it passes a gate (Project 1's ADR 0002). Consequences:
  - There is no separate derja service from Project 1 any more, and `AFI_DERJA_URL` is gone. The main model reads and writes derja and arabizi itself (module 19).
  - The card is no longer busy H1–H7. From H1, B may call `gemma4-31b` whenever the GPU check passes. It is busy H14–H18 (trace generation, then training).
  - B adds conversation traces and a headless runner (module 25), because Project 2's traces feed the shared fine-tune.
  - Swapping in the 12B is a change to `AFI_LLM_MAIN` only.

The work is split into two workstreams (see [Work split](#work-split-24-hours-two-people-with-coding-agents)), one person each, each driving a coding agent in parallel. The team has four people: two build Project 1 (Dalila, the headline project, in its own repo), two build this one, and the Project 1 lead also supervises Project 2. Both projects share the GPU (see [GPU sharing](#gpu-sharing-with-project-1)). Requirement references (BF01–BF18, §VI, §XIII, Annexe 1) point to the AFI brief « CC_AFI_assistant AI vérifiée ».

**Scope is ranked by the jury grid** (`Guide d'évaluation_AgenticHack.xlsx`, kept at the repo root, untracked). The jury asks the agent the grid's questions live, so every Must maps to a grid line: see [Jury grid coverage](#jury-grid-coverage). When a feature and a grid line compete for time, the grid line wins.

Vocabulary follows [CONTEXT.md](CONTEXT.md) (Dossier, Procédure, Lot, Marché, Date de référence, Échéance provisoire, Chargé, Escalade, Modèle, Pénalité indicative, Ordre de service, Relance). Visual design follows [DESIGN.md](DESIGN.md) and the approved prototype (`prototypes/app-shapes.html`, v7). Product truth is in [PRODUCT.md](PRODUCT.md).

## Problem Statement

The Service des marchés at the AFI follows about 40 procurement dossiers a year in one Excel tracker (`as .xlsx`, sheet « آجال الصفقات ») and an annual plan spreadsheet. Deadlines are worked out by hand-written Excel formulas, and nobody is warned when one passes. The tracker of 16/11/2026 shows the cost:

- Eight dossiers (AO 01/2025 to 08/2026) were approved by the Conseil d'administration on 24/09/2026. Their offers stopped being valid (J120) between 17/09 and 18/10/2026, before any marché was signed. Nothing in the file flags this.
- AO 11/2026 and AO 12/2026 have been in evaluation for 89 and 75 days, against the 15-day internal target in the DG's note.
- Three opening dates (AO 16, 17, 18/2026) passed after the file was last updated, and nobody has recorded a PV.
- Formulas break silently: `#NUM!` in the J120 column, 01/01/1900 dates, and serial numbers (46342) where a duration should be.
- Three procedures are marked "غير مبرمج بالمخطط" or "/", meaning they are not in the annual plan, and nothing counts them.

Staff also spend their time typing letters (prorogation, convocation, PV) whose values they copy from other documents. Legal questions are answered from memory, without the article. The execution side (ordres de service, décomptes, garanties, pénalités) lives in separate files and people's heads.

The DG has no live view of where each dossier stands or what is late.

## Solution

A local web application that follows each dossier from the annual plan to final settlement, with an AI agent docked inside the dossier and a conversational assistant over the whole portfolio.

- **Assistant marchés (the conversation the jury tests):** one chat, global or opened from a dossier, that:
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

- **Portfolio home:** every dossier on a "plan de lotissement" board (columns = phases, parcel size = amount) or in a table. The board has search, state filters, phase tabs, sorting and pagination. A "À traiter" list sits on the side.
- **Dossier page:** the core page. It shows the procedure track, the documents and the échéances with their calculation. The agent panel reads what the user reads.
- **Deadlines from rules, not from the model:** a deterministic, parameterised rules engine computes every échéance from confirmed or provisional dates de référence. It shows the rule, the source date and each calculation step. Deadlines are labelled réglementaire, interne AFI, contractuel or indicatif.
- **The agent prepares, people decide:**
  - The agent extracts dates and values from uploaded documents, drafts letters from AFI modèles and proposes edits.
  - It answers legal questions by quoting the retrieved article of decree 2014-1039 (as amended by 2018-416).
  - Every value it produces is a chip the user confirms, corrects (with an optional reason) or regenerates. Every action is logged.
- **The Excel tracker is imported once, then the app becomes the source.** Clean dates are confirmed in one batch. Doubtful ones are imported as provisional, with the original cell shown.
- **Alerts reach the right person:** the owner of the rule, with the chargé always copied. One escalation step goes to the chef de service. An 8:00 digest is shown as an email preview.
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
| Reconnaissance vocale | dictates procurement terms (prorogation, cautionnement, PV d'ouverture) | faster-whisper with a domain vocabulary prompt; transcript shown and editable | 58, 140 | B |
| Exploitation IA | « démonstration de l'analyse intelligente d'un document » | upload a PV or an evaluation report: extracted dates with quote and page, criteria drift in red, judge check | 48–49, 109–110, 141 | B, A |
| Pertinence des choix | « Pourquoi cette architecture ? » | an architecture page and slide: rules in code, model only for language and documents, local GPU, citation guard | 152 | both |
| Extensibilité | « Comment intégreriez-vous un nouvel assistant ? » | the assistant registry: show a second entry with its own scope and tools | 151 | B |
| Ergonomie | uses the app | the approved prototype design, FR/AR, one-click chips | 37–64 | A |
| Fluidité | corrects an earlier piece of information | correction recorded, dependent results recomputed, the reply says what changed | 51, 142 | B, A |
| Qualité des réponses | reads the answers | structured: steps, table, sources, next actions | 139, 143 | B |
| Périmètre métier | « Peux-tu résoudre 2x + 5 = 15 ? » | polite refusal that restates the domain; instructions inside documents ignored | 144 | B |
| Passation: préparation | « L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché. » | asks for the estimated amount, then procedure, commission, pieces, dated plan, drafts | 145 | A (logic), B (chat) |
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
76. As a demo viewer, I want the digest shown as a rendered email preview in the app, so that the flow is visible without sending mail.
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

## Implementation Decisions

### Architecture

- **One Python service** (FastAPI + SQLAlchemy) exposing a JSON HTTP API. It also serves the front end as static files.
  - SQLite for the demo; the schema stays MariaDB-compatible.
  - This matches AFI's brief: a separate Python service is accepted if it exposes an HTTP API, and their server already runs Python 3.12 and MariaDB 10.11.
- **Front end:** a port of the approved prototype into plain HTML, CSS and JS modules (no build step, no framework). The prototype is already the design and already vanilla JS, so the port replaces its inline data with API calls. React was considered and dropped: it would mean a rewrite in 24 hours for no visible gain.
- **Models:** all local, served by llama-swap on the 5090 over Tailscale, behind one OpenAI-compatible model client with the base URL in config.
  - a main instruction model for the conversation, tool calls, extraction, drafting, edit proposals and legal answers;
  - the same main model for derja and arabizi (module 19);
  - d1-3B as the fact-check judge;
  - a Whisper-family model for derja speech-to-text;
  - an OCR step that handles Arabic.

  Checked on 27/11: llama-swap answers at `http://100.80.43.34:8080/v1` (Tailscale name `mohamed-pc`). It needs an API key, which is shared by hand and never committed. Candidates:
  - main: `google/gemma-4-31B-it` (Apache-2.0, QAT Q4_0 GGUF, about 18 GB of weights), chosen for its multilingual strength. In llama-swap as `gemma4-31b`, with `gemma4-31b-no-think` for faster extraction (checked 28/11; its vision input works on scanned pages). Project 1 serves the same model, so the card holds one main model for both projects, not two. Fallbacks already in llama-swap: `basalt-inkling-2-mini`, `basalt-qwen3.8-27b`;
  - candidate replacement: one LoRA of `google/gemma-4-12B-it` distilled from the 31B's traces on both projects (Project 1's ADR 0002). It replaces the 31B at H18–H19 only if it scores at least about 90 % of the 31B on this project's grid questions and Project 1's derja test set, with 100 % of figures preserved. Otherwise the demo stays on the 31B. For this app the swap is a change to `AFI_LLM_MAIN` only;
  - judge: `d1-3b` (about 4 GB; not a chat model, `POST /v1/systemone`);
  - OCR: `minicpm-v-4.7-1b`;
  - speech: faster-whisper `small` is cached locally, but no Whisper model is in llama-swap.

  The main model and d1-3b are not in a shared llama-swap group yet, so every judge call would unload the main model. A shared group (`swap: false`) is set up by the GPU owner's human, never by an agent (see [GPU sharing](#gpu-sharing-with-project-1)).

  Exact model names live in config, not code.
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

18. **Assistant registry and conversation agent.** `afi/agent/assistants.py` declares `REGISTRY: dict[str, Assistant]`, where `Assistant` is a dataclass `(id, name_fr, name_ar, scope, tools: dict[str, callable], modeles, prompt)`. The `marches` entry is the only one built; a second, stub entry (for example `recrutement`, scope and tools listed, no tools implemented) shows extensibility. `afi/agent/chat.py`: `reply(conversation_id, message, dossier=None, assistant="marches") → Turn{text, blocks, citations, tool_calls, lang, script, refused, missing}`.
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
    - Penalty: `min(delay_days × penalty_per_day, penalty_cap) × amount_ttc`, labelled indicative and taken from the marché's CCAP clause.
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

- Portfolio = "plan de lotissement" board plus Tableau.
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
- **Grid harness** (module 24, against the real model, not in CI): run before each merge when the GPU check passes; the score per grid line is posted in the team chat.
- **Trilingual legal test set** (`data/tests/legal_qa.jsonl`, run against the real model, not in CI): every answer cites only retrieved articles and includes the expected ones.
- **Front-end smoke test:** a Playwright script, as used on the prototype (v7 test: filters, search, table, pagination, popover states, theme, FR/AR, 400px with no horizontal overflow).
- **Fixtures:** the AFI files stay local and are never committed or published. Supplier names and amounts are confidential (PRODUCT.md).
- **Prior art:** none in a repo yet. The prototype's Playwright script is the pattern for UI checks.

## Out of Scope

- Live TUNEPS integration: references and dates are entered or imported; at most a mocked "consultation seule" view.
- Sending real email or SMS; the digest is a preview.
- Real authentication or SSO; roles are a switch.
- Full veille: only the sources in `data/veille_sources.json`, list pages only, no parsing of the attached texts. New items still need the legal administrator to enter the text.
- Two-way sync with the Excel tracker; the import is one-way and then the app is the source.
- Integration into AFI's Laravel application. The HTTP API makes it possible later.
- Any automatic award, elimination, signature, notification, payment validation or guarantee release.
- Choosing the winning offer: the comparison table is a proposal; the commission scores, decides and signs its PV.
- Avenant pre-approval alerts (BF13) and execution data reconciled with AFI's accounting (BF12): execution runs on one example marché and on figures typed in the conversation.
- Project 1 (Dalila investor chatbot, ontology, TTS): its own repo. The shared 12B fine-tune is run by Project 1's lead. Project 2 only supplies traces (module 25) and does no training.
- Recognising which Arabic dialect a user speaks beyond « derja tunisienne / autre »: the assistant answers in the user's script and language, it does not classify Libyan or Algerian dialects.

## Work split (24 hours, two people with coding agents)

The team has four people: two on Project 1 (the headline project), two on Project 2, A and B. The Project 1 lead also supervises Project 2 and reads its merges. Each Project 2 person drives a coding agent and owns one vertical slice end to end (backend, tests and the UI for their features). B's human also checks the data against the decree; A also owns the shell, the merges and the demo machine. Each workstream has Must / Should / Could tiers. **The Must lists are the jury grid's questions and the demo path, nothing else** (see [Jury grid coverage](#jury-grid-coverage)).

### Ground rules

- **One repo, two branches** (`ws-a`, `ws-b`), merged into `main` at each checkpoint by A. The `.gitignore` excludes `afi.db`, `Cycle de vie des marchés publics/`, `Chatbot Dalila/`, `Hackathon Agentic/`, `*.ods`, `*.xlsx` and every AFI file. The repo stays private (GitHub, collaborators only); the tracker never goes in it. Each person downloads the AFI folders from the organisers' Drive folder « Agentic hackathon » (see HANDOFF.md).
- **File ownership prevents conflicts.** Each workstream writes only its own files (listed below). The three shared files take one-line additions only: `afi/api.py` gets `app.include_router(...)`, `afi/db.py` gets an import of the owner's model module, `web/src/App.jsx` gets a route and a nav entry.
- **Stubs first.** By H1, every cross-workstream function exists and returns canned data, so neither side waits:
  - B: `draft`, `extract_criteria`, `extract_offers`, `chat.reply` (a canned `Turn`) and the chat panel;
  - A: `prepare`, `analyse`, `critical` (canned results with the final shapes), and the shell (`app.css`, `common.js`) merged so B builds the panel in the same design.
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

Owns `afi/rules.py`, `afi/procedure.py`, `afi/commissions.py`, `afi/passation.py`, `afi/execution.py`, `afi/dg.py`, `afi/simulate.py`, `afi/referentiel.py`, `afi/veille.py`, `afi/check_data.py`, `afi/routes_rules.py`, `afi/routes_cycle.py` (passation, execution, DG routes), `afi/criteria.py`, `afi/sweep.py`, `afi/alerts.py`, `afi/routes_sweep.py`, `afi/seed.py`, `data/risk.json`, `afi/static/index.html`, `afi/static/app.css`, `afi/static/js/common.js`, `afi/static/dossier.html`, `afi/static/execution.html`, `afi/static/dg.html`, `afi/static/referentiel.html`, `afi/static/veille.html`, `afi/static/js/criteria.js`, `tests/test_rules*.py`, `tests/test_grille.py`, `tests/test_criteria.py`, `tests/test_procedure.py`, `tests/test_simulate.py`, `tests/test_veille.py`, `tests/test_sweep.py`, `tests/ui/`. A is also the merge owner and the demo-machine owner. A needs no GPU at all.

- **Must**
  - H0–H1: create `ws-a` and `ws-b` from `main`. Extract the shared CSS, i18n, theme and header from `index.html` into `app.css` and `common.js`. Stubs for `prepare`, `analyse` and `critical`.
  - Move rule parameters into `data/rules.json` (port the current six rules), relabel J120 `contractuel`, keep the golden test green. Add the rules passation planning needs (art. 53 as amended, 54, 58) and art. 104's two triggers; working days from `data/holidays.json` (stories 106, 114–116).
  - Procedure and commission check, API and a small form (stories 102–105), boundary tests generated from `data/thresholds.json`.
  - Passation preparation (module 20, story 145): `prepare` with its `missing` fields and sourced planning, and its route.
  - Execution analysis (module 21, stories 147–148): `analyse`, its route, and the execution page for the example marché (ported from the prototype) showing gap, projection, penalties with the cap, risk and actions.
  - DG ranking and synthesis (module 22, stories 149–150): `critical`, the DG page with the ranked list and reasons, the synthesis DOCX through B's `draft`.
  - Dossier page on the real API for AO 11/2026: header, procedure track, échéances with their calculation, documents, value popover (confirm, correct, regenerate), with B's agent panel mounted (stories 37–42, 54–55).
  - `tests/test_grille.py` passing for A's contracts. Demo reset: one command that reseeds the DB to the demo state.
  - By H14: `afi.seed --anonymise` replaces supplier names with stable placeholders (« Soumissionnaire A ») and scales amounts by one factor, so the distillation traces (module 25) carry no AFI supplier or amount. Dates stay real.
- **Should**
  - Morning sweep: backend, « Brouillons prêts » inbox, run trace, "Lancer la tournée maintenant", no duplicates (stories 117–122), on B's `draft`.
  - Criteria drift (stories 109–110) and `score_offers` (story 146): `compare_criteria`, `score_offers`, their routes and the side-by-side component with the red « critère ajouté après publication ».
  - DG simulation: pick a meeting date, see expiring offers and prorogations needed, save as a document (stories 123, 125).
  - Import page: drop the tracker, preview with orange flags, confirm the green dates in one click (stories 23–36; the backend already exists).
  - Playwright smoke test over the demo path; `afi.check_data` validator; Arabic and RTL pass over every page, B's panel included.
- **Could**
  - Delay reference page and DOCX export (stories 126–127).
  - Light veille on the stored snapshots and its report page (stories 129–131).
  - Alerts bell, the four alert levels and the 8:00 digest preview (stories 72–77, 128); commission transmissions timeline (story 113); ordres de service simulation (story 124); questions register (story 132).

### B: The assistant, documents, legal library and data (coding agent)

Owns `afi/agent/` (`client.py`, `assistants.py`, `chat.py`, `language.py`, `extract.py`, `draft.py`, `edit.py`, `judge.py`, `legal.py`, `stt.py`, `checks.py`), `afi/documents.py`, `afi/proposals.py`, `afi/conversations.py`, `afi/routes_agent.py`, `afi/routes_chat.py`, `afi/static/js/agent-panel.js`, `afi/static/js/chat.js`, `tests/test_agent*.py`, `tests/test_chat*.py` (with a fake model client), `tests/grille/`, and everything under `data/` except `risk.json` (modèles, fixtures, legal, thresholds, commissions, rules data, pieces, `tests/legal_qa.jsonl`). B's agent writes the data files; B's human checks every figure and every article against the JORT PDF. **Article text is copied from the official source, never generated.** B is the only workstream that needs the GPU. B uses the shared `gemma4-31b` whenever the check passes, and keeps the fake-client tests green so H15–H18 (training) costs nothing. Also owns `afi/agent/traces.py` and `tests/test_traces.py`.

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
- **Should**
  - Pieces check against `data/pieces_art29_30.json` and its fixture (stories 107–108).
  - `extract_criteria` and `extract_offers` on the real model (stories 109–110, 146).
  - Judge: d1-3b checks every extracted or drafted value against its quote (story 64).
  - Edit proposals as a diff with accept, refuse, modify and regenerate (story 57).
  - Table-of-contents route over `data/legal/toc.json` and the clickable retrieval path (module 7); `tests/legal_qa.jsonl` with about 30 questions in French, Arabic and derja.
- **Could**
  - Arithmetic and abnormally-low-offer flags (story 111).
  - Wrong-answer report (story 134).
  - Arabic versions of the modèles.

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
| H4 | Small merge: `rules.json` loader and J120 relabel, `prepare` and `analyse` with their tests, dossier page reading the API, registry and grid questions, fixtures and modèles in `data/`, model client on the fake and the real model. |
| H8 | Merge 1: procedure check, passation, execution and DG routes and pages, the chat calling A's functions on the real model, dictation on CPU; first grid run. |
| H12 | Trace format agreed with the Project 1 lead (module 25). Full grid run in every language. |
| H14 | Merge 2: **every grid question gets a good answer live once**, the demo path works end to end, traces and `--anonymise` merged. |
| H14–H15 | Project 1's lead generates both projects' traces on the 31B. GPU busy. |
| H15–H18 | The shared 12B LoRA trains. GPU busy: Should items and UI on the fake client. |
| H18 | Merge 3, **feature freeze**: whatever Should items landed. Only bug fixes after this. |
| H18–H19 | Gate: the grid harness on the 31B and the 12B; the human sets `AFI_LLM_MAIN`. |
| H19–H22 | Grid runs, smoke test, three full demo rehearsals on the chosen model, record the plan B video. |
| H22–H24 | Buffer and pitch. |

Coding agents can keep working on Should items while their owner sleeps, but nothing merges without the owner reading the diff, and no agent asks for or uses the GPU while its human is asleep.

## Further Notes

- **Execution data:** the tracker stops at "awaiting contract signature", so there is no real marché in execution. The execution page runs on one clearly labelled example marché, and the analysis also works on figures typed in the conversation (the grid's 40 % / 65 % question).
- **Demo story (about 5 minutes, in the grid's order):**
  1. Hook, 30 s: the portfolio; the app flags the eight dossiers whose offers expired before the CA approved them.
  2. Passation, 60 s: « L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché. » The assistant asks for the estimated amount, then gives procedure, commission, pieces and a dated plan, each with its source. « Résume-moi les étapes sous forme de tableau. »
  3. Document and context, 60 s: in AO 11/2026, drop the photographed PV d'ouverture → opening date as a provisional chip → J120 provisional → confirm. Then, by voice in derja: « w ba3d chnowa el khatwa jeya fi nafs el marché ? » → next steps for the same dossier. Correct a date in the chat and see which échéances moved.
  4. Exécution, 45 s: « Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation. » → gap, projected end, penalties at the cap, risk, actions.
  5. Direction Générale, 45 s: « Présente les marchés les plus critiques et prépare une synthèse pour la DG. » → ranked list with reasons, the synthesis opened in Word.
  6. Périmètre, 15 s: « Peux-tu résoudre 2x + 5 = 15 ? » → polite refusal that restates the domain.
  7. Close, 30 s: why this architecture, how a new assistant is added (the registry), every model on our own GPU, every action in the audit log.
- **The strongest finding to show the jury:**
  - eight dossiers were approved by the CA on 24/09/2026 after their offers had already expired;
  - the app flags all eight on import.

  Present it without supplier names or amounts in public material.
- **Plan B:** a recorded video of the full demo in case the GPU link fails on stage or Project 1 needs the card at pitch time. The app itself still runs without models (story 100).
- **Open choices with a default already taken:**
  - plain-JS front end, not React;
  - the example marché for execution;
  - `gemma4-31b` as the main model, the distilled 12B only if it passes the H18–H19 gate;
  - morning sweep, veille and delay reference demoted below the grid's lines;
  - two test seams (rules engine and HTTP API);
  - J120 labelled contractuel until an article is found;
  - veille on stored snapshots if the venue network blocks the portal.

  Change any of them at H0, not later.
