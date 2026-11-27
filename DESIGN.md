---
name: AFI Marchés
description: Procurement follow-up for the Agence Foncière Industrielle, drawn as a plan de lotissement.
colors:
  charte-navy: "#17598B"
  navy-deep: "#0F3F66"
  charte-blue: "#0A6FA9"
  charte-orange: "#E94E1B"
  charte-green: "#008D36"
  charte-yellow: "#FFED00"
  title-ink: "#0F2A40"
  ink-secondary: "#435869"
  ink-tertiary: "#586E7F"
  plan-white: "#FCFDFE"
  paper: "#F5F8FA"
  surface: "#FFFFFF"
  sunk: "#EFF3F6"
  line: "#D2DDE5"
  hairline: "#E4EBF0"
  plan-grid: "#EEF3F6"
  road: "#E6ECF0"
  accent-wash: "#E7F0F7"
  late-tint: "#FCE2D7"
  late-text: "#AE370E"
  soon-tint: "#FFF3AE"
  soon-line: "#C29E00"
  soon-text: "#715800"
  ok-tint: "#E2EFD9"
  ok-line: "#2F8A4F"
  ok-text: "#00702B"
  wait-tint: "#EAF0F4"
  wait-line: "#8A9FAF"
  wait-text: "#4A5F70"
  sheet-ink: "#1A2B38"
  draft-band: "#FDF1EC"
  draft-band-text: "#9E3209"
  navy-field-dark: "#091723"
  plan-dark: "#0C1E2C"
  surface-dark: "#10283A"
  bar-dark: "#06121C"
  ink-dark: "#E3ECF2"
  line-dark: "#26445D"
  navy-line-dark: "#6AAEE3"
  primary-dark: "#2A73AD"
  late-line-dark: "#F2733F"
  sheet-dark: "#F4F6F8"
typography:
  display:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "36px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  figure:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  letter:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.75
  label:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Arabic, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.03em"
rounded:
  drawn: "0px"
  sheet: "3px"
  sm: "6px"
  md: "7px"
  lg: "8px"
  xl: "10px"
  pill: "99px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "16px"
  xl: "24px"
  road: "16px"
  plan-grid: "24px"
  sheet-x: "64px"
components:
  button-primary:
    backgroundColor: "{colors.charte-navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "0 13px"
    height: "34px"
  button-primary-hover:
    backgroundColor: "{colors.navy-deep}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.title-ink}"
    rounded: "{rounded.md}"
    padding: "0 13px"
    height: "34px"
  button-secondary-hover:
    backgroundColor: "{colors.sunk}"
  button-sm:
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "28px"
  top-bar:
    backgroundColor: "{colors.title-ink}"
    textColor: "{colors.surface}"
    height: "56px"
    padding: "0 20px"
  cartouche:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.title-ink}"
    rounded: "{rounded.drawn}"
    padding: "12px 16px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  tag:
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
    padding: "1px 7px"
    typography: "{typography.label}"
  letter-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.sheet-ink}"
    rounded: "{rounded.sheet}"
    padding: "48px 64px 56px"
    width: "760px"
    typography: "{typography.letter}"
  draft-band:
    backgroundColor: "{colors.draft-band}"
    textColor: "{colors.draft-band-text}"
    padding: "9px 64px"
  edit-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  agent-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
---

# Design System: AFI Marchés

## Overview

**Creative North Star: "Plan de lotissement"**

The AFI sells serviced industrial land, so its procurement portfolio is drawn the way the agency draws a subdivision: phase zones are parcels of ground separated by roads, each dossier is a numbered lot whose area grows with its amount inside its phase, and state is carried by the drafting convention itself. Fine navy linework sits on a cool plan-white ground ruled with a faint 24px grid; the tints are flat cadastral washes, never gradients. A north arrow anchors the plan. The dossier header reuses the same drawing as a title-block cartouche, so opening a lot feels like pulling its sheet from the plan chest.

Density is that of a working office tool, not a showcase: 14px body text, tabular figures everywhere, 34px controls, tight hairline-divided grids. The world supplies type, palette, density and one signature move; ordinary controls (buttons, segmented toggles, tables, text fields) stay standard and quiet. Light mode is a plan on white paper; dark mode is the same plan on a deep navy field, with the letter sheet staying paper-white so that a document always reads as a document.

The interface is bilingual French and Arabic with full right-to-left mirroring through logical properties; the plan geometry mirrors inside each zone, while a French letter body stays left-to-right in either interface language.

**Key Characteristics:**
- Drafting conventions encode state: hatched = late, dashed = provisional, solid = confirmed, heavy navy box = selected.
- Two line weights do the structural work: 2px navy for zone boundaries and cartouche frames, 1px for lot edges and dividers.
- Flat cadastral tints drawn from the AFI charte, each with a darker text-safe sibling for small type.
- IBM Plex Sans + IBM Plex Sans Arabic with tabular figures throughout.
- Square drawn objects (plan, lots, cartouche); softly rounded controls and panels (6–10px).
- Navy top bar, cool plan-white ground, white letter sheet in both themes.

## Colors

The palette is the AFI charte graphique, applied as a cadastral plan's limited set of flat tints plus navy linework, with darker text-safe variants wherever a state colour carries small text.

### Primary
- **Charte Navy** (charte-navy): the drafting ink. Zone boundaries, cartouche frames, the selection box, phase names on the plan, the primary button, completed steps on the procedure track. In dark mode the line role lifts to a light plan blue (navy-line-dark) while the primary button fill stays a mid navy (primary-dark) so white text keeps contrast.
- **Deep Navy** (navy-deep): primary button hover in light mode.
- **Charte Blue** (charte-blue): links, focus rings, search hits on the plan, live context pills, the drop-zone outline. Interactive, never decorative.

### Secondary
- **Charte Orange** (charte-orange): the "late" line colour and the "to verify" signal. Lot edges and hatching of overdue lots, the dashed border of unverified value chips, the current-overdue step on the procedure track, the recording indicator. Small orange text always uses Late Text (late-text), never the raw charte orange.
- **Charte Green** (charte-green): appears in the brand mark; its working role is carried by OK Line (ok-line) and OK Text (ok-text) for "within deadline" lots and verified-source chip underlines.
- **Charte Yellow** (charte-yellow): brand mark only. The "due within 14 days" state uses the softer Soon Tint (soon-tint) with Soon Line (soon-line) edges and Soon Text (soon-text) for type.

### Neutral
- **Plan White** (plan-white): the drawing ground inside the plan box and zones.
- **Paper** (paper): the page ground behind panels.
- **Surface** (surface): panels, cartouches, tables, cards.
- **Sunk** (sunk): hover fills, inset strips (agent context, edit-card header), blockquotes.
- **Title Ink** (title-ink): body text and the top bar fill.
- **Ink Secondary / Tertiary** (ink-secondary, ink-tertiary): supporting text and field labels; both pass AA on surface.
- **Line / Hairline** (line, hairline): 1px structural dividers and the finer dividers inside grids.
- **Plan Grid** (plan-grid): the 24px graph-paper ruling behind the plan.
- **Road** (road): the ground between zones, with a dashed white centre line.
- **Wait Tint / Line / Text** (wait-tint, wait-line, wait-text): "programmed" lots, grey-blue cadastral wash.
- **Sheet Ink** (sheet-ink): letter text; the sheet keeps fixed paper colours in both themes.
- **Navy Field** (navy-field-dark, plan-dark, surface-dark, bar-dark): the dark-theme ground stack.

### Named Rules
**The Text-Safe Sibling Rule.** Every state has three tokens: tint (fill), line (edge), text (type). Small text never sits in the line or charte colour; it uses the text token.

**The Sheet Stays Paper Rule.** The letter sheet is white in light mode and an off-white (sheet-dark) in dark mode, with its own fixed ink. Documents never invert.

**The Charte Brights Are Ink, Not Paint Rule.** Charte yellow and pure green fill only the brand mark. Large areas use the pale cadastral tints.

## Typography

**Body Font:** IBM Plex Sans (with Arial, sans-serif)
**Arabic Font:** IBM Plex Sans Arabic, chained in the same stack so mixed FR/AR runs share one family.

**Character:** A plain engineering grotesque that reads like annotation on a technical drawing; one family at four weights (400–700), with tabular figures on by default so amounts and dates align in columns and cartouches.

This is a deliberate deviation from the AFI charte, which specifies Arial for Latin and Monotype Koufi Bold for Arabic titles. Plex was chosen for a matched Latin/Arabic pair with true tabular figures; Arial stays as the fallback. Revisit if the AFI requires strict charte compliance.

### Hierarchy
- **Display** (600, 34–36px, line-height 1, -0.025em): the dossier reference in a cartouche (AO 11/2025). One per view.
- **Figure** (600, 26px, 1.15, -0.02em): cartouche counts and totals; units follow in 13px tertiary ink.
- **Headline** (600, 20px, 1.2): the portfolio cartouche title.
- **Title** (600, 15–17px): panel heads, agent header, side list heading.
- **Body** (400, 14px, 1.5; 13–13.5px in dense lists and the agent): all running UI text.
- **Letter** (400, 14.5px, 1.75, max 760px sheet): the drafted administrative letter.
- **Label** (500–600, 12px, +0.03–0.04em, uppercase in French): cartouche field names, table headers, panel section heads. Letter-spacing resets to 0 and case is not forced in Arabic.
- **Plan annotation** (600, 12–15px for lot refs; 500, 11.5px for amounts): SVG text inside lots, scaled to the lot size; refs rotate 90° in tall narrow lots.

### Named Rules
**The Tabular Rule.** Figures are tabular everywhere (font-variant-numeric: tabular-nums on body). Every amount, date and count must align.

**The Title-Block Label Rule.** Uppercase spaced labels exist only as field names in a title block or table header, directly naming the value beside or below them. They never float above a headline as a kicker.

## Layout

The portfolio is a two-column grid: the plan column fills the remaining width and a 392px "À traiter" side list sits at the inline end (340px below 1180px; stacked below 900px). The dossier is three columns, a 232px document rail, the working sheet, and a 400px docked agent (rail drops at 1360px; everything stacks at 1080px, where the agent becomes a 640px-tall in-flow panel). Execution and import views use a main column plus a 360–380px side column.

Spacing runs on 4–6px internal gaps, 10–16px component padding and 16px between panels, with 20–24px page gutters (16px under 640px). The plan uses fixed drawing constants: 18px plate margin, 16px roads between zones, a 30px zone header strip, 6px inset inside a zone and 2.5px gutters between lots. Lot area is the amount raised to 0.62 (squarified within each phase), so small dossiers stay clickable. Under 600px plan width the zones stack vertically and the roads run horizontally.

Breakpoints observed: 1360, 1320, 1180, 1080, 900, 640px. Verified from 400px to 1920px. At 640px the top bar wraps, navigation becomes a horizontally scrolling row with an underline marker, cartouche fields go two-up, and the letter sheet padding drops to 28/22px.

RTL is done with logical properties (inset-inline, border-inline-start, margin-inline) throughout; directional icons flip with scaleX(-1); the plan mirrors zone order and lot positions.

## Elevation & Depth

The system is flat. Depth comes from drafting means: line weight, the 2px navy frame, inset double rules on cartouches, the sunk tint and the plan's grid ground. Two shadows exist and both are functional.

### Shadow Vocabulary
- **Pressed segment** (`box-shadow: 0 1px 2px rgba(15,42,64,.06)`): the active button inside a segmented toggle.
- **Floating** (`box-shadow: 0 1px 2px rgba(15,42,64,.05), 0 10px 30px -8px rgba(15,42,64,.14)`): things that sit above the page: the letter sheet, tooltips, popovers, pickers, toasts. Dark mode deepens it to `0 1px 2px rgba(0,0,0,.3), 0 12px 32px -8px rgba(0,0,0,.5)`.
- **Title-block double rule** (`box-shadow: inset 0 0 0 3px surface, inset 0 0 0 4px hairline`): not elevation; the inner rule of a cartouche frame.

### Named Rules
**The Paper Lifts, Panels Don't Rule.** Only the document sheet and transient overlays cast a shadow. Panels, cartouches and the plan sit flat on their 1px line.

## Shapes

Two shape families. Drawn objects are square: the plan box, zones, lots, the selection box, cartouches, the key-value grid and procedure-track markers have 0 radius, because they are parts of a technical drawing. Interactive and container chrome is softly rounded: 6px small buttons and list rows, 7px buttons and fields, 8px panels and edit cards, 10px the agent panel and popovers, a full pill for tags. The letter sheet takes a barely-there 3px.

Stroke style is semantic and shared across components: solid = confirmed, dashed = provisional or to verify (lot edges 5/3.5 dash, procedure-track future steps, unverified chips, the doubtful import mapping, the draft band rule, the "fictitious data" badge), 45° hatching = late (plan lots, legend swatches, the current overdue step). Line weight is hierarchy: 2px for zone boundaries and frames, 1px for lot edges and dividers, 1.5px for late lot edges and dashed markers, 3px navy for selection.

## Components

### Buttons
Standard and quiet; the world does not restyle them.
- **Shape:** gently rounded (7px), 34px tall; small variant 28px with 6px radius.
- **Primary:** charte navy fill, white text, 500 weight 13.5px, 0 13px padding. Hover moves to deep navy (light) or a lifted navy (dark).
- **Secondary:** surface fill with a 1px line border; hover darkens the border to tertiary ink and fills sunk.
- **Ghost:** transparent until hover, then sunk.
- **Focus:** 2px charte-blue outline, 2px offset, on every interactive element.
- **Disabled:** 50% opacity, not-allowed cursor.

### Segmented toggle
Sunk track with 1px line border and 2px padding; the pressed segment becomes surface with semibold ink and the pressed-segment shadow. On the navy bar the track and pressed state switch to white alpha fills. Used for Plan/Tableau, role (Chargé/DG), language (FR/ع) and agent scope.

### Chips (tags and state marks)
- **Tag:** 12px semibold, pill, 1px border. Regulatory deadlines are navy-bordered; internal AFI deadlines are late-text with an orange border, so an internal deadline never reads as legal.
- **State swatch:** a 14×10px square in the lot convention (hatched, tinted, or dashed) beside a state label; the same swatch is the legend, the to-do marker and the deadline marker.

### Cards / Containers
- **Cartouche (title block):** surface, square, 1px navy frame with an inset hairline double rule, fields divided by 1px inline-start lines, 12×16px padding. Field label above, value below. The portfolio summary and the dossier header both use it; the dossier version adds the procedure track along its bottom.
- **Panel:** surface, 1px line border, 8px radius, uppercase label head at 11×14px padding.
- **Next-action box:** sunk fill, 1px line, 8px radius.

### Inputs / Fields
- **Style:** 1px line border, 8px radius (agent composer) or 6px (selects), surface fill.
- **Focus:** border goes charte blue with a 3px translucent blue ring.
- **Doubt:** a 1.5px dashed late border on fields whose mapped value is uncertain.

### Navigation
Navy top bar (56px), brand mark of four tinted lots in a frame, product name, and a dashed "Données fictives" badge. Links are 13.5px light-blue text; hover and current page take a 12% white fill and the current page goes semibold white. Under 640px links scroll horizontally and the current page shows a 2px white underline instead of a fill. Breadcrumbs above the dossier cartouche use chevrons that flip in RTL.

### Lot Plan (signature)
The portfolio drawn as a subdivision. A road-tinted plate holds six phase zones (2px navy boundary, plan-white fill, 30px header with the phase name in navy and the count in tertiary ink) separated by 16px roads with a dashed centre line. Lots are squarified inside each zone, filled with their state tint (late lots with a 7px 45° hatch pattern), edged 1px in the state line (1.5px when late, dashed when the date is provisional). Lot labels scale with lot size: ref, then amount and relative delay in the state text colour, then the next step for large lots. Hover and keyboard focus thicken the edge to 2px navy; search hits get 2.5px blue; filtered-out lots dim to 18%. The selected lot gets a heavy 3px navy box with a 2px plan-white halo that glides between lots (350ms ease-out-expo) and carries a view transition into the dossier cartouche. A north arrow sits in the bottom inline-end corner. Every lot is a focusable button with a full spoken label.

### Procedure Track
Inside the dossier cartouche: square 14px step markers joined by 2px rules. Done steps are solid navy, the current overdue step is a hatched orange marker with a dashed orange rule, future steps are dashed outlined squares with estimated dates prefixed "~".

### Letter Sheet and Value Chips
A paper sheet (760px max, 48/64/56px padding, 3px radius, floating shadow) carrying an administrative letter in the Letter style, letterhead divided by a hairline. A full-bleed "PROJET À VALIDER" draft band runs across its top: flat pale-orange fill, dashed orange bottom rule, 11.5px bold spaced dark-orange text. Every extracted value is a chip: a 1.5px green underline means a verified source, a 1.5px dashed orange box on a pale-orange fill means "to verify"; opening a chip outlines it in blue and shows a source popover with the quoted passage highlighted. Paragraphs with a pending agent edit carry a dashed yellow bracket in the margin; applied edits flash green.

### Agent Panel and Edit Cards
A docked 10px-radius panel: header with model status dot and scope toggle, a sunk context strip of pills (live-context pills in blue), a message stream, and a composer. User messages sit in accent-wash bubbles; agent messages are unboxed. Citations are small navy-on-wash inline chips. An edit card is an 8px-radius bordered card with a sunk header naming the target paragraph, a diff (struck-through old text with an orange strike, new text on a green wash), and small buttons Accepter (primary) / Refuser / Modifier / Régénérer. Accepted cards collapse to the new text; refused ones strike the proposal. Dictation shows a pulsing orange recording strip.

## Do's and Don'ts

### Do:
- **Do** encode state with the drafting convention: 45° hatch for late, dashed stroke for provisional or unverified, solid for confirmed, 3px navy box for selection.
- **Do** use 2px navy for zone boundaries and cartouche frames, and 1px for lot edges and dividers.
- **Do** pair every state tint with its line and text tokens; small coloured text uses the text token.
- **Do** keep drawn objects (plan, lots, cartouches, track markers) square and controls softly rounded (6–10px).
- **Do** keep tabular figures on for every amount, date and count.
- **Do** mark every generated document with the flat "PROJET À VALIDER" band and every extracted value with a verified (green underline) or to-verify (dashed orange) chip.
- **Do** use logical properties for all inline spacing and borders so FR/AR mirror without overrides; keep the letter body LTR when its language is French.
- **Do** keep the letter sheet on fixed paper colours in dark mode.

### Don't:
- **Don't** use gradients, glows or tinted shadows on the plan; cadastral tints are flat.
- **Don't** fill large areas with the raw charte yellow or green; they belong to the brand mark.
- **Don't** give panels or cartouches a drop shadow; only the sheet and transient overlays float.
- **Don't** use uppercase spaced labels as kickers above headings; they name a value in a title block or a table column.
- **Don't** colour an internal AFI deadline like a regulatory one.
- **Don't** round the corners of lots, zones or cartouches.
