# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, in this order:

- **Fans of *The Traitors*:** viewers who look up contestants, votes and seasons, often on a phone right after an episode. They browse rather than study.
- **Data and analytics enthusiasts:** people comparing franchises, checking accuracy statistics and reading vote logs, usually at a desktop. They expect precision and will notice a number that doesn't add up.

## Product Purpose

Ella is a browser app for exploring *The Traitors* across every franchise. It shows where contestants come from, how they voted at the round table, and how each season played out. Success means a fan or analyst gets an answer they trust without leaving the page: who, where, how they voted, and the source for each fact.

## Positioning

Ella claims all three of these with equal weight:

- **Sourced, verified data.** Every fact carries its source, and each season links to the exact Wikipedia revision used. Seasons that fail cross-checks are rejected rather than guessed.
- **Every franchise in one place.** 35 franchises and 104 seasons, side by side, in 22 interface languages.
- **Vote-level analytics.** Round table votes, traitor-detection accuracy and voting networks.

## Operating Context

- Users filter by country, season, role (Traitor or Faithful) and outcome, then switch between views: the map, the city leaderboard, voting analytics, outcome funnel, social graph, and more analytics (survival, win rates, eliminations, placements, diversity, player timeline).
- Contestant profiles open from the map, tables and graph.
- The interface switches between English and the selected country's language. Hebrew is right-to-left.

## Capabilities and Constraints

- Express server with JSON APIs (`server.js`), and a vanilla JS frontend with D3 v7 (`public/`). It's deployed on Render.
- Data comes from `data/canonical-data.json`. Hometowns are geocoded with OpenStreetMap Nominatim, and each location carries a `precision` (city, district, region or country). Only city-level places count as cities.
- Vote data exists for some editions only. A view with no data says so; it never shows 0% as if it were measured.
- Five seasons are unverified (Wallonia S1–3, Israel S1, Ukraine S1) and are flagged in the data.

## Evidence on Hand

- Real dataset: about 2,000 contestants and 2,700 recorded votes, with a source for each claim.
- Screenshots in `docs/screenshots/`, which predate the current redesign.
- There are no testimonials, user counts or press. Don't invent any.

## Product Principles

1. **Honest before impressive.** Missing or imprecise data is labelled, never filled in or ranked as fact.
2. **Every answer is traceable.** A fact shown should be one step away from its source.
3. **Answer the question in the view.** Each view should answer "who, where, how many" without needing a second tool.
4. **Every language is first-class.** Every string is translated, layouts survive longer languages and RTL, and fonts cover every script in use.

## Accessibility & Inclusion

- WCAG 2.2 AA is required: contrast, full keyboard operation (including map points and graph nodes), and screen reader announcements for dynamic changes.
- Mobile must work well. Phones are a first-class use case for fans.
- Respect `prefers-reduced-motion`.
