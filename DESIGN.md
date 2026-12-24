---
name: Ella
description: The Traitors, every franchise; a dark round-table workbench of black, slate and chalk for where the cast came from and how they voted.
colors:
  shell: "#121315"
  shell-2: "#181a1d"
  shell-deep: "#0e0f11"
  shell-line: "#34383d"
  shell-edge: "#464c53"
  bg: "#1e2124"
  surface: "#2a2e32"
  surface-2: "#24282c"
  hover: "#30353a"
  rule-faint: "#2f3438"
  line-soft: "#33383d"
  line: "#3b4045"
  line-strong: "#4a5056"
  tooltip-bg: "#0f1113"
  ink-strong: "#f7f6f2"
  ink: "#ecebe6"
  ink-2: "#d6d3ca"
  ink-3: "#c4c1b8"
  muted: "#b3b0a7"
  accent: "#e3b04a"
  on-accent: "#1e2124"
  ring-selected: "rgba(227, 176, 74, 0.28)"
  role-faithful: "#7d9bb8"
  role-traitor: "#d0454c"
  role-unknown: "#8a8f94"
  tint-faithful: "#263544"
  ink-faithful: "#b5cbe0"
  tint-traitor: "#3d2427"
  ink-traitor: "#f2a0a4"
  tint-winner: "#3b3320"
  ink-winner: "#ecd27a"
  tint-event: "#2e2a40"
  ink-event: "#c3b6f0"
  winner-ring: "#e9cf6a"
  point-stroke: "#ecebe6"
  out-murder: "#a78bdb"
  out-banishment: "#d4824a"
  out-quit: "#8a929a"
  out-removed: "#6f7780"
  out-eliminated: "#b4bcc4"
  out-finale: "#6fa8dc"
  out-winner: "#e9cf6a"
  map-ocean: "#171a1d"
  map-land: "#2f3438"
  map-land-selected: "#4d5560"
  map-border: "#555b61"
  graph-edge: "#5b6268"
typography:
  display:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  numeral:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    fontFeature: "tnum"
  headline:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700
  title:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 700
  body:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  body-sm:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
  label:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 600
  caption:
    fontFamily: "IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
rounded:
  slate: "4px"
  pill: "6px"
  control: "8px"
  card: "10px"
  canvas: "12px"
  full: "999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
  2xl: "1.5rem"
components:
  header:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    padding: "0.75rem 1.5rem"
  filter-rail:
    backgroundColor: "{colors.shell-2}"
    textColor: "{colors.ink}"
    padding: "1.25rem 1.5rem"
  select:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.55rem"
  select-rail:
    backgroundColor: "{colors.shell-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.55rem"
  tab:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    padding: "0.55rem 0.8rem"
  tab-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink-strong}"
  tab-active:
    textColor: "{colors.ink-strong}"
  subtab:
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: "0.35rem 0.85rem"
  subtab-active:
    textColor: "{colors.ink-strong}"
  icon-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-strong}"
    rounded: "{rounded.control}"
    size: "2.25rem"
  slate:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.slate}"
    padding: "0.4rem 0.5rem"
    width: "8rem"
  slate-compact:
    rounded: "{rounded.slate}"
    padding: "0.3rem"
    width: "4.6rem"
  round-table:
    backgroundColor: "{colors.shell-2}"
  role-pill-traitor:
    backgroundColor: "{colors.tint-traitor}"
    textColor: "{colors.ink-traitor}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.45rem"
  role-pill-faithful:
    backgroundColor: "{colors.tint-faithful}"
    textColor: "{colors.ink-faithful}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.45rem"
  role-pill-winner:
    backgroundColor: "{colors.tint-winner}"
    textColor: "{colors.ink-winner}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.45rem"
  profile-card:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "0.65rem 0.75rem"
  panel:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.card}"
    padding: "0.75rem"
  tooltip:
    backgroundColor: "{colors.tooltip-bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.6rem"
---

# Design System: Ella

## Overview

**Creative North Star: "The Round Table"**

Ella is the castle's round table seen from above, at night. Near-black frames everything you steer with (the header and the filter rail), the work happens on charcoal writing slate, and every word is written in chalk. Candle gold is the one warm light in the room and it only ever marks where you are: the open tab, the selected player, the focused control. Faithful slate-blue and Traitor crimson are not decoration; they are the game's two allegiances and appear only where a role is meant.

The density is a working analyst's: three columns filling the viewport on desktop (filters, the active view, the profile list), each scrolling on its own, with compact 0.86rem labels and tabular numerals. The signature object is the slate: a small charcoal tile with a 3px slate frame edge, set around a near-round black table, which turns over in seating order to reveal one vote. A faint paper grain (ambientCG "Paper 001", soft-light at 35%) sits under the whole page so slate reads as a material rather than a flat fill.

The system rejects the category default of a light dashboard with white cards and one blue accent, and it carries no glow and no glass: depth is black framing slate, plus a short drop shadow on objects that sit on the table.

**Key Characteristics:**
- Dark, neutral palette: black shell, slate work surface, chalk ink. Taken from the show's black-and-gold look, so the role and outcome hues are the only colour on the page.
- One accent (candle gold) reserved for selection, focus and the active tab.
- Role colours mean roles only; the winner is a gold ring, never a fill.
- One type family (IBM Plex Sans with its Hebrew and Devanagari siblings, plus Noto Sans Telugu) for every job in 23 languages.
- Slates: framed tiles that turn over in sequence; static under reduced motion.
- Paper-grain texture under everything; flat surfaces otherwise.

## Colors

A night-castle palette: near-black shell against blue-grey slate, chalk-white ink, one candle-gold light, and a strictly semantic set of role and outcome hues.

### Primary
- **Candle Gold** (accent): the active tab's 3px underline, the active subtab's border, the selected profile's border and its 3px translucent ring (ring-selected), the focus outline (2px, offset 2px), the language switch when on, checkbox accent, text selection, and the disclosure chevron. Text on gold uses **On-Gold Slate** (on-accent), 8.15:1.

### Secondary (role colours)
- **Faithful Slate-Blue** (role-faithful): Faithful map points, graph nodes and bars.
- **Traitor Crimson** (role-traitor): Traitor map points, graph nodes and bars.
- **Unknown Pewter** (role-unknown): points and bars with no known role.
- **Winner Gold** (winner-ring): a ring drawn around a winner's point or node, separated by a 2px gap of the page colour; also the winners bar.
- **Pill tints and inks**: each role pill pairs a deep tint with a light ink of the same hue (tint-traitor / ink-traitor 6.99:1, tint-faithful / ink-faithful 7.51:1, tint-winner / ink-winner 8.37:1, tint-event / ink-event 7.41:1).

### Tertiary (outcome hues)
- **Murder Violet**, **Banishment Ember**, **Quit Grey**, **Removed Grey**, **Eliminated Silver**, **Finale Blue**, **Winner Gold** (out-*): bars in the outcome funnel and analytics charts only.

### Neutral
- **Header Black** (shell): header band; the table rim.
- **Rail Black** (shell-2): filter rail and the round-table top.
- **Deep Black** (shell-deep): select fields inside the rail.
- **Shell Line** (shell-line): header bottom rule, rail borders, the table's inner line.
- **Slate Frame** (shell-edge): the 3px frame on every slate.
- **Writing Slate** (bg): the page and centre work area.
- **Raised Slate** (surface): slates, selects, map tool buttons, tables, the menu.
- **Low Slate** (surface-2): profile column, panels, cards, table heads.
- **Hover Slate** (hover): hover fill for tabs, menu items, rows, buttons.
- **Lines** (rule-faint, line-soft, line, line-strong): from faint row rules up to control borders.
- **Night Slate** (tooltip-bg) and **Map Sea** (map-ocean): the deepest layer, under tooltips and behind maps and graphs.
- **Chalk** (ink, 13.55:1 on bg), **Bright Chalk** (ink-strong) for names and headings, **Worn Chalk** (ink-2, ink-3) for secondary labels, **Dusty Chalk** (muted, at least 8.04:1 on every surface including shell-2) for hints and meta.
- **Map land** (map-land, map-land-selected, map-border) and **graph-edge**: D3 map and graph chrome, read through `cssVar()`.

### Named Rules
**The Candle Rule.** Gold marks only where you are: selection, focus, the open tab, an on switch, a disclosure chevron. It never fills a panel, a button at rest or a heading.

**The Allegiance Rule.** Faithful blue, Traitor crimson and the outcome hues encode data only. They are never chrome, never borders, never brand colour.

**The Gold Ring Rule.** Winning is shown by a gold ring around the player's own role colour, with a 2px gap of page colour between them, never by replacing the role fill.

## Typography

**Body Font:** IBM Plex Sans (with IBM Plex Sans Hebrew, IBM Plex Sans Devanagari, Noto Sans Telugu, then sans-serif), weights 400, 500, 600 and 700.

**Character:** One sober grotesque does every job, from the 1.6rem wordmark to 0.7rem slate captions; hierarchy comes from weight and chalk brightness, not from a second face.

### Hierarchy
- **Display** (700, 1.6rem, -0.01em; 1.4rem at 620px and below): the app name in the header only.
- **Numeral** (700, 1.75rem, tabular): metric cards; the funnel total runs at 2rem.
- **Headline** (700, 1.4rem): the name at the centre of the round table.
- **Title** (700, 1.05rem): view and panel headings (h2); the profile name runs at 1.25rem.
- **Body** (400, 1rem): subtitle and default text. **Body small** (0.85 to 0.92rem): filter labels, stats, profile rows, hints.
- **Label** (600, 0.86rem): tabs, subtabs (0.85rem), menu items (0.84rem), table cells and heads.
- **Caption** (400 to 600, 0.75 to 0.78rem): slate voter line, role pills, rank badges, timeline tags (the only uppercase text).

### Named Rules
**The One Family Rule.** Every script renders in the Plex family or its Telugu partner. Never add a display face or fall back to a system font for headings.

**The Tabular Rule.** Numbers in tables, stats, metric cards and SVG text use tabular figures so columns of counts line up. In tables, every heading aligns with its own column: text columns start-aligned, number columns (class `num`) end-aligned, heading and cells alike. Data cells stay on one line and the table scrolls sideways when narrow; only headings and the contestants list wrap.

## Layout

Desktop is a fixed-viewport app: a one-row black header, then three columns (filter rail 240 to 290px, the active view taking the rest, profile column 280 to 370px). Each column scrolls on its own; the centre view fills to the bottom of the viewport, and maps, graphs and the round table flex to fill it.

At 1080px and below the page becomes one scrolling column (filters, view, profiles). Filters pack into auto-fill columns of 11rem, stats wrap into one line, maps and graphs take 56vh, the timeline 52vh, the round table a fixed 30rem, and the profile list caps at 70vh with a top border instead of a side border. At 820px the outcome funnel drops to one column. At 620px and below the header tightens to 0.6rem 1rem, card padding drops to 1rem, the filters fold into a one-line summary (country, season, count) with an gold chevron that opens them, the tab row scrolls sideways without a visible scrollbar instead of collapsing into a menu, and the round table is 28rem tall with 5.5rem slates.

Spacing runs on a quarter-rem rhythm: 0.25rem between tabs, 0.5 to 0.75rem inside panels and between cards, 1 to 1.5rem for card and header padding.

## Elevation & Depth

Flat at rest, with depth carried by material: black bands frame slate, slate tiers step from Night Slate up to Raised Slate, and a soft paper grain lies under everything. Shadows appear only on objects that sit on the table or float above the page.

### Shadow Vocabulary
- **Slate drop** (`box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45)`): every slate and the round table itself.
- **Menu float** (`box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5)`): the "More analytics" dropdown.
- **Knob** (`box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5)`): the language switch thumb.
- **Selected ring** (`box-shadow: 0 0 0 3px rgba(227, 176, 74, 0.28)`): the open profile card, with an gold border.

### Named Rules
**The No Glow, No Glass Rule.** No blurred coloured glows, no backdrop blur, no translucent panels. Rings are hard spreads; shadows are black and short.

## Shapes

Small, practical corners that grow with the size of the object: slates 4px (tiles of stone), pills and badges 6px, controls and tooltips 8px, cards and panels 10px, map and graph canvases 12px, subtabs and the switch fully round. The round table is an ellipse (50% radius) sized from the seat ring app.js measures, kept near-round: the longer radius is at most 15% longer than the shorter, with a 6px black rim. Tabs have square corners and are marked by a 3px gold underline, not a box. Borders are 1px lines everywhere except the slate's 3px frame (2px on compact slates).

## Components

### Header and Filter Rail
The black shell. Header on Header Black with a shell-line bottom rule; the app name, a muted subtitle, and the language switch pushed to the inline end. The filter rail is Rail Black; its selects sit on Deep Black with shell-line borders, and its stats and show context are bold chalk labels over muted values.

### Buttons
- **Tabs:** transparent, muted label text, 0.55rem 0.8rem padding, square. Hover fills Hover Slate and brightens to Bright Chalk. Active is Bright Chalk with the 3px gold underline. A tab whose view has no data for the current selection is hidden, and the view falls back to the map if it was open.
- **Subtabs:** pill outline (line-strong border), muted text. Hover fills Hover Slate; active swaps the border to gold and the text to Bright Chalk.
- **Map tools:** 2.25rem square-ish buttons on Raised Slate with line-strong border and 8px corners, inline SVG icons; hover fills Hover Slate.
- **Menu caret:** the "More analytics" caret is a CSS border triangle in the current text colour.
- **Link buttons:** contestant names in tables are bold Bright Chalk with a muted underline, and open the profile.

### Chips
- **Role pills:** 6px corners, 0.75rem semibold, tint background with same-hue light ink (Traitor, Faithful, Winner). Rank badges are bold on line-soft.

### Cards / Containers
- **Corner Style:** 10px (cards, panels, chart and table boxes), 12px (map and graph canvases).
- **Background:** Low Slate for panels and profile cards; Raised Slate for tables and timeline cards; Map Sea for canvases.
- **Shadow Strategy:** none at rest (see Elevation).
- **Border:** 1px line-soft or divider; the open profile card takes an gold border plus the selected ring.
- **Internal Padding:** 0.65rem 0.75rem to 0.85rem.

### Inputs / Fields
- **Selects:** 8px corners, 0.55rem padding, line-strong border on Raised Slate (Deep Black with shell-line inside the rail).
- **Language switch:** 42 by 24px pill track on line-soft; on, it fills gold and the knob turns On-Gold Slate. The knob slides 18px (mirrored in RTL).
- **Focus:** a 2px gold outline offset 2px on every control; map points and graph nodes take a 3px gold stroke instead.

### Navigation
The tab row sits under a 1px divider at the top of the centre column; it never wraps. Secondary views live in a "More analytics" dropdown on Raised Slate with 8px corners and the menu shadow. On phones the row scrolls horizontally.

### Round Table (signature)
The Voting view opens on a round chooser and that round's votes as slates seated on a near-round ring around the black table (Rail Black top, 6px Header Black rim, inner shell-line). The name with the most votes, its count and the round's result sit at the centre in the headline size. Each slate is Raised Slate with a 3px Slate Frame edge, 4px corners and the slate drop shadow; it shows the name written (two lines max, bright for majority slates, muted for dissenters), the voter in caption size, and a role pill when known. Hover lifts the frame to Worn Chalk; selecting a slate opens the voter's profile.

Fitting, in order: full slates (8rem), then compact slates (4.6rem, 2px frame) so every vote still gets its own slate, then grouped stacks (one slate per name written, marked "× N" with a traitor count pill and an gold chevron that turns 180 degrees as the stack opens into the list of voters), then, when even stacks do not fit, a grid of slates under the result with the table hidden.

Motion: each slate turns from edge-on (`rotateY(80deg)` with 500px perspective) to face the room over 0.5s on `cubic-bezier(0.16, 1, 0.3, 1)`, 70ms apart in seating order. Under reduced motion slates appear already turned.

### Map Legend
Below the map, a wrapping row of muted keys: 0.8rem dots with a 1.5px chalk stroke for Faithful and Traitor, and a pewter dot with a 2px page-colour gap and gold ring for Winner, the same marks the D3 map draws.

### Tooltip
Night Slate with a line-strong border, 8px corners, 0.85rem text at 1.45 line height.

## Do's and Don'ts

### Do:
- **Do** frame controls in black and put work on slate: header (shell), filter rail (shell-2), work areas (bg, surface, surface-2).
- **Do** keep gold to selection, focus, the active tab or subtab, the on switch and disclosure chevrons.
- **Do** pair every role tint with its same-hue light ink (ink-traitor, ink-faithful, ink-winner) so pill text clears 4.5:1.
- **Do** mark winners with the gold ring and a 2px page-colour gap around the role colour.
- **Do** read map and graph colours from the CSS tokens through `cssVar()` so D3 and CSS never drift.
- **Do** give every slate animation a reduced-motion fallback that shows the final state.
- **Do** keep every view one tap away on phones by scrolling the tab row sideways.

### Don't:
- **Don't** use a light ground, white cards or a blue brand accent; this is a dark castle room.
- **Don't** use faithful blue, traitor crimson or outcome hues for chrome, borders or emphasis.
- **Don't** add glows, backdrop blur or translucent glass panels.
- **Don't** add a second type family or a system display face.
- **Don't** set traitor crimson text on the traitor tint (3.13:1); use ink-traitor.
- **Don't** fold the tab row into a hamburger menu on small screens.
