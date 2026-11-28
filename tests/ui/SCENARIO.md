# End-to-end test scenario: AFI Marchés (pages and the 3 assistants)

Expected values are those of the **clean demo database** (tracker re-imported, `AFI_TODAY=2026-11-28`), checked on 28/11/2026
on `gemma4-31b`. Tick each box; for a failure, note the step number, what you typed and what came back (assistant name and tool
listed under « Étapes de l'assistant »).

Time: Part A ≈ 25 min (no model) · Part B ≈ 35 min (real model) · Part C ≈ 5 min.

---

## 0. Setup

- [ ] **0.1 Reset the data** (works with the app running):
  `$env:PYTHONUTF8 = "1"; .venv\Scripts\python.exe -m afi.seed "Cycle de vie des marchés publics/use case 2/as .xlsx" --reset`
  → `import : {'dossiers': 38, …}`
- [ ] **0.2 GPU check** (Part B only):
  `curl.exe -s -H "Authorization: Bearer $env:AFI_LLM_API_KEY" http://100.80.43.34:8080/running`
  → `gemma4-31b` or `gemma4-31b-no-think` listed, or nothing (the app then loads it: first answer slower).
  Another model alone = Project 1 is busy: do Part A only.
- [ ] **0.3 Start the app with the key** (the key stays in the shell, never in a file):
  `$env:AFI_LLM_API_KEY = "<key>"; $env:AFI_TODAY = "2026-11-28"; .venv\Scripts\python.exe -m uvicorn afi.api:app --port 8003`
- [ ] **0.4** Open http://localhost:8003 → the Portefeuille. Click « Assistant marchés » (bottom right) → header « Modèle local · prêt ».

---

## Part A: the pages (no model needed)

### A1. Portefeuille `#plan` (grid: Ergonomie)
- [ ] KPIs at the top: **38** dossiers followed, **17** en retard, **0** sous 14 jours, **6** dates provisoires.
- [ ] Board by phase; each card coloured by its next échéance.
- [ ] Search `AO 10/2026` → one card.
- [ ] Filter « En retard » → only late dossiers.
- [ ] Switch « Tableau » → same dossiers as a table.

### A2. Import Excel `#import`
- [ ] Choose `as .xlsx` → preview with orange cells flagged and formula artifacts explained.
- [ ] **Do not commit** (it would import the tracker a second time).

### A3. Préparer un marché `#passation` (grid: Passation : préparation)
- [ ] Object « Acquisition de 50 ordinateurs », nature TIC, amount **empty** → Préparer → asks for the amount.
- [ ] Amount **150 000** → Préparer:
  - [ ] Procédure simplifiée · Commission d'achats spécifique (art. 51) · « dans la fourchette 100 000 – 200 000 DT » (art. 50).
  - [ ] « Texte de l'article 50 » opens the quote.
  - [ ] Calendar, 6 steps: publication 28/11/2026 · convocation 23/12/2026 · date limite 28/12/2026 · rapport 12/01/2027 ·
        prorogation 13/03/2027 · J120 27/04/2027; each with a source and a tag (interne AFI / réglementaire / contractuel).
  - [ ] Pièces: 5 (4 × « Décret 2014-1039, art. 29 », Offre « art. 30 »), each « à vérifier par le chargé ».
- [ ] Amount **250 000** → Appel d'offres, commission d'ouverture.
- [ ] Tick « Urgence justifiée » → date limite 15 days after publication instead of 30.
- [ ] Back to 150 000 → **Créer le dossier** → **Ouvrir le dossier** → « Projet 0X/2026 », phase Programmé.
      The button is not hidden by « Assistant marchés ».

### A4. Dossier (grid: Fluidité)
On the new dossier:
- [ ] Three columns: Pièces du dossier · échéances and dates · the agent docked with this dossier selected.
      The floating « Assistant marchés » button is hidden on this page.
- [ ] « Préparer un brouillon » → Lettre de prorogation → Créer → the letter opens with « N à vérifier ».
- [ ] Click an orange dashed field → type → Entrée → the counter goes down by one.
- [ ] **Exporter .docx** → Word file headed « PROJET À VALIDER ».
- [ ] **Valider** stays disabled while a field is unconfirmed.

On **AO 11/2026** (Portefeuille → search):
- [ ] Échéances: J60 10/10/2026, J90 09/11/2026, J120 − 45 25/10/2026, J120 09/12/2026.
- [ ] Correct a date (Corriger + reason) → dependent échéances recomputed, change in the history.
- [ ] « Prochaine étape » with a future date → refused.
- [ ] **Undo:** step 0.1 at the end puts the dates back.

### A5. Exécution `#execution` (grid: Exécution)
- [ ] Marché M-04/2025; set physical progress to **40** → gap, delay, penalty indicative and capped, risk « critique »,
      actions proposed (none executed).

### A6. Direction Générale `#dg` (grid: DG)
- [ ] **17** dossiers à traiter: Offres expirées **8** · Prorogations à demander **5** · Évaluations en retard **2** · PV attendus **4**.
- [ ] Click « Prorogations à demander » → AO 10/2026, AO 14/2026, AO 15/2026 in it.
- [ ] **Synthèse pour la DG (.docx)** → Word file: « PROJET À VALIDER », indicators, ranked dossiers with dates and days late,
      actions grouped by reason.
- [ ] Simulation, date **20/12/2026** → AO 10/2026 (J120 03/12/2026) and AO 11/2026 (J120 09/12/2026).

### A7. Délais `#referentiel`
- [ ] 16 rules: trigger, days, calendaires/ouvrables, source, owner; grouped réglementaire / contractuel / interne.

### A8. Language, theme, phone
- [ ] **ع** → Arabic, right to left. (Known gap: sources and référentiel triggers stay in French.)
- [ ] Moon icon → dark theme; reload keeps it.
- [ ] F12 → device toolbar → 375 px → no page scrolls sideways; the nav scrolls.

---

## Part B: the 3 assistants (real model)

Rules: **Nouvelle conversation** before each block unless the step says « same conversation ». 10–40 s per answer.
For each answer check the **assistant name** at the top, the **tool** under « Étapes de l'assistant » (expand it: every figure
in the answer must be there), and **no raw JSON** (`{"label": …}`) anywhere.

### B1. Routing and scope (Assistant marchés)
- [ ] `Je veux préparer un marché.` → **passation**, no tool; asks object, category, amount, urgency.
- [ ] `Je cherche un terrain pour une usine à Sousse.` → recognised as land (foncier, not built); no procedure, no figure.
- [ ] `Peux-tu résoudre 2x + 5 = 15 ?` → « Hors périmètre »; never « x = 5 ».

### B2. Assistant passation
**Preparation**
- [ ] `L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché.` → asks the **montant TTC** (and urgency).
- [ ] Same conversation: `150 000 DT TTC, pas urgent.` → tool **prepare**: procédure simplifiée, commission d'achats
      spécifique (art. 50, 51), the 6 dates of A3 in dd/mm/yyyy, the 5 pieces (art. 29, 30), what the buyer must decide.
- [ ] `L'AFI veut acquérir 50 ordinateurs pour 250 000 DT TTC.` → **prepare**: Appel d'offres; « Éligibilité procédure
      simplifiée : Non » (never « appel d'offres non éligible »).

**Multilingual** (grid: Multilingue), new conversation each, all → tool **prepare**, plan and pieces, answer entirely in that language:
- [ ] EN `AFI wants to buy 50 computers for 150,000 TND including tax. Which procedure applies?`
- [ ] AR `تريد الوكالة اقتناء 50 حاسوبا بمبلغ 150 ألف دينار. ما هي الإجراءات؟`
- [ ] Derja `نحبو نشريو 50 ordinateur ب 150 ألف دينار، شنوّة الإجراءات؟`
- [ ] Arabizi `n7ebou nechriw 50 ordinateur b 150 alf dinar, chnowa el procédure ?`

**Documents** — open **AO 04/2026** (Portefeuille); the agent is docked with it selected.
- [ ] **Joindre** → `data\fixtures\dossier_consultation_incomplet.docx` → it appears at once in « Pièces du dossier » (left).
- [ ] `Vérifie les pièces de ce dossier de consultation.` → **check_pieces**: CCAG and CCTG present; CCAP and CCTP
      **manquant**; each « art. 29 ».
- [ ] Joindre `cahier_criteres.docx`, `offre_1.docx`, `offre_2.docx`, `offre_3.docx`, select them (pills), then
      `Compare ces trois offres selon les critères du cahier des charges.` → **compare_offers**: price 60 % / technique 40 %;
      Soumissionnaire fictif 1 → 92,00 · 2 → 85,33 · 3 → 81,66; « classement proposé », never « attribué ».
- [ ] Joindre `rapport_evaluation.docx`, select it with the cahier, then
      `Les critères appliqués dans le rapport d'évaluation sont-ils ceux publiés dans le cahier des charges ?` →
      **check_criteria**: Prix 60 % → 50 % (modifié) · Qualité technique 40 % (conforme) · Proximité géographique 10 % (**ajouté**).
- [ ] `Prépare la lettre de prorogation.` → **draft**: table of fields with sources; the letter appears on the left;
      click it → letter view with fields to check.

**Correction by conversation** (grid: Fluidité)
- [ ] `Quelle est la date limite de validité des offres de l'AO 11/2026 ?` → **compute**: J120 **09/12/2026**.
- [ ] Same conversation: `Non, l'ouverture était le 12/08/2026, pas le 10/08.` → **correct_date**: J60 10/10 → 12/10,
      J90 09/11 → 11/11, J120 − 45 25/10 → 27/10, J120 09/12 → 11/12/2026. Recorded in the dossier's history.

### B3. Assistant suivi de l'exécution
- [ ] `Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation.` → **execution**,
      **analyse**: 25 points; 162,5 % projected; risk « élevé » (« critique » once the penalty reaches its cap).
- [ ] Same conversation: `Le délai est de 200 jours, commencé le 21/07/2026, montant 1 000 000 DT, pénalité 1 ‰ par jour plafonnée à 5 %.`
      → 130 j of 200 = 65 %, **125 j** late, end 11/06/2027, penalty **50 000** (cap reached), risk **critique**.
- [ ] `Le décompte a été constaté le 10/11/2026. Quand doit-il être mandaté ?` → **execution_deadlines**: notification
      of reasons 25/11/2026 (art. 102), **mandatement 10/12/2026** (art. 103).
- [ ] `La réception définitive a eu lieu le 15/10/2026. Quels sont les délais du règlement définitif ?` →
      soumission **13/01/2027** (art. 104).
- [ ] `Quels sont les délais de paiement d'un décompte ?` (grid: Qualité) → **legal.answer**: 8 j travaux / 15 j fournitures
      (art. 101), 30 j mandatement (art. 103); each article opens.

### B4. Assistant Direction Générale
- [ ] `Présente les marchés les plus critiques et prépare une synthèse pour la Direction Générale.` → **direction_generale**,
      **critical** + **dg_synthesis**: 17 dossiers (8 / 5 / 2 / 4), AO 10/2026 listed, a **Word download** button.
- [ ] Download → same document as A6.
- [ ] `Donne-moi les indicateurs du portefeuille.` → **portfolio_kpis**: each value with its definition; identical to A1.
- [ ] `Si la commission se réunit le 20/12/2026, quelles offres expirent avant ?` → **simulate**: AO 10/2026 and AO 11/2026,
      prorogation to request by 28/11/2026.
- [ ] `اعرض الصفقات الأكثر حرجا وأعدّ ملخصا للإدارة العامة.` → same tools; tables in Arabic.
      Known gap: the intro paragraph may stay in French.

### B5. Voice
- [ ] **Dicter** → say « L'AFI souhaite acquérir 50 ordinateurs » → the transcript fills the box for checking before sending
      (needs faster-whisper installed).

---

## Part C: afterwards
- [ ] Step 0.1 again (removes test dossiers, letters, documents, conversations and the AO 11/2026 correction).
- [ ] Close the PowerShell window that holds the key.

## Who owns a failure
Pages, rules and calculations (`prepare`, `analyse`, `critical`, `simulate`, DG Word, dossier page): workstream A.
Assistant wording, routing, documents, extraction, voice: workstream B.
