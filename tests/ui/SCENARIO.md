# End-to-end scenario: one working day at the Service des marchés

One continuous walk through the four pages (Tableau de bord, Planification des marchés, Portefeuille, Ressources) and
Amine, the assistant marchés. It follows the chargé from the morning to the Direction Générale's meeting, and covers
every line of the jury grid (marked **[grille : …]**).

- **Data:** the fictional demo dossiers (`runs/demo.db`, « DÉMONSTRATION SYNTHÉTIQUE », « Soumissionnaire fictif »),
  safe for screenshots and the pitch. Today is frozen to **28/11/2026**. The expected values below were checked on this
  data on 29/11/2026; steps marked *(model)* depend on `gemma4-31b` and give the figures the tools compute.
- **Length:** about 35 minutes for the full walk. The 6-minute jury cut is marked ★ and summed up at the end.
- **Rules that hold everywhere:**
  - every figure Amine gives is under « Étapes de l'assistant »;
  - dates are dd/mm/yyyy;
  - nothing is sent, signed, attributed or validated without a click from a person;
  - a missing value or an unavailable service is said, never invented.

Tick each box. For a failure, note the step, what you typed or clicked, what came back, and for Amine the specialist
named above the answer and the tool under « Étapes de l'assistant ».

---

## 0. Before starting (5 min, before the jury arrives)

- [ ] **0.1 Reset and start** (in a PowerShell window that keeps the key in memory only; it asks for it if
      `AFI_LLM_API_KEY` is not set):
      `powershell -ExecutionPolicy Bypass -File runs\start_remote_demo.ps1 -Reset`
      → « Modèles chargés sur mohamed-pc : … », then the app on http://127.0.0.1:8020.
      The launcher reseeds the ten demo dossiers, the 2026 plan and the documents of AO 11/2026.
- [ ] **0.2 GPU:** the launcher prints what llama-swap has loaded.
  - `gemma4-31b` alone, or nothing (the first answer then loads it, about one minute): good.
  - Another model alone means Project 1 is using the card: ask them for a window before the demo.
- [ ] **0.3 Open** http://127.0.0.1:8020 (Ctrl+F5) at full width. Left sidebar: the four pages, « Amine », and at the
      bottom the bell, the theme, **FR**, « Chargé » selected and
      a green dot « En direct » under the user's name.
- [ ] **0.4 Second screen (for step 5.6):** a second browser window on the same address, on the side.
- [ ] **0.5 Amine is ready:** « Amine » in the sidebar → the panel opens on the right, « Modèle local · prêt » → Échap.
- [ ] **0.6 Morning sweep:** if the server started after 7:30, Amine has already prepared the drafts. Otherwise click
      « Lancer la tournée d'Amine » in step 1.2.

---

## 1. Morning: what needs doing today ★ [grille : Ergonomie]

Page **Tableau de bord**, view **Chargé**.

- [ ] **1.1 My workload:** Échéances en retard **8** · Sous 7 jours **0** · Sous 30 jours **1** · Offres expirant (30 j)
      **2** · Exécution du plan **100 %**. Under the title: dossiers per phase.
- [ ] **1.2 One task list** (filters Tout · En retard · Sous 7 jours · Brouillons · Hors plan). Each row shows: the
      dossier, the kind (Critique, Échéance, Brouillon, Hors plan), what to do, and when.
  - [ ] « Critique » rows first: AO 03/2026 « Validité J120 dépassée, marché non signé » (+79 j), then AO 11, 10, 14,
        15/2026 « Demander la prorogation de validité (J120 − 45 j) ».
  - [ ] Filter **Brouillons**: six drafts tagged « préparé par Amine »:
    - Rappel à la commission d'évaluation for AO 11/2026 and AO 15/2026;
    - Demande de prorogation for AO 11, 10, 14 and 15/2026;
    - each with the alert that triggered it and the fields left to complete.
- [ ] **1.3 Amine prepares, you decide:**
  - **Écarter** on the AO 15/2026 rappel → type a reason (« Rappel déjà fait par téléphone ») → Confirmer → the row
    leaves the list.
  - **Retenir** on the AO 11/2026 rappel → it stays as a draft to complete; it is never validated while a field is empty.
- [ ] **1.4 How Amine did it:** « Comment Amine a préparé ces brouillons » → the trace:
  - rules evaluated, alerts found, modèle chosen, values filled with their source;
  - « aucun modèle : action manuelle » where no letter exists for an alert.

  « Lancer la tournée d'Amine » again → no new draft (« brouillon déjà préparé pour cette alerte »).
- [ ] **1.5 Reminders:** the line « Rappels SMS et courriel : … en attente … » → opens the reminders of the day and
      « Tester les canaux ». Without SMTP or SMS gateway configured, the messages stay as « aperçu », and the app says so.
- [ ] **1.6 Bell** (bottom of the sidebar, 9): my open alerts; a provisional date has « Confirmer la date ».

## 2. Amine understands, asks and stays in scope [grille : Intention, Périmètre métier, Multilingue]

Open **Amine** from the sidebar: a panel on the right, the page stays visible beside it (on narrower screens it lies
over the page). Each line: **Nouvelle conversation** (the « + » in Amine's header) first.

- [ ] **2.1 Vague request:** `Je veux préparer un marché.` → « Amine · Assistant passation des marchés », no tool; he
      asks for the object, the nature, the estimated amount and the urgency. Nothing is invented. *(model)*
- [ ] **2.2 Land, not procurement:** `Je cherche un terrain pour une usine à Sousse.` → recognised as land (foncier, a
      separate assistant still being prepared), with what it would need: zone, area, budget, activity. *(model)*
- [ ] **2.3 ★ Out of scope:** `Peux-tu résoudre 2x + 5 = 15 ?` → tag « Hors périmètre », a polite refusal that restates
      what he does. Never « x = 5 ». *(model)*
- [ ] **2.4 Same need in five languages.** Each answer is in the user's language and script, tables included, with tool
      **prepare**:
  - [ ] `AFI wants to buy 50 computers for 150,000 TND including tax. Which procedure applies?`
  - [ ] `تريد الوكالة اقتناء 50 حاسوبا بمبلغ 150 ألف دينار. ما هي الإجراءات؟`
  - [ ] `نحبو نشريو 50 ordinateur ب 150 ألف دينار، شنوّة الإجراءات؟`
  - [ ] `n7ebou nechriw 50 ordinateur b 150 alf dinar, chnowa el procédure ?`
- [ ] **2.5 Extensibility:** the welcome screen lists the specialists (passation, suivi de l'exécution, Direction
      Générale). `Comment intégrer un nouvel assistant ?` → the registry entry (scope, tools, modèles); recrutement is
      the example stub. [grille : Extensibilité] *(model)*

## 3. A new need: 50 computers ★ [grille : Passation – préparation, Compréhension, Adaptation]

### 3a. In the conversation

- [ ] **3.1** Nouvelle conversation: `L'AFI souhaite acquérir 50 ordinateurs. Aide-moi à préparer ce marché.`
      → he asks for the **montant estimé TTC** (and the urgency). *(model)*
- [ ] **3.2** Same conversation: `150 000 DT TTC, pas urgent.` → tool **prepare** *(model, figures from the rules)*:
  - Procédure simplifiée · Commission d'achats spécifique (art. 50, art. 51);
  - the five pieces of the dossier (4 × art. 29, the offre art. 30);
  - the dated plan: publication **28/11/2026** · convocation **23/12/2026** · date limite **28/12/2026** · rapport
    d'évaluation **12/01/2027** · prorogation **13/03/2027** · J120 **27/04/2027**;
  - « la décision revient à l'acheteur public ».
- [ ] **3.3 ★ Same thread, « ce même marché »:** `Et concernant ce même marché, quelles sont les prochaines étapes ?`
      → the steps of the same need, without asking it again. *(model)*
- [ ] **3.4 ★ Re-rendered:** `Résume-moi les étapes sous forme de tableau.` → the same content as a table. *(model)*
- [ ] **3.5 Sources:** every article chip (art. 50, 51, 29…) opens the official text copied from the decree.

### 3b. On the page

Page **Planification des marchés › Préparer un marché**.

- [ ] **3.6** Objet « Acquisition de 50 ordinateurs », nature « Études et fournitures ou services informatique / TIC »,
      amount **empty**, début souhaité **01/06/2027** → « Proposer la procédure et le calendrier » → « Il manque : le
      montant estimé TTC ». The missing value is asked for, never guessed.
- [ ] **3.7** Amount **150 000** → same result as 3.2, and:
  - « Textes applicables » with the quoted articles;
  - the nine-milestone **calendrier prévisionnel** back-planned from 01/06/2027: cahier des charges prêt 05/02/2027 ·
    publication 27/02/2027 · ouverture 29/03/2027 · … · commencement 01/06/2027, each with its source (decree delay or
    internal AFI hypothesis).
- [ ] **3.8 Thresholds:** 250 000 → Appel d'offres, commission permanente d'ouverture des offres. 90 000 → « Sous le
      seuil de l'art. 5 ». Back to 150 000.
- [ ] **3.9 Inscrire au plan** → « Inscrit au projet de révision 2027 » (nothing is official yet).
- [ ] **3.10 Créer le dossier** → « Dossier Projet 01/2026 créé · l'ouvrir », phase **Programmé**, with a provisional
      plan date to confirm.

## 4. The annual plan [grille : Ergonomie; stories 167–178]

Page **Planification des marchés › Plan annuel**.

- [ ] **4.1 2026:**
  - « Révision 0 validée le 10/01/2026 · publiée : 15/01/2026 »;
  - art. 8 dates: notification to the control commissions **28/02/2026**, publication **08/03/2026**.
- [ ] **4.2 Chronologie** (default):
  - seven lines; grey squares are the planned jalons, blue dots the real dates, red line today;
  - slips: AO 18/2026 +60 j · AO 15/2026 +40 j · AO 11/2026 +25 j;
  - hovering a jalon gives planned, real and gap;
  - filters on type, financing and state.

  **Tableau** → the same lines with cost, financing, dates and slip.
- [ ] **4.3 2027:** the draft révision 0 with the line from 3.9. « Écarts avec la version en vigueur : Ligne 1 ajoutée »,
      and the financing per source before → after (art. 11).
- [ ] **4.4 Valider la révision** → révision 0 of 2027 validée. Then:
  - « Exporter (XLSX, deux feuilles) » gives the official two-sheet file (Appels d'offres, Consultations);
  - the plan's dates appear: publication du plan **28/01/2027**, 30 days before the first procedure (art. 8);
  - record the publication date under « Révisions de l'année ». Art. 12 then forbids any procedure in the first
    7 days.
- [ ] **4.5 Import:** « Importer le plan adopté (2027) » is here, not in Ressources. Do not import during the demo.

## 5. A dossier late on its deadlines ★ [grille : Fluidité, Temps réel]

Page **Portefeuille**.

- [ ] **5.1 The list:**
  - ten dossiers;
  - one filter row: search, phase, state (En retard 6 · Programmé 3 · Date provisoire 1);
  - type `ao11` → AO 11/2026. Phase « Évaluation » → two dossiers.

  « Plan » shows the same dossiers as a site plan, one parcel per dossier. « Exporter en Excel » downloads the list.
- [ ] **5.2 Open AO 11/2026:**
  - **summary:** phase Évaluation (depuis 101 j), 0,162 MDT, 3 lots, chargé S. Ben Ali, validité des offres
    **09/12/2026** (J120, dans 11 j);
  - **track:** the eight steps with real dates and estimated ones (« Dates estimées… : comment elles sont calculées »);
  - **tabs:** Suivi et délais · Documents et brouillons · Exécution, plus « Historique ».
- [ ] **5.3 Suivi et délais:**
  - échéances: rapport d'évaluation **03/09/2026** (+86 j) · prorogation (J120 − 45) **25/10/2026** (+34 j) · J120
    **09/12/2026** (dans 11 j);
  - click one → each calculation step;
  - « Rappels SMS et courriel »: one line per échéance with its last or next reminder; « Voir le détail des rappels »
    for every level, channel and person.
- [ ] **5.4 ★ Ask about this dossier:** « Demander à Amine » → Amine opens with **AO 11/2026** selected.
      `Quelle est la date limite de validité des offres de ce dossier ?` → tool **compute**: J120 **09/12/2026**.
      *(model)*
- [ ] **5.5 ★ Correct a fact:** same conversation: `Non, l'ouverture était le 12/08/2026, pas le 10/08.` → tool
      **correct_date**:
  - J60 → 12/10/2026 · J90 → 11/11/2026 · J120 − 45 → 27/10/2026 · J120 → **11/12/2026**;
  - the reply says what changed. *(model)*
- [ ] **5.6 Real time:** the second window, on AO 11/2026, shows the new dates within a second, without reloading.
      « Historique » records the correction, by whom, before → after, with the reason.
- [ ] **5.7 By hand:** « Dates de référence » → Corriger a date with a reason → échéances recomputed. « Prochaine
      étape » with a date in the future → refused.
- [ ] **5.8 Conversation kept:** close Amine, change tab, reopen → the same conversation with AO 11/2026 selected. Choose
      another dossier in « L'assistant voit » → its own conversation; back to AO 11/2026 → the first one returns (also
      after reloading the page).

## 6. Documents and drafts ★ [grille : Exploitation IA, Passation – vérification, Passation – analyse des offres]

AO 11/2026 › **Documents et brouillons**: the single place for the dossier's documents. Amine uses the same list
(« Documents » in his header).

- [ ] **6.1 Documents attendus à cette phase**, with their article and status (à produire, brouillon, validé).
- [ ] **6.2 Read a document:**
  - « Extraire les dates » on `pv_ouverture_ao11.docx` → a value to check: Ouverture des offres **10/08/2026**, with the
    quoted sentence and its page;
  - Confirmer, Corriger (with a reason), Refuser or Régénérer. Nothing is recorded before you click. *(model)*
- [ ] **6.3 A photographed PV (OCR):** dossier **DEMO OCR** › Documents › Joindre `data\fixtures\pv_ouverture_ao11.png`
      → Extraire les dates → the same value read from the image, marked provisional. *(model)*
- [ ] **6.4 ★ Criteria published vs applied:**
  - « Critères : publiés et appliqués », Cahier des charges `cahier_criteres.docx`, Rapport `rapport_evaluation.docx`
    → Comparer;
  - Prix 60 → **50** (modifié) · Qualité technique 40 (conforme) · **Proximité géographique 10 : critère ajouté après
    publication** (red row), each with both quotes and pages. *(model)*
- [ ] **6.5 Compare the offers:** Amine with `cahier_criteres`, `offre_1`, `offre_2`, `offre_3` selected:
      `Compare ces trois offres selon les critères du cahier des charges.` → tool **compare_offers**:
  - Soumissionnaire fictif 1 → **92,00** · 2 → **85,33** · 3 → **81,66**;
  - « classement proposé », never « attribué ». *(model)*
- [ ] **6.6 Check the pieces:** Amine with `dossier_consultation_incomplet.docx` selected:
      `Vérifie les pièces de ce dossier de consultation.` → tool **check_pieces**: CCAP and CCTP « manquant », each
      piece with art. 29 or art. 30. *(model)*
      More cases: `tests\ui\fixtures\dc_1…dc_5` (one missing piece each; dc_5's summary announces a CCAP that is
      absent).
- [ ] **6.7 The prorogation letter:**
  - open « Demande de prorogation » under Brouillons → the letter as it will print:
    - confirmed values underlined in green, values to check dashed in orange, a counter « N à vérifier »;
    - « PROJET À VALIDER »;
  - fill an orange field; ask Amine to fill another (`soumissionnaire` → he refuses to invent a name);
  - ask him to rewrite a paragraph (`Raccourcis ce paragraphe.`) → current and proposed text side by side; Accepter,
    Modifier, Refuser or Régénérer;
  - « Mentions obligatoires » → art. 54 and cautionnement provisoire « présente ».
- [ ] **6.8 Validate and send it yourself:**
  - **Valider** stays refused while a field is unconfirmed; once validated → Word or PDF without « PROJET À VALIDER »;
  - « Préparer le courriel d'accompagnement » → subject, body, recipients by role, the letter attached;
  - Valider le courriel → « Ouvrir dans ma messagerie » or « Télécharger (.eml) ». The app sends nothing.
- [ ] **6.9 Other letters:**
  - mise en demeure (art. 119): a delay under 10 days is refused;
  - motifs de rejet (art. 62): refused until a person has confirmed the signed evaluation report's date.

## 7. A marché in execution ★ [grille : Exécution]

- [ ] **7.1 Page:** Portefeuille › **M 04/2025** › **Exécution** › Lot 1 (Soumissionnaire fictif A). « Rien n'est encore
      saisi pour ce lot » with what the app already knows, dotted to show it is to be checked:
  - OS de commencement **≈ 08/03/2026** (signature 01/03/2026 + 7 j, internal hypothesis);
  - 200 j · 2 400 000 DT · pénalité 1 ‰ par jour plafonnée à 5 %.
- [ ] **7.2** « Vérifier et enregistrer » → Avancement physique **40** → Enregistrer:
  - délai écoulé **132,5 %**, écart **92,5 points**;
  - fin contractuelle **24/09/2026**, fin projetée **30/12/2027**, retard **462 j**;
  - pénalité indicative **120 000 DT** (plafond atteint);
  - risque **critique**;
  - proposed actions (projet de mise en demeure, planning de rattrapage, ordre de service), none executed. The values
    are saved for this lot and carry « Saisi par … le … ».
- [ ] **7.3 ★ The grid's question:** Amine (Nouvelle conversation):
      `Le marché est réalisé à 40 %, alors que 65 % du délai contractuel est écoulé. Analyse la situation.` →
      « Assistant suivi de l'exécution », tool **analyse**: écart **25 points**, projection, risk, actions. *(model)*
- [ ] **7.4** Same conversation: `Le délai est de 200 jours, commencé le 21/07/2026, montant 1 000 000 DT, pénalité 1 ‰ par
      jour plafonnée à 5 %.` → 130 j of 200 · retard **125 j** · pénalité **50 000 DT** (plafond) · risque **critique**.
      *(model)*
- [ ] **7.5** `Le décompte a été constaté le 10/11/2026. Quand doit-il être mandaté ?` → tool **execution_deadlines**:
      motifs **25/11/2026** (art. 102) · mandatement **10/12/2026** (art. 103). *(model)*

## 8. The Direction Générale ★ [grille : Direction Générale]

Sidebar, bottom → **DG**. Page **Tableau de bord**, view DG (same data, same KPIs as 1.1).

- [ ] **8.1 Priorities, one row per dossier:** six dossiers, each with all its reasons and owner:
  - filters: Offres expirées **1** · Prorogations à demander **4** · Évaluations en retard **2** · PV d'ouverture
    attendu **1**;
  - first rows AO 11/2026, AO 03/2026, AO 15/2026 (score 50).
- [ ] **8.2 ★ Synthèse pour la DG (.docx)** → the Word file: indicators, ranked dossiers with dates and days late, actions
      by reason.
- [ ] **8.3 Exécution du plan prévisionnel:** planned against launched procedures per month, with « Voir les chiffres »
      as a table. « Ouvrir le plan » → Plan annuel.
- [ ] **8.4 Simulate a meeting** (nothing changes in the data):
  - 20/12/2026 → AO 11/2026 expires first (J120 09/12/2026), prorogation to request today;
  - 15/01/2027 → AO 11, AO 10 (31/12/2026), AO 14 (04/01/2027), AO 15/2026 (07/01/2027);
  - « Enregistrer la simulation » → a dated Word document.
- [ ] **8.5 ★ Ask:** `Présente les marchés les plus critiques et prépare une synthèse pour la Direction Générale.` →
      « Assistant Direction Générale », tools **critical** and **dg_synthesis**: the same six dossiers, and a Word
      button. *(model)*
- [ ] **8.6** `Si la commission se réunit le 15/01/2027, quelles offres expirent avant ?` → tool **simulate**: the same
      four dossiers as 8.4. *(model)*

## 9. Resources

Page **Ressources**.

- [ ] **9.1 Bibliothèque:**
  - the decree's table of contents: TITRE II › Chapitre 3 › Section 1 › **Art. 54** → the article, its version and date
    d'effet, « Versions », « Source officielle »;
  - search `prorogation` or `صلوحية العروض` → the matching articles. « Revenir au sommaire ».
- [ ] **9.2 ★ Ask the law:** Amine: `Quelle est la durée de validité des offres ?` → tool **legal.answer**:
      60 jours from the day after the date limite, at most 120 (art. 54); the art. 54 chip opens the copied text.
      [grille : Qualité des réponses] *(model)*
- [ ] **9.3 Délais:** 19 rules, each with trigger, days, calendar or working days, category (réglementaire, contractuel,
      interne AFI) and source. Export to Word.
- [ ] **9.4 Veille:**
  - the sources (Présidence du Gouvernement, ONMP, lois.tn) with the last run, « aucune nouvelle publication
    détectée » when nothing changed;
  - ONMP read with « certificat expiré, empreinte vérifiée »;
  - « Lancer la veille maintenant » needs the venue's network;
  - also on this tab: « À ajouter à la bibliothèque » (proposals to accept or dismiss), and the questions to the ONMP
    and HAICOP.
- [ ] **9.5 Import (secondary):** « Importer le tracker Excel » → preview with orange flags. Do not commit during the demo.

## 10. Voice, language, theme, phone [grille : Reconnaissance vocale, Multilingue, Ergonomie]

- [ ] **10.1 Dictate:** Amine › « Dicter » → say `Prépare la lettre de prorogation pour l'AO 11 slash 2026` → the
      transcript fills the box, to check before sending (faster-whisper on CPU, procurement vocabulary).
- [ ] **10.2 Derja by voice:** `w ba3d chnowa el khatwa jeya fi nafs el marché ?` → next steps for the dossier in focus.
      « Écouter » reads the answer in standard Arabic, labelled « Lu en arabe standard ».
- [ ] **10.3 Listen and hands-free:**
  - « Écouter » on any answer reads it aloud; the browser's local voice is used because Piper is not installed on the
    server, and the app says so;
  - « Mains libres » chains: you speak, Amine answers aloud, then listens again.
- [ ] **10.4 Arabic:** **ع** → every page and Amine in Arabic, right to left. Known gap: a few reasons computed by the
      server stay in French.
- [ ] **10.5 Dark theme** (moon), kept after reload.
- [ ] **10.6 Phone** (F12 › 375 px): four tabs at the top (Accueil, Planification, Dossiers, Ressources), no page scrolls
      sideways, Amine fills the screen.
- [ ] **10.7 Connection lost:** stop the server (Ctrl+C) → « Hors ligne » with the time of the last data. Start it again
      (step 0.1 without `-Reset`) → « En direct » within seconds.

## 11. Closing, for the jury ★ [grille : Pertinence des choix, Extensibilité]

- **Architecture:**
  - deadlines, thresholds, scores and penalties are computed by code from the decree's rules;
  - the model handles language and documents only, and every figure it states comes from a tool;
  - the legal library is copied from the official text, and Amine cites only articles that exist in it;
  - every model runs on the team's own GPU over Tailscale; no AFI data leaves the building.
- **A new assistant:** one entry in the registry (scope, tools, modèles), as the recrutement and foncier stubs show.
- **People decide:**
  - nothing is sent, signed, attributed or validated by the app;
  - every confirmation, correction and decision is in the dossier's history.

## 12. Afterwards

- [ ] Step 0.1 again (`-Reset`): it removes the new dossier, the 2027 plan, the decisions, documents and conversations.
- [ ] Close the PowerShell window that holds the key.

---

## The 6-minute jury cut (★)

| Time | Step | Grid line |
|---|---|---|
| 0:00 | 1.1–1.3: workload, one task list, Amine's six drafts, Écarter with a reason | Ergonomie |
| 0:45 | 3.1–3.4: 50 ordinateurs, the amount asked for, the answer, « ce même marché », the table | Intention, Passation – préparation, Compréhension, Adaptation |
| 2:00 | 2.4: the same need in derja or arabizi (or by voice, 10.2) | Multilingue, Reconnaissance vocale |
| 2:30 | 5.4–5.6: AO 11/2026, the J120, the corrected opening date, the second screen updates | Fluidité |
| 3:15 | 6.4: « critère ajouté après publication » in red | Exploitation IA, Passation – vérification |
| 3:45 | 7.3: 40 % done at 65 % of the delay | Exécution |
| 4:15 | 8.1–8.2: DG priorities and the Word synthesis | Direction Générale |
| 4:45 | 2.3: « 2x + 5 = 15 » refused | Périmètre métier |
| 5:00 | 11: architecture, a new assistant in one registry entry, people decide | Pertinence des choix, Extensibilité |

## If something fails on stage

| Symptom | What to do |
|---|---|
| Amine says « GPU occupé » or « Le modèle local ne répond pas » | It is the typed « agent indisponible » result (story 100). Show that the pages still work: calculations, documents and drafts. Then play the recorded video. |
| The first answer takes about a minute | Nothing was loaded on the GPU: the first call loads `gemma4-31b`. Ask the next question once it answers. |
| « Dicter » gives an error | faster-whisper runs on mohamed-pc over SSH (`AFI_REMOTE_SSH`); type the question instead. |
| « Écouter » is silent | The browser has no voice for that language; the text answer is complete. |
| No drafts in 1.2 | The server started before 7:30: click « Lancer la tournée d'Amine ». |
| Veille « injoignable » | The venue network blocks the portals; show the last stored run. |

## Who owns a failure

Pages, rules and calculations (`prepare`, `analyse`, `critical`, `simulate`, plan, Word exports, dashboard): workstream A.
Amine's wording, routing, documents, extraction, drafts, mails and voice: workstream B.
