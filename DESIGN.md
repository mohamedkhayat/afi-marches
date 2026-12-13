---
name: AFI Marchés
description: Procurement follow-up for the Agence Foncière Industrielle, built as a shadcn/ui admin app in the AFI charte.
colors:
  primary: "#17598B"
  primary-dark: "#2A73AD"
  ring: "#0A6FA9"
  ring-dark: "#62B4EA"
  background: "#F3F6F9"
  background-dark: "#07131D"
  card: "#FFFFFF"
  card-dark: "#0D1E2C"
  foreground: "#0F2A40"
  foreground-dark: "#E3ECF2"
  muted: "#EEF3F6"
  muted-foreground: "#576D7E"
  accent: "#E7F0F7"
  accent-foreground: "#0F3F66"
  border: "#DCE5EB"
  input: "#CFDBE3"
  destructive: "#B8360C"
  sidebar: "#0D2436"
  sidebar-dark: "#050E16"
  sidebar-foreground: "#C3D2DE"
  sidebar-accent: "#17344A"
  late: "#FCE2D7"
  late-line: "#E94E1B"
  late-fg: "#AE370E"
  soon: "#FFF3AE"
  soon-line: "#C29E00"
  soon-fg: "#715800"
  ok: "#E2EFD9"
  ok-line: "#2F8A4F"
  ok-fg: "#00702B"
  wait: "#EAF0F4"
  wait-line: "#8A9FAF"
  wait-fg: "#4A5F70"
  info: "#E7F0F7"
  info-line: "#0A6FA9"
  info-fg: "#0F5A8A"
  chart-1: "#17598B"
  chart-2: "#1AA3CF"
  chart-3: "#E94E1B"
  chart-4: "#2F8A4F"
  chart-5: "#D9A400"
  chart-6: "#8A9FAF"
typography:
  page-title:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  kpi:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: "tnum"
  card-title:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  small:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
  pill:
    fontFamily: "IBM Plex Sans Variable, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "11.5px"
    fontWeight: 500
    lineHeight: 1
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "9999px"
spacing:
  page-x: "24px"
  page-x-mobile: "16px"
  section-gap: "16px"
  card-padding: "20px"
  sidebar-width: "15.5rem"
  amine-width: "440px"
components:
  button-default:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "36px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "{spacing.card-padding}"
  sidebar:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.sidebar-foreground}"
    width: "{spacing.sidebar-width}"
  pill:
    rounded: "{rounded.pill}"
    height: "20px"
    padding: "0 8px"
    typography: "{typography.pill}"
  amine-panel:
    backgroundColor: "{colors.card}"
    width: "{spacing.amine-width}"
---

# Design System: AFI Marchés

## Overview

**North star: a serious back-office tool in the AFI charte.** Staff in the Service des marchés open it every morning to see what is late, what is due this week and what to send to the commission. The interface is a standard shadcn/ui admin app (sidebar, page header, cards, data tables, charts) so nothing about it needs learning. The AFI identity lives in the details: the navy sidebar, the charte orange kept for "late", the cadastral state tints, and one drafting convention borrowed from a plan de lotissement: **late is hatched, provisional is dashed, confirmed is solid**.

Density is that of an office tool: 14px body, tabular figures everywhere, 32–36px controls, hairline-divided tables. Bilingual French and Arabic with full right-to-left mirroring; light and dark themes.

**Stack:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), shadcn/ui (new-york, JS, `radix-ui` unified package), lucide-react icons, TanStack Table v8, Recharts 3 through the shadcn `chart` wrapper, cmdk (command palette), sonner (toasts). Fonts are self-hosted with `@fontsource`. Tokens live in `web/src/index.css`; shadcn primitives in `web/src/components/ui/` are stock apart from import paths.

**Key characteristics:**
- One shell for every page: sidebar, sticky header with breadcrumbs, page header, then cards.
- State has its own vocabulary (tint, line, fg) separate from shadcn's semantic colours.
- Late = 45° hatching on the late tint (`hatch-late`); provisional = dashed border; internal AFI deadline = orange outline, never the navy of a regulatory deadline.
- The assistant, Amine, is a non-modal side panel: the page stays usable beside it.

## Colors

Every colour is a CSS variable in `:root` and `.dark`, mapped to Tailwind with `@theme inline` (so `bg-late`, `text-ok-fg`, `border-soon-line`, `fill-chart-3` all exist).

### shadcn semantic set
- **primary** (charte navy `#17598B`; `#2A73AD` dark): default buttons, active tabs, today's date, focus of selection.
- **ring** (charte blue `#0A6FA9`): focus rings and links.
- **background / card / popover**: cool paper ground `#F3F6F9` with white cards; dark is a navy stack (`#07131D` ground, `#0D1E2C` cards).
- **muted / muted-foreground**: table headers, secondary text, empty states. Muted foreground passes AA on card in both themes.
- **accent**: hover and selected rows (navy wash).
- **destructive**: the charte orange darkened (`#B8360C`) for irreversible actions only.
- **sidebar set**: a deep navy sidebar in both themes (`#0D2436`, `#050E16` dark) with white active text and an orange active bar.

### State set (the product's own vocabulary)
Each state has three tokens: **tint** (fill), **line** (edge, dot, chart mark), **fg** (text on the tint or on card).

| State | Meaning | tint / line / fg (light) |
|---|---|---|
| late | deadline passed | `#FCE2D7` / `#E94E1B` / `#AE370E` |
| soon | due within 7–14 days | `#FFF3AE` / `#C29E00` / `#715800` |
| ok | on time, done | `#E2EFD9` / `#2F8A4F` / `#00702B` |
| wait | programmed, not started | `#EAF0F4` / `#8A9FAF` / `#4A5F70` |
| info | neutral information | `#E7F0F7` / `#0A6FA9` / `#0F5A8A` |

### Charts
`chart-1..6`: navy, cyan, orange, green, ochre, grey. Charts that show state use the state lines instead (late bars are `late-line`, on-time bars `ok-line`), so a colour means the same thing in a chart as in a table.

### Named rules
**Text-safe sibling.** Small coloured text always uses the `-fg` token, never the line colour.
**Orange means late.** The charte orange is never decoration: it marks late, internal AFI deadlines and the active nav item.
**Charte brights are ink.** Raw charte yellow and green appear only in the logo; large areas use the pale tints.

## Typography

**IBM Plex Sans Variable** with **IBM Plex Sans Arabic** (400–700) chained in one stack, so mixed FR/AR runs share a family. Self-hosted; no Google Fonts request. Tabular figures are on for the whole body (`font-variant-numeric: tabular-nums`), plus a `num` utility for clarity in markup.

This deviates from the charte (Arial, Monotype Koufi for Arabic titles) on purpose: Plex gives a matched Latin/Arabic pair with real tabular figures.

### Hierarchy
- **Page title** (600, 24px, -0.02em): one per page, in `PageHeader`.
- **KPI figure** (600, 30px): dashboard and portfolio cards.
- **Card title** (600, 15px): every `Section`.
- **Body** (400, 14px; 13–13.5px in tables and lists).
- **Small** (12.5px, muted): card descriptions, table meta, chart axes (11–12px).
- **Pill** (500, 11.5px): state and category pills.
No uppercase kickers. Arabic never gets letter-spacing or forced case.

## Layout

- **Shell** (`App.jsx`): `SidebarProvider` (15.5rem; icon-collapsible; off-canvas sheet on mobile) + `SidebarInset` with a sticky `SiteHeader` (sidebar trigger, breadcrumbs, Ctrl K search, live badge, notifications bell, Amine button). When Amine is open on screens ≥ 1280px the inset gains `xl:me-[440px]` so nothing is covered.
- **Sidebar groups:** Pilotage (Tableau de bord, Portefeuille with the late count, Échéancier), Planification (Plan annuel, Préparer un marché), Ressources (Bibliothèque, Délais, Veille), Administration (Alarmes et canaux, Import). Footer: Amine (Ctrl J) and the user menu (role chargé / DG, theme, language).
- **Page:** `PageHeader` (title, one-line description, actions on the end side), then a filter row, then cards on a 16px gap. Pages are 24px from the edges, 16px under 640px.
- **Grids:** KPI rows are 2 → 3 → 5 columns. Detail pages use `grid-cols-1 lg:grid-cols-[1fr_20rem]` style templates; every multi-column grid starts from `grid-cols-1` so nothing overflows at 400px.
- **RTL:** logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`); the sidebar moves to the right; directional icons get `rtl:rotate-180`. `Direction.Provider` tells Radix the direction.
- **Routing:** hash routes (`#tableau`, `#portefeuille/table`, `#dossier/11/suivi`, `#echeances`, `#planification/plan`, `#ressources/bibliotheque`, `#administration`); old routes redirect.

## Elevation

Flat. Cards sit on a 1px border with no shadow (`shadow-none` on page cards). Only things that float cast `--shadow-float`: popovers, menus, the command palette, toasts, sheets and the Amine panel.

## Shapes

`--radius` is 10px; cards are 14px (`rounded-xl`), controls 8px, pills fully round. The state swatch is a 14×10 rectangle with 2px corners, the one deliberately drawn object; the portfolio treemap cells are square.

## Components

### Status vocabulary (`components/status.jsx`)
- **Swatch:** 14×10 rectangle in the drafting convention (hatched late, tinted soon/ok/wait, dashed provisional). It is the legend, the list marker and the calendar marker.
- **Pill:** 20px pill in the state tint with its fg text and a 40% line border; `dashed` for provisional.
- **RelDays:** "dans 3 j" / "il y a 12 j" coloured by state.
- **CatBadge:** deadline category. Réglementaire and contractuel are navy-outlined; **interne is orange-outlined**; indicatif is dashed grey.
- **PhaseBadge / StateBadge:** dossier phase and state.

### Page parts (`components/page.jsx`)
`PageHeader`, `Section` (a shadcn Card with title, description, action; `flush` for tables), `Empty` (icon, one line on why it is empty), `ErrorAlert`, `Loading` (skeletons), `Fact` (label over value).

### Data table (Portefeuille)
TanStack Table: global search that ignores spaces and slashes ("ao11/2026"), state legend chips that filter, faceted Phase and Category filters, a column toggle, sortable headers, 15 rows per page with a numbered pager. Rows open the dossier. The same data also shows as a **kanban by phase** and a **Carte**: a Recharts treemap where each dossier's area is its amount, grouped by phase, late cells hatched.

### Charts
shadcn `ChartContainer` + Recharts: grouped bars (plan vs launched per month, zero-filled), donut (dossiers by phase), stacked bars (deadlines per week by category), budget bars. Axes 11–12px muted, no gridline noise beyond horizontal hairlines, tooltips in the popover style.

### Dossier page
Header with ref, badges and facts; an 8-step **procedure track** (done solid navy, current late hatched orange, future dashed, estimated dates prefixed "≈" with a tooltip). Tabs: Suivi, Documents, Exécution, Historique. Deadlines are collapsible rows that unfold their calculation (rule, start date, days, source article).

### Échéancier
Grouped list (overdue first, then by week) or a 6-week month calendar; items are pills in the state convention, dashed when provisional.

### Amine (`components/amine.jsx`)
A fixed 440px panel on the inline-end side, non-modal, opened by the header button, the sidebar or Ctrl J; Esc closes. The command palette's "Demander à Amine : « … »" sends the query into it. Its inner chat (`Chat.jsx`), Documents and Exécution tabs and the draft studio still render their pre-shadcn markup under a `.legacy` wrapper (`src/legacy.css`, generated by `scripts/legacy-css.mjs` from the old stylesheets, with old variables aliased to the new tokens).

### État d'Amine (`components/health.jsx`)
On the dashboard and Administration: « Tout fonctionne » / « N points à vérifier » / « Une partie ne fonctionne plus », checked every minute from `/api/sante` (the assistant's model, late and close deadlines, alarm channels and failed alarms, the morning sweep, the veille, including a changed site certificate to be checked by a person). Each alert is one sentence with one button to the page that fixes it. The same card as Dalila's agent de l'AFI.

### Modèles (`#administration/modeles`)
The shared `models-panel.jsx`: the active model server and the model for each role (principal, juge, OCR), « Essayer », and the servers with « Tester / Utiliser / Modifier / Retirer ». Only local, private or Tailscale addresses are accepted (bids never leave the AFI); keys are kept on the server outside the repository and never shown again. The page names no host itself: the presets come from the server.

### Overlays
Command palette (Ctrl K: dossiers, decree articles, pages, theme, language), notifications popover (Tous / En retard / À venir, confirm a provisional date), sheets for edits (contacts, add a text), sonner toasts for results.

## Motion

Only what explains a change: sidebar collapse, the inset making room for Amine (200ms margin transition), popover and sheet enter/exit from `tw-animate-css`, chart entry animations. All respect `prefers-reduced-motion`.

## Do's and Don'ts

### Do
- Use stock shadcn components; style with tokens, not one-off hex values.
- Draw state with the swatch/pill vocabulary: hatch late, dash provisional.
- Keep an internal AFI deadline orange-outlined and a regulatory one navy.
- Start every grid at `grid-cols-1`; check 400px, Arabic and dark before calling a page done.
- Give every empty list one line saying why it is empty and what fills it.

### Don't
- Don't use orange for anything that is not late, internal, or the active nav marker.
- Don't add shadows to page cards; only floating layers lift.
- Don't use physical `left/right` utilities; use logical ones.
- Don't write new code against `.legacy` classes; rebuild the component with shadcn instead, then drop its legacy CSS.
