---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: []
---

## Scope

Ella's single app screen (public/index.html): filters, view tabs, the active view, contestant profiles. Mode: operate. Audience, job and constraints live in PRODUCT.md.

## Direction contract

THESIS: The app is the round table at midnight: near-black frames the controls, the work happens on charcoal slate, and every vote is a slate turned over. It refuses the category default of a light dashboard with one blue accent and white cards, and it refuses the brown that every earlier pass drifted into.

OWN-WORLD: Midnight shell (#121315 / #181a1d) for the header and filter rail; writing slate (#1e2124 / #2a2e32) for work areas; chalk (#ecebe6) text with worn chalk (#b3b0a7) secondary; candle gold (#e3b04a) reserved for selection, focus and the active tab. Traitor crimson and Faithful slate-blue only ever mean roles; outcome colours only ever mean how a player left. One family (IBM Plex Sans + script siblings) does every job. No glow, no glass, no wood.

STORY: A fan opens an edition, sees where its cast came from, turns to the round table and watches each vote land, and opens any player's sourced profile in one step. An analyst trusts the numbers because missing data says so.

FIRST VIEWPORT: One-row header (name, subtitle, language switch; on phones the subtitle gives way so it stays one line); filter rail with season stats (start → end role counts) and the unverified notice on the left; tab bar and the active view filling the slate centre to the bottom of the viewport; searchable profile list on the right. Primary action: the view tabs. Signature move: the Voting tab, "How they voted", opens on one summary sentence and the round table: a round chooser and that round's votes as a ring of slates, turning over in seating order, the name with most votes at the centre; each slate opens the voter's profile. Opens on every country at once. Views kept few and named in one word: Map, Cities, Votes, Outcomes (starting roles, exits + When they left), Roles, Timeline, Network, Diversity. The address holds the view.

FORM: Round Table Slates, own grounded list position 1 (Impeccable's pick, chosen by the user over the assigned Highland Sett). seed:010815ea1415d7e4

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- None. Captures run through Playwright with the Edge channel.
