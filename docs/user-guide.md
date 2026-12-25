# User Guide

This dashboard helps you explore contestant geography, season outcomes, voting patterns, and provenance across reality competition franchises.

## Overview

The app is organized around a filtered analytics workspace. You can:

- see every country at once, or choose one
- choose a season or all seasons in that country
- filter by role and outcome
- switch between analytics tabs
- click an individual contestant to inspect a profile

## Main controls

The country, season, player and round fields can be typed in. Click one to see the full list, then type to narrow it: "kier tomps" finds Kieran Tompsett. Use the arrow keys and Enter, or click, to choose; Escape cancels.

### Country filter

The country selector limits the dataset to a franchise geography. This changes which seasons and contestants appear across the dashboard.

### Season filter

The season selector lets you:

- inspect all seasons in a country
- drill into a single season
- compare season-level patterns across the same franchise series

### Role filter

You can restrict results to:

- Faithful
- Traitor
- All roles

### Outcome filter

The outcome filter narrows the dataset by final result categories such as:

- winner
- finale
- banishment
- murder
- quit
- removed

**Clear filters** resets season, role and outcome.

### Sharing a view

The address holds the filters, tab, round, open player and language. Copy it to share exactly what you see. The Back button steps through your changes.

## Tabs

A tab is hidden when the current selection has no data for it, and a table leaves out any column with nothing recorded.

- **Map**: where contestants come from. Numbers are groups of players; the red arc is the share of Traitors. Select a group to zoom in, or a point to open the profile. Zooming in names more places.
- **Cities**: hometowns ranked as a chart or a table. Tied cities share a rank.
- **Votes**: the round table, one round at a time. With every country selected it opens on **Countries**, which compares how often each country's players named a Traitor, and **Round table** lists every round to choose from. Step through rounds with the arrows, and open a slate to see who wrote that name. **Player accuracy** and **Vote log** hold the figures.
- **Outcomes**: starting roles, how players left, finalists and winners, then exits by episode.
- **Roles**: for each season, by the role each player ended with (recruits count as Traitors), how many players there were, the median episode they left in, and how many reached the final and won.
- **Timeline**: who left in each episode, and how. Choose a player to follow their own game: role, votes cast and received, recruitment and exit.
- **Network**: who voted for whom in one season. With every country selected, it shows each season in miniature; choose one to open it. Select a player to pick out their votes.
- **Diversity**: distinct cities and regions per season.

Select a table heading to sort by it, and again to reverse the order. "–" means the data doesn't record a value, or records too little to give a fair figure. Accuracy, for example, needs the target's role for at least nine votes in ten.

Filters choose whose votes are counted. A round always shows every vote cast in it.

## Contestant profile

Select a contestant anywhere to open their profile: job, hometown, age at filming, and their role, outcome and episodes in each season, each with its source. **Show Sources** adds every claim with its confidence and the date it was retrieved.

## Provenance and source claims

This project is designed to preserve where data came from. When a contestant or location is selected, the profile view exposes claims and sources rather than treating the data as unverified or anonymous.

This matters because the platform is built to be:

- auditable
- extensible across new franchises
- structured around normalized data instead of free-text summaries

## Tips for using the dashboard effectively

- Start with a country and season filter before exploring deeper analytics.
- Compare one season at a time before looking at multi-season summaries.
- Use the profile panel to verify data points and provenance claims.
- Use the map and leaderboard together to see geographic concentration and hometown distribution.

## Data boundaries

This project currently contains a vertical-slice dataset and is designed for product validation, not as a production-grade archive of every reality competition show. The underlying schema is intentionally normalized so new seasons, countries, and franchise editions can be added over time without rewriting the product layer.

## Related docs

- [Getting Started](./getting-started.md)
- [Contributing Guide](./contributing.md)
- [Project specification](../reality_competition_analytics_platform.md)
