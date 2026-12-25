# Reality Competition Analytics Platform

A browser dashboard for exploring *The Traitors* across its franchises. It shows where contestants come from, how they voted, and how each season played out. Every record carries the source it came from.

**Live demo:** [ella-vkjb.onrender.com](https://ella-vkjb.onrender.com)

![Desktop view: the round table in The Traitors UK 1, episode 9, showing who wrote which name](docs/screenshots/ella-desktop.png)

<p align="center">
  <img src="docs/screenshots/ella-mobile.png" alt="Mobile view: the world map of contestants" width="300">
</p>

[Watch the demo video](docs/screenshots/ella-demo.mp4) (MP4, a minute and a half, 6 MB)

## What you can explore

- **Contestant map**: hometowns plotted per country or season, with click-through profiles
- **Cities**: which cities produce the most contestants, shown as a chart or a table
- **Votes**: every round table, round by round, plus voting accuracy and the vote log
- **Outcomes, roles, timeline, network and diversity**: how and when players left, how each role fared, one player's game by episode, and who voted for whom
- **Shareable links**: the address holds the filters, view, round and open player
- **Filters**: every country at once, or one country, season, role (Traitor or Faithful) and outcome (winner, banished, murdered, quit, removed and more)
- **Contestant profiles**: role at each point in the game, exit episode, and the source claims behind each fact
- **23 interface languages**: switch between English and the selected country's own language (for example Dutch, Hungarian, Greek, Hebrew, Hindi or Russian)

Views that hold more than one chart or table are split into sub-tabs, so each one gets the full panel.

## Data coverage and sourcing

The dataset covers 35 franchises and 104 seasons, with about 2,000 contestants and 3,500 recorded votes. That includes the five English-language franchises, Celebrity and New Blood editions, the international editions, and Russia's unlicensed adaptation (*Мастер игры*). Votes cover the five English-language franchises plus Sweden, Greece and Portugal; the other editions have no vote data yet.

- **99 of 104 seasons are verified** against Wikipedia (English or the local-language page) and official broadcaster pages. Each season links to the exact Wikipedia revision used.
- Winners are cross-checked against each season's page. Seasons that fail the check are rejected rather than guessed.
- Roles reflect what a player was at the time of each vote, so recruited Traitors are counted as Faithful before they were recruited.
- Exits are typed: banished, murdered, quit, removed or eliminated.
- Hometowns are geocoded with OpenStreetMap Nominatim, and the results are cached in `data/geocode-cache.json`.
- Where a cast table gives no hometown, a contestant whose name links to their own Wikipedia article gets that article's Wikidata residence or, failing that, birthplace (shown as "Born in"). Contestants without an article (mostly members of the public) stay at country level.
- Five seasons (Wallonia S1–3, Israel S1, Ukraine S1) are not yet verified. They come from earlier research and are flagged as unverified in the dataset.

## Quick start

```bash
npm install
npm start
```

The server listens on port 3000 by default. To use another port, set `PORT`:

```bash
PORT=3100 npm start
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Runs the Express server and API |
| `npm test` | Runs dataset, role, parser and translation tests (`node --test`) |
| `npm run build:data` | Rebuilds `data/canonical-data.json` from the source files |

### Refreshing the data

```bash
node fetch_votes.js          # Votes from Wikipedia voting tables (English-language seasons, plus Sweden, Greece, Portugal)
node fetch_international.js  # International seasons: rosters from Wikipedia, with winner checks
node geocode_locations.js    # Geocodes any new hometowns
node fetch_hometowns.js      # Residence or birthplace from Wikidata, where the cast table has no hometown
npm run build:data           # Rebuilds the canonical dataset
npm test
```

Wikipedia responses are cached in `.cache/wikipedia`, which is gitignored.

## Deployment

The live site runs on Render and deploys from the `release` branch. Work lands on `master`, and `release` is fast-forwarded to match:

```bash
git push origin master
git push origin master:release
```

## Documentation

- [Getting Started](./docs/getting-started.md)
- [User Guide](./docs/user-guide.md)
- [Contributing Guide](./docs/contributing.md)
- [Documentation Index](./docs/README.md)

## API endpoints

- `GET /api/countries`
- `GET /api/franchises`
- `GET /api/seasons?country=`
- `GET /api/contestants?country=&seasonId=&role=&outcome=`
- `GET /api/statistics?country=&seasonId=&role=&outcome=`
- `GET /api/filter-context?country=&seasonId=`
- `GET /api/leaderboard?country=&seasonId=&role=&outcome=`
- `GET /api/voting-analytics?country=&seasonId=&role=&outcome=`
- `GET /api/people/:personId`
- `GET /api/people/:personId/timeline`
- `GET /api/voting-graph?country=&seasonId=&role=&outcome=`

## Project structure

```text
.
├── server.js                    # Express API; reads data/canonical-data.json
├── build_dataset.js             # Builds the canonical dataset (npm run build:data)
├── fetch_votes.js               # Votes from Wikipedia voting tables, tally-checked
├── fetch_international.js       # Verified international rosters from Wikipedia
├── geocode_locations.js         # Hometown coordinates (OpenStreetMap Nominatim)
├── fetch_hometowns.js           # Residence/birthplace via the cast table's article links and Wikidata
├── merge_new_editions.js        # One-off helper for adding raw edition research
├── data/
│   ├── canonical-data.json          # Built dataset served by the API
│   ├── english-editions.js          # Verified English-language rosters
│   ├── english-votes.json           # Collected round-table votes
│   ├── international-votes.json     # Same, for Sweden, Greece and Portugal
│   ├── international-sources.js     # Wikipedia sources and checks per international season
│   ├── international-verified.json  # Output of fetch_international.js
│   ├── international-editions.js    # Unverified editions (used only where no verified data exists)
│   ├── geocode-cache.json
│   └── hometowns.json
├── public/
│   ├── index.html
│   ├── app.js                   # D3 dashboard
│   ├── i18n.js                  # Interface translations (23 languages)
│   └── styles.css
├── test/                        # node:test suites (npm test)
└── docs/                        # Guides and screenshots
```

## Notes

- The data model is normalized: franchises, seasons, people, locations, participations, votes and source claims. New franchises can be added without changing the app.
- Provenance comes first. If a fact can't be traced to a source, it stays out of the verified set.
