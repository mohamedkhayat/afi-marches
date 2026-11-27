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
