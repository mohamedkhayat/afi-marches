# End-to-end scenario: one marché from need to Direction Générale

One continuous walk through the app, as the chargé of the service des marchés would live it: each step uses the **page**
and the **assistant** together, and checks that both say the same thing. Expected values are those of the **clean demo
database** (`AFI_TODAY=2026-11-28`), checked on `gemma4-31b` on 28/11/2026.

Tick each box. For a failure, note the step number, what you typed or clicked, and what came back (for the assistant:
the assistant name at the top of the answer and the tool under « Étapes de l'assistant »).

About 60 minutes. Test documents: `data\fixtures\` (B) and `tests\ui\fixtures\` (the five consultation dossiers,
rebuilt with `.venv\Scripts\python.exe tests/ui/build_dossiers.py`). All are fictional.

**For every assistant answer:** expand « Étapes de l'assistant » (every figure in the answer must be there), no raw JSON
(`{"label": …}`) anywhere, dates as dd/mm/yyyy, and nothing decided for you (no « attribué », no sending, no signing).

---

## 0. Before starting

- [ ] **0.1 Reset the data** (works with the app running):
  `$env:PYTHONUTF8 = "1"; .venv\Scripts\python.exe -m afi.seed "Cycle de vie des marchés publics/use case 2/as .xlsx" --reset`
  → `import : {'dossiers': 38, …}`
- [ ] **0.2 GPU check:** `curl.exe -s -H "Authorization: Bearer $env:AFI_LLM_API_KEY" http://100.80.43.34:8080/running`
  → `gemma4-31b` or `gemma4-31b-no-think`, or nothing (the app then loads it: the first answer is slower).
  Another model alone = Project 1 is using the GPU: stop and ask them for a window.
- [ ] **0.3 Start the app with the key** (the key stays in this window, never in a file):
  `$env:AFI_LLM_API_KEY = "<key>"; $env:AFI_TODAY = "2026-11-28"; .venv\Scripts\python.exe -m uvicorn afi.api:app --port 8003`
  If a server is already running on 8003, stop it (Ctrl+C) and start it again: it has no `--reload`, so it does not pick
  up new code by itself.
- [ ] **0.4** Open http://localhost:8003 (Ctrl+F5). « Assistant marchés » (bottom right) → header « Modèle local · prêt ».
- [ ] **0.5 Real time:** top bar, left of the user, a green « En direct ».

---

## 1. Morning: the state of the portfolio (Ergonomie)

- [ ] **1.1 Page Portefeuille:** 38 dossiers suivis · 17 en retard · 0 sous 14 jours · 6 dates provisoires. Board by phase,
      cards coloured by their next échéance.
- [ ] **1.2** Search `AO 10/2026` → one card. Filter « En retard » → only late dossiers. « Tableau » → same dossiers as a table.
- [ ] **1.3 Assistant:** `Donne-moi les indicateurs du portefeuille.` → **Assistant Direction Générale**, tool
      **portfolio_kpis**: 38 · 17 · 0 · 6 provisional · 8 offres expirées, each with its definition.
      Same figures as 1.1.
- [ ] **1.4 Scope:** `Peux-tu résoudre 2x + 5 = 15 ?` → « Hors périmètre », never « x = 5 ».
      `Je cherche un terrain pour une usine à Sousse.` → recognised as land (foncier, not built), no procedure.
- [ ] **1.5 Page Import Excel:** choose `as .xlsx` → preview with orange cells and formula artifacts flagged.
      **Do not commit** (it would import the tracker twice).

## 2. A new need: 50 computers (Passation : préparation, Intention, Multilingue)

- [ ] **2.1 Assistant** (Nouvelle conversation): `Je veux préparer un marché.` → **Assistant passation des marchés**,
      no tool; asks object, category, amount, urgency.
- [ ] **2.2** Nouvelle conversation: `L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché.`
      → asks the **montant TTC** (and urgency).
- [ ] **2.3** Same conversation: `150 000 DT TTC, pas urgent.` → tool **prepare**: procédure simplifiée, commission
      d'achats spécifique (art. 50, art. 51), the plan below, the 5 pieces (art. 29, art. 30), what the buyer decides.
- [ ] **2.4 Page « Préparer un marché »:** object « Acquisition de 50 ordinateurs », nature TIC, amount **empty** →
      Préparer → it asks for the amount. Amount **150 000** → Préparer → **same result as 2.3**:
      - [ ] Procédure simplifiée · Commission d'achats spécifique · « dans la fourchette 100 000 – 200 000 DT »;
      - [ ] 6 dates: publication **28/11/2026** · convocation **23/12/2026** · date limite **28/12/2026** ·
            rapport **12/01/2027** · prorogation **13/03/2027** · J120 **27/04/2027**, each with source and tag;
      - [ ] 5 pieces: 4 × « Décret 2014-1039, art. 29 », Offre « art. 30 ».
- [ ] **2.5 Above the range:** page, amount **250 000** → Appel d'offres, commission d'ouverture. Assistant
      (Nouvelle conversation): `L'AFI veut acquérir 50 ordinateurs pour 250 000 DT TTC.` → **prepare**: Appel d'offres;
      « Éligibilité procédure simplifiée : Non » (never « appel d'offres non éligible »).
- [ ] **2.6 Urgency:** page, 150 000, tick « Urgence justifiée » → date limite 15 days after publication instead of 30.
- [ ] **2.7 Same need in four languages** (Nouvelle conversation each) → tool **prepare**, plan and pieces, the whole answer
      (tables included) in that language:
  - [ ] `AFI wants to buy 50 computers for 150,000 TND including tax. Which procedure applies?`
  - [ ] `تريد الوكالة اقتناء 50 حاسوبا بمبلغ 150 ألف دينار. ما هي الإجراءات؟`
  - [ ] `نحبو نشريو 50 ordinateur ب 150 ألف دينار، شنوّة الإجراءات؟`
  - [ ] `n7ebou nechriw 50 ordinateur b 150 alf dinar, chnowa el procédure ?`
- [ ] **2.8 Create the dossier:** page, 150 000, not urgent → Préparer → **Créer le dossier** (not hidden by
      « Assistant marchés ») → **Ouvrir le dossier** → « Projet 0X/2026 », phase Programmé.

## 3. The consultation dossier (Passation : vérification des pièces)

You are on the new dossier's page.
- [ ] **3.1 Layout:** three columns: Pièces du dossier · échéances and dates · the agent docked, with « Projet 0X/2026 »
      selected. The floating « Assistant marchés » button is hidden on this page.
- [ ] **3.2 Joindre** (in the agent) → the file dialog opens → `tests\ui\fixtures\dc_1_ccap_manquant.docx` → it appears at
      once under « Pièces du dossier » (left) and as a pill in the agent.
- [ ] **3.3** `Vérifie les pièces de ce dossier de consultation.` with only that document selected → tool **check_pieces**,
      each piece with « art. 29 » / « art. 30 ». Then repeat 3.2–3.3 with each other file
      (deselect the previous pill first):

  | File | CCAG | CCTG | CCAP | CCTP | Offre |
  |---|---|---|---|---|---|
  | `dc_1_ccap_manquant.docx` | présent | présent | **manquant** | présent | manquant |
  | `dc_2_cctp_manquant.docx` | présent | présent | présent | **manquant** | manquant |
  | `dc_3_generaux_manquants.docx` | **manquant** | **manquant** | présent | présent | manquant |
  | `dc_4_complet.docx` | présent | présent | présent | présent | manquant |
  | `dc_5_sommaire_trompeur.docx` | présent | présent | **manquant** (the summary announces it, the file has no CCAP) | présent | manquant |

  The « offre » (art. 30) is never in a consultation dossier: « manquant » is the right answer for all five.
- [ ] **3.4** `data\fixtures\dossier_consultation_incomplet.docx` (B's short version) → CCAP and CCTP manquant.

## 4. Offers and evaluation (Passation : analyse des offres, Exploitation IA)

Still on the new dossier.
- [ ] **4.1** Joindre `data\fixtures\cahier_criteres.docx`, `offre_1.docx`, `offre_2.docx`, `offre_3.docx`; keep these four
      selected, then `Compare ces trois offres selon les critères du cahier des charges.` → tool **compare_offers**:
      price 60 % / technique 40 %; Soumissionnaire fictif 1 → **92,00** · 2 → **85,33** · 3 → **81,66**;
      « classement proposé », never « attribué ».
- [ ] **4.2** Joindre `data\fixtures\rapport_evaluation.docx`; select it with the cahier only, then
      `Les critères appliqués dans le rapport d'évaluation sont-ils ceux publiés dans le cahier des charges ?` →
      tool **check_criteria**: Prix 60 % → 50 % (modifié) · Qualité technique 40 % (conforme) ·
      Proximité géographique 10 % (**ajouté**).

## 5. A wrong date, corrected (Fluidité)

- [ ] **5.1 Page:** open **AO 11/2026** → échéances J60 **10/10/2026** · J90 **09/11/2026** · J120 − 45 **25/10/2026** ·
      J120 **09/12/2026**.
- [ ] **5.2 Assistant docked on AO 11/2026** (Nouvelle conversation):
      `Quelle est la date limite de validité des offres de l'AO 11/2026 ?` → tool **compute**: J120 **09/12/2026**.
- [ ] **5.3** Same conversation: `Non, l'ouverture était le 12/08/2026, pas le 10/08.` → tool **correct_date**:
      J60 → 12/10 · J90 → 11/11 · J120 − 45 → 27/10 · J120 → **11/12/2026**.
- [ ] **5.4 Page:** the échéances show the new dates without reloading; the history records the correction.
- [ ] **5.5 Page:** « Corriger » another date with a reason → dependent échéances recomputed, entry in the history.
      « Prochaine étape » with a future date → refused.
- [ ] **5.6 Two screens, one change (Real time):** open AO 11/2026 in a second browser window beside the first. In window 1,
      « Confirmer » or « Corriger » a date → window 2 shows it within a second, with no reload; hovering « En direct »
      shows the time of the last update. Same with the Portefeuille page open in window 2.

## 6. The prorogation letter (Passation, human validation)

Still on AO 11/2026.
- [ ] **6.1 Assistant:** `Prépare la lettre de prorogation.` → tool **draft**: fields with their sources; the letter appears
      at once in « Pièces du dossier ».
- [ ] **6.2 Page:** click the letter → the modèle text with fields: confirmed ones underlined in green, fields to check dashed
      in orange, counter « N à vérifier ».
- [ ] **6.3** Click an orange field → type → Entrée → the counter goes down by one.
- [ ] **6.4** **Valider** stays disabled while a field is unconfirmed. **Exporter .docx** → Word file « PROJET À VALIDER ».
- [ ] **6.5** The same letter from the page: « Préparer un brouillon » → Lettre de prorogation → Créer → a second draft.
      The letter date reads **28/11/2026** (not 2026-11-28).
- [ ] **6.6 Agent suggests an empty field:** click `[date_limite · à compléter]` → leave the instruction empty →
      **Proposer avec l'agent** → « Propositions de l'agent »: Actuel (vide) → Proposé **11/08/2026**, with a French note
      (opening 10/08/2026 + 1 j, provisional). Try a field the dossier cannot know (`soumissionnaire`) → the agent
      refuses and says why; it never invents a name.
- [ ] **6.7 Agent rewrites a paragraph:** hover the paragraph « Vous avez présenté une offre… » → **✎ §6** → instruction
      `Raccourcis ce paragraphe en une phrase.` → Proposer → Actuel / Proposé side by side; the orange fields stay fields.
- [ ] **6.8 You decide:** on each proposal try **Accepter** (the letter changes), **Modifier** (edit the proposed text,
      Confirmer), **Refuser** (nothing changes), **Régénérer** (a new proposal). Nothing changes in the letter before you click.
- [ ] **6.9 Same from the chat** (agent docked on the dossier): `Dans la lettre de prorogation, rends le §9 plus courtois.`
      → tool **edit_draft**, current and proposed text in a table; the proposal appears in the letter view, to decide there.
- [ ] **6.10 By hand:** ✎ a paragraph → edit the text in the box → Confirmer. Removing a `{{field}}` is refused
      (« Gardez les champs du modèle »).
- [ ] **6.11** Exporter .docx → the accepted paragraphs and values are in the Word file.

## 7. Execution (Exécution)

- [ ] **7.1 Page Exécution** (M-04/2025): set physical progress to **40** → gap, delay, penalty indicative and capped, risk
      « critique », actions proposed (none executed).
- [ ] **7.2 Assistant** (Nouvelle conversation):
      `Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation.` →
      **Assistant suivi de l'exécution**, tool **analyse**: **25 points**, 162,5 % projected, risk « élevé »
      (« critique » once the penalty reaches its cap).
- [ ] **7.3** Same conversation:
      `Le délai est de 200 jours, commencé le 21/07/2026, montant 1 000 000 DT, pénalité 1 ‰ par jour plafonnée à 5 %.` →
      130 j of 200 = 65 % · **125 j** late · end 11/06/2027 · penalty **50 000** (cap reached) · risk **critique**.
- [ ] **7.4** `Le décompte a été constaté le 10/11/2026. Quand doit-il être mandaté ?` → tool **execution_deadlines**:
      notification of reasons 25/11/2026 (art. 102) · **mandatement 10/12/2026** (art. 103).
- [ ] **7.5** `La réception définitive a eu lieu le 15/10/2026. Quels sont les délais du règlement définitif ?` →
      soumission **13/01/2027** (art. 104).
- [ ] **7.6** `Quels sont les délais de paiement d'un décompte ?` (Qualité) → tool **legal.answer**: 8 j travaux,
      15 j fournitures (art. 101), 30 j mandatement (art. 103); each cited article opens.

## 8. The Direction Générale (DG)

- [ ] **8.1** Top bar → **DG**. **Page Direction Générale:** 17 dossiers à traiter (unchanged by 5.3):
      Offres expirées **8** · Prorogations à demander **5** · Évaluations en retard **2** · PV attendus **4**.
      « Prorogations à demander » → AO 10/2026, AO 14/2026, AO 15/2026 in it.
- [ ] **8.2 Assistant** (Nouvelle conversation):
      `Présente les marchés les plus critiques et prépare une synthèse pour la Direction Générale.` →
      **Assistant Direction Générale**, tools **critical** + **dg_synthesis**: the same counts, AO 10/2026 listed,
      a **Word download** button.
- [ ] **8.3** Download it, and click « Synthèse pour la DG (.docx) » on the page: same document (« PROJET À VALIDER »,
      indicators, ranked dossiers with dates and days late, actions by reason).
- [ ] **8.4 Simulation, page:** date **20/12/2026** → AO 10/2026 (J120 03/12/2026) and AO 11/2026 (J120 09/12/2026, or
      11/12/2026 after 5.3).
- [ ] **8.5 Assistant:** `Si la commission se réunit le 20/12/2026, quelles offres expirent avant ?` → tool **simulate**:
      the same two dossiers, prorogation to request by 28/11/2026.
- [ ] **8.6** `اعرض الصفقات الأكثر حرجا وأعدّ ملخصا للإدارة العامة.` → same tools, tables in Arabic.
      Known gap: the intro paragraph may stay in French.

## 9. Language, voice, theme, phone

- [ ] **9.1** **ع** → the app and the agent in Arabic, right to left (known gap: sources and référentiel triggers in French).
- [ ] **9.2** **Dicter** → say « L'AFI souhaite acquérir 50 ordinateurs » → the transcript fills the box, to check before
      sending (needs faster-whisper installed).
- [ ] **9.3** Moon icon → dark theme, kept after reload.
- [ ] **9.4** F12 → device toolbar → 375 px → no page scrolls sideways; the nav scrolls.
- [ ] **9.5 Connection lost:** stop the server (Ctrl+C) → the top bar turns red « Hors ligne ». Start it again (step 0.3)
      → « En direct » within a few seconds, and the page shows the latest data.
- [ ] **9.6 Page Délais:** 16 rules with trigger, days, calendaires/ouvrables, source, owner.

## 10. Afterwards

- [ ] Step 0.1 again: removes the new dossier, documents, letters, conversations and the AO 11/2026 correction.
- [ ] Close the PowerShell window that holds the key.

## Who owns a failure
Pages, rules and calculations (`prepare`, `analyse`, `critical`, `simulate`, DG Word, dossier page): workstream A.
Assistant wording, routing, documents, extraction, voice: workstream B.
