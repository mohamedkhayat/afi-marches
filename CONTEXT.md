# AFI public procurement

The language of the AFI's procurement follow-up: how a need in the annual plan becomes a procedure, then one or more contracts, until final settlement.

## Language

**Dossier**:
Everything about one procurement procedure, from its annual-plan entry to the final settlement of every contract it produced. Identified by the procedure reference (AO 11/2025, C-07/2026).
_Avoid_: Projet, affaire

**Procédure**:
The competitive phase of a dossier: publication, bid opening, evaluation, award. An appel d'offres (AO) or a consultation (C).
_Avoid_: Marché (when meaning the procedure)

**Lot**:
A separately awarded part of a procedure. Each lot ends in its own contract and carries its own execution deadlines.

**Marché**:
The signed contract for one lot (or for the whole procedure when it has no lots). Identified as M-xx/yyyy.
_Avoid_: Contrat, using "marché" for the procedure

**Date de référence**:
A dated event in a dossier (bid opening, DG note, decompte receipt) from which the rules engine computes deadlines. It always carries its source document, and staff confirm it in the app; the Excel tracker is only imported once.
_Avoid_: Date saisie, date Excel

**Échéance provisoire**:
A deadline computed from a date de référence nobody has confirmed yet. It still raises alerts, marked "provisoire", and becomes a normal échéance once the date is confirmed.

**Chargé**:
The staff member who owns a dossier. Copied on every alert in it.
_Avoid_: Responsable, gestionnaire

**Escalade**:
The single step where an alert still open on its due date is also sent to the chef du service des marchés. Overdue alerts then show in the DG's late count.

**Modèle**:
An AFI document template (prorogation letter, convocation, PV). It fixes the document's language, whatever language the interface is in.
_Avoid_: Template, gabarit

**Pénalité indicative**:
A late-delivery penalty computed by the rules engine from the marché's own CCAP clause (rate, cap, base), extracted by the agent and confirmed by the chargé. Never applied automatically.
_Avoid_: Pénalité calculée, pénalité due

**Ordre de service**:
A dated order starting, stopping or resuming work on a marché. Each one is a date de référence that moves the contractual end date.
_Avoid_: OS (in writing), ordre

**Relance**:
A new procedure launched after an unsuccessful (infructueux) one, for the same need. It is a new dossier linked to the earlier one.

**Rappel**:
A reminder sent to the people who owe a step (for example the commission d'évaluation whose report is late). Not a relance, which is a new procedure.
_Avoid_: Relance (for a reminder)

**Amine**:
The name of the AFI's procurement agent, in the app and in conversation. He proposes; a person decides.
_Avoid_: le bot, l'IA (in the interface)

**Plan prévisionnel**:
The AFI's annual plan of procedures for one year (art. 8), in two parts: appels d'offres and consultations. Published before any of its procedures starts.
_Avoid_: Plan annuel (in writing), programme

**Ligne du plan**:
One planned procedure in the plan prévisionnel: objet, estimated cost, mode, financing and nine planned jalons. It becomes a dossier when the procedure starts.
_Avoid_: Projet

**Révision du plan**:
A numbered, validated version of the plan prévisionnel that adds, changes or cancels lignes. The imported plan is révision 0. A procedure in a revised line waits 7 days after the révision is published (art. 12).
_Avoid_: Mise à jour, tahyin (in writing)

**Jalon**:
A planned date on a ligne du plan (cahier des charges ready, publication, opening, evaluation, award, signature, commencement…). Compared with the dossier's real dates de référence.
_Avoid_: Milestone, étape (for a planned date)

**Alarme**:
An alert delivered to a person on a canal at a set level before or after its échéance (J−7, J−3, J0, J+1). An internal reminder to AFI staff, never a notification of a marché.
_Avoid_: Notification

**Canal**:
How an alarme reaches a person: in the app, by e-mail or by SMS.

**Catalogue des documents**:
The list of every document and mail the AFI produces along the cycle, each with its phase, legal basis, TUNEPS screen and modèle.

**Courriel**:
A mail or letter Amine drafts for a dossier (convocation, demande de prorogation, demande de pièces manquantes…). A person validates it and sends it from their own mailbox.
_Avoid_: Notification, envoi

