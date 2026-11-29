# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Prototypes: static HTML/CSS with fake data. Real app: FastAPI + SQLAlchemy (SQLite for the demo, MariaDB-compatible), plain-Python rules engine for deadlines, local models via llama-swap on a home RTX 5090 reached over Tailscale. Front end: React 18 + Vite in `web/`, built into `afi/static/` and served by FastAPI (decided 28/11/2026).

## Users

Primary: procurement staff in the AFI's Service des marchés. They handle tender files day to day, follow legal and internal deadlines, prepare documents for commissions and chase late steps. Secondary: the Direction Générale, which reads status, delays and alerts across all tenders. Other users named by the spec: commission secretariats, the technical direction (execution follow-up), the finance direction (payments, guarantees), and a legal administrator who maintains the rule and text library.

## Product Purpose

An internal AI agent that follows each public procurement at the AFI (Agence Foncière Industrielle, Tunisia) from the annual plan to final settlement. It works out every deadline with a deterministic rules engine, warns the right person before a deadline passes, answers legal questions with the exact article of decree 2014-1039 (as amended by 2018-416), and drafts documents for human validation. Success: no missed deadline goes unnoticed, every legal answer is sourced, and staff spend their time validating rather than typing.

## Positioning

Runs entirely on local hardware, so confidential bids and prices never leave the AFI. Dates come from rules, not from the language model, and every alert shows its source and calculation. The agent prepares; people decide.

## Operating Context

Hackathon build (ESPRIT, 28–29 Nov 2026), judged by an AFI jury. Today the work lives in an Excel tracker (`as .xlsx`) and an annual plan spreadsheet, with TUNEPS for e-procurement. Key artefacts: tender files (AO/consultations), commission minutes (PV), evaluation reports, service orders, payment statements (décomptes), guarantees. Offer validity deadlines J60/J90/J120 are tracked from bid opening.

## Capabilities and Constraints

- Interface in Arabic (right-to-left) and French; the agent understands Tunisian dialect.
- Never awards, eliminates, signs, notifies, pays or releases a guarantee; these actions are locked behind a human with the right role.
- Deadlines carry a category: regulatory, internal AFI, contractual, or indicative. An internal deadline is never called legal.
- Every generated document is a draft marked "projet à valider" until validated.
- Everything is logged for audit.
- App shape (decided): portfolio as the home page, the tender dossier as the core page, and the agent docked in the dossier. The agent sees what the user reads or selects, proposes edits the user accepts, refuses, modifies or regenerates, takes uploads and dossier documents as context, and accepts dictation. Undecided: React or htmx for the front end.

## Brand Commitments

AFI Charte Graphique (2023): logo of overlapping half-circle arcs in yellow #FFED00, orange #E94E1B, burnt orange #CE651B, green #008D36, cyan #04B4E3 / #2C89AA, blue #0A6FA9 and navy #17598B, with neutral tints (#E6E8F0, #D4DFE4, #E3ECD6, #E0CBBD). Latin type: Arial. Arabic titles: Monotype Koufi Bold. Source: `Chatbot Dalila/Dalila use case 1/Charte Graphique AFI.pdf` and `LOGO AFI.pdf`.

## Evidence on Hand

Real AFI tracker data: AO 01, 02 and 03/2025 about 60 days past J120 and still awaiting contract signature; AO 11 and 12 under evaluation for 89 and 75 days against a 15-day internal target. Supplier names and amounts in those files are confidential and must not appear in public material.

## Product Principles

- The agent does the typing; the human does the deciding.
- Every date, number and legal claim can be traced to its source in one click.
- Reviewing must be faster than doing it by hand, or nobody will review.
- Say "I don't know" rather than guess.
