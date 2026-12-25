const express = require("express");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const app = express();
const basePort = Number(process.env.PORT) || 3000;
const dataPath = path.join(__dirname, "data", "canonical-data.json");

// The dataset is read once and re-read only when the file changes (after node build_dataset.js), not
// on every request. Handlers treat it as read-only.
let cached = { mtimeMs: 0, data: null };
function loadData() {
  const { mtimeMs } = fs.statSync(dataPath);
  if (cached.data && cached.mtimeMs === mtimeMs) return cached.data;
  const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  // Unverified seasons carry no title; name them "<franchise> <number>" so no view shows a blank season.
  const franchisesById = indexById(data.franchises);
  data.seasons.forEach((season) => {
    if (!season.title) season.title = `${franchisesById[season.franchise_id]?.name || "Season"} ${season.season_number}`;
  });
  cached = { mtimeMs, data };
  return data;
}

// A player's role at a given episode's round table. Recruitment noted as "episode N" happens that night,
// after the round table, so a recruited player counts as a Traitor from episode N + 1. Returns null when
// the role isn't known (e.g. a recruited Traitor whose recruitment episode isn't recorded).
function roleAtEpisode(part, episode) {
  if (!part) return null;
  if (part.starting_role === "traitor") return "traitor";
  if (part.final_role !== "traitor") return part.final_role || part.starting_role || null;
  if (part.recruited_episode == null) return null;
  return episode > part.recruited_episode ? "traitor" : "faithful";
}

function indexById(records) {
  return records.reduce((acc, record) => {
    acc[record.id] = record;
    return acc;
  }, {});
}

const COUNTRY_UI_LOCALE = {
  "United Kingdom": "en-GB",
  "United States": "en-US",
  Australia: "en-AU",
  "New Zealand": "en-NZ",
  Canada: "en-CA",
  Netherlands: "nl-NL",
  Bulgaria: "bg-BG",
  "Belgium (Flanders)": "nl-BE",
  "Belgium (Wallonia)": "fr-BE",
  Czechia: "cs-CZ",
  Finland: "fi-FI",
  Denmark: "da-DK",
  Russia: "ru-RU",
  Estonia: "et-EE",
  Greece: "el-GR",
  France: "fr-FR",
  Germany: "de-DE",
  Hungary: "hu-HU",
  "India (Hindi)": "hi-IN",
  "India (Telugu)": "te-IN",
  Ireland: "en-IE",
  Israel: "he-IL",
  Italy: "it-IT",
  Norway: "nb-NO",
  Poland: "pl-PL",
  Portugal: "pt-PT",
  Romania: "ro-RO",
  Spain: "es-ES",
  Sweden: "sv-SE",
  "Canada (Québec)": "fr-CA",
  Ukraine: "uk-UA"
};

const pickSource = (source) => (source ? { title: source.title, url: source.url } : null);

function getParticipantRows(data, filters = {}) {
  const franchisesById = indexById(data.franchises);
  const seasonsById = indexById(data.seasons);
  const peopleById = indexById(data.people);
  const locationsById = indexById(data.locations);
  const primaryLocationsByPerson = data.person_locations
    .filter((row) => row.is_primary && ["based_in", "born_in"].includes(row.location_type))
    .reduce((acc, row) => {
      acc[row.person_id] = row;
      return acc;
    }, {});

  // A row's source is its season's results page, or else the page its home town came from.
  const sourcesById = indexById(data.sources || []);
  const seasonSources = {};
  (data.sources || []).forEach((source) => {
    if (source.season_id && !seasonSources[source.season_id]) seasonSources[source.season_id] = source;
  });

  return data.participations
    .filter((participation) => {
      const season = seasonsById[participation.season_id];
      if (!season) {
        return false;
      }

      const franchise = franchisesById[season.franchise_id];
      const seasonCountry = franchise ? franchise.country : null;

      if (filters.country && seasonCountry !== filters.country) {
        return false;
      }
      if (filters.seasonId && filters.seasonId !== "all" && participation.season_id !== filters.seasonId) {
        return false;
      }
      if (filters.role && participation.final_role !== filters.role) {
        if (participation.starting_role !== filters.role) {
          return false;
        }
      }
      if (filters.outcome && participation.exit_type !== filters.outcome) {
        return false;
      }
      return true;
    })
    .map((participation) => {
      const person = peopleById[participation.person_id];
      const season = seasonsById[participation.season_id];
      const franchise = franchisesById[season.franchise_id];
      const personLocation = primaryLocationsByPerson[participation.person_id];
      const location = personLocation ? locationsById[personLocation.location_id] : null;
      // Only a city- or district-level geocode names a city. A region-level one names the region; a
      // country-level one only says the country, so it gets no map point and no city.
      const precision = location ? location.precision || "city" : null;
      const isCity = precision === "city" || precision === "district";

      return {
        participation_id: participation.id,
        franchise_id: franchise ? franchise.id : null,
        franchise_name: franchise ? franchise.name : null,
        season_title: season.title,
        season_id: season.id,
        season_number: season.season_number,
        season_country: franchise ? franchise.country : null,
        data_status: season.data_status || "verified",
        person_id: person.id,
        name: person.name,
        occupation: person.occupation,
        starting_role: participation.starting_role,
        final_role: participation.final_role,
        winner: participation.winner,
        placement: participation.placement,
        exit_type: participation.exit_type,
        exit_episode: participation.exit_episode,
        based_in: location
          ? `${location.city}, ${location.region}, ${location.country}`
          : "Unknown",
        city: isCity ? location.city : null,
        region: location ? location.region || (precision === "region" ? location.city : null) : null,
        country: location ? location.country : null,
        location_precision: precision,
        location_type: personLocation ? personLocation.location_type : null,
        latitude: location && precision !== "country" ? location.latitude : null,
        longitude: location && precision !== "country" ? location.longitude : null,
        source: pickSource(seasonSources[season.id] || (personLocation && sourcesById[personLocation.source_id]))
      };
    });
}

// Gzip for clients that accept it: JSON replies are compressed as they are sent, and text files in
// public/ are compressed once per change and kept in memory (the largest, i18n.js, shrinks ~4x).
const acceptsGzip = (req) => /\bgzip\b/.test(req.headers["accept-encoding"] || "");
app.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (!acceptsGzip(req)) return json(body);
    res.set({ "Content-Type": "application/json; charset=utf-8", "Content-Encoding": "gzip", Vary: "Accept-Encoding" });
    return res.send(zlib.gzipSync(JSON.stringify(body)));
  };
  next();
});

const publicDir = path.join(__dirname, "public");
const gzipTypes = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".geojson": "application/geo+json", ".svg": "image/svg+xml" };
const gzipCache = new Map();
app.get(/\.(html|js|css|geojson|svg)$|\/$/, (req, res, next) => {
  if (!acceptsGzip(req)) return next();
  const file = path.join(publicDir, req.path.endsWith("/") ? `${req.path}index.html` : req.path);
  if (!file.startsWith(publicDir + path.sep)) return next();
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) return next();
    let entry = gzipCache.get(file);
    if (!entry || entry.mtimeMs !== stat.mtimeMs) {
      entry = { mtimeMs: stat.mtimeMs, body: zlib.gzipSync(fs.readFileSync(file)), etag: `W/"${stat.size.toString(16)}-${stat.mtimeMs.toString(16)}"` };
      gzipCache.set(file, entry);
    }
    if (req.headers["if-none-match"] === entry.etag) return res.status(304).end();
    res.set({
      "Content-Type": `${gzipTypes[path.extname(file)]}; charset=UTF-8`,
      "Content-Encoding": "gzip",
      Vary: "Accept-Encoding",
      ETag: entry.etag,
      "Cache-Control": "public, max-age=0"
    });
    res.end(entry.body);
  });
});

app.use(express.static(publicDir));

app.get("/api/franchises", (req, res) => {
  const data = loadData();
  res.json(data.franchises);
});

app.get("/api/seasons", (req, res) => {
  const data = loadData();
  const franchisesById = indexById(data.franchises);
  let seasons = data.seasons.map((season) => {
    const franchise = franchisesById[season.franchise_id];
    return {
      ...season,
      franchise_name: franchise ? franchise.name : null,
      country: franchise ? franchise.country : null
    };
  });

  if (req.query.country) {
    seasons = seasons.filter((season) => season.country === req.query.country);
  }

  res.json(seasons);
});

app.get("/api/countries", (req, res) => {
  const data = loadData();
  const countries = [...new Set(data.franchises.map((franchise) => franchise.country))].sort();
  res.json(countries);
});

app.get("/api/language-kits", (req, res) => {
  const data = loadData();

  function parseLanguages(rawLanguage) {
    if (!rawLanguage) return ["English"];
    return String(rawLanguage)
      .split("/")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }

  const byCountry = data.franchises.reduce((acc, franchise) => {
    if (!acc[franchise.country]) {
      acc[franchise.country] = new Set();
    }
    parseLanguages(franchise.language).forEach((language) => {
      acc[franchise.country].add(language);
    });
    return acc;
  }, {});

  const kits = Object.keys(byCountry)
    .sort((a, b) => a.localeCompare(b))
    .map((country) => {
      const languages = [...byCountry[country]].sort((a, b) => a.localeCompare(b));
      return {
        country,
        languages,
        ui_locale: COUNTRY_UI_LOCALE[country] || "en-US"
      };
    });

  res.json(kits);
});

app.get("/api/contestants", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });

  res.json(rows);
});

app.get("/api/seasons/:seasonId/contestants", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    seasonId: req.params.seasonId,
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });
  res.json(rows);
});

app.get("/api/locations", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  }).filter((row) => row.latitude !== null && row.longitude !== null);

  const byCity = rows.reduce((acc, row) => {
    const key = `${row.city}-${row.region}-${row.country}`;
    if (!acc[key]) {
      acc[key] = {
        city: row.city,
        region: row.region,
        country: row.country,
        latitude: row.latitude,
        longitude: row.longitude,
        contestant_count: 0,
        contestants: []
      };
    }
    acc[key].contestant_count += 1;
    acc[key].contestants.push({
      person_id: row.person_id,
      name: row.name,
      final_role: row.final_role,
      exit_type: row.exit_type,
      winner: row.winner,
      season_number: row.season_number,
      season_title: row.season_title,
      franchise_name: row.franchise_name
    });
    return acc;
  }, {});

  res.json(Object.values(byCity));
});

app.get("/api/seasons/:seasonId/locations", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    seasonId: req.params.seasonId,
    role: req.query.role || null,
    outcome: req.query.outcome || null
  }).filter((row) => row.latitude !== null && row.longitude !== null);

  const byCity = rows.reduce((acc, row) => {
    const key = `${row.city}-${row.region}-${row.country}`;
    if (!acc[key]) {
      acc[key] = {
        city: row.city,
        region: row.region,
        country: row.country,
        latitude: row.latitude,
        longitude: row.longitude,
        contestant_count: 0,
        contestants: []
      };
    }
    acc[key].contestant_count += 1;
    acc[key].contestants.push({
      person_id: row.person_id,
      name: row.name,
      final_role: row.final_role,
      exit_type: row.exit_type,
      winner: row.winner,
      season_number: row.season_number
    });
    return acc;
  }, {});

  res.json(Object.values(byCity));
});

app.get("/api/people/:personId", (req, res) => {
  const data = loadData();
  const person = data.people.find((p) => p.id === req.params.personId);
  if (!person) {
    res.status(404).json({ error: "Person not found" });
    return;
  }

  const participationRows = data.participations
    .filter((p) => p.person_id === person.id)
    .map((participation) => {
      const season = data.seasons.find((s) => s.id === participation.season_id);
      const franchise = season ? data.franchises.find((f) => f.id === season.franchise_id) : null;
      return {
        ...participation,
        season_title: season ? season.title : "Unknown season",
        season_number: season ? season.season_number : null,
        franchise_name: franchise ? franchise.name : null,
        country: franchise ? franchise.country : null
      };
    });

  const locationRows = data.person_locations
    .filter((pl) => pl.person_id === person.id)
    .map((pl) => {
      const location = data.locations.find((l) => l.id === pl.location_id);
      const source = data.sources.find((s) => s.id === pl.source_id) || null;
      return {
        ...pl,
        location,
        source
      };
    });

  const locationIds = new Set(locationRows.map((row) => row.id));
  const participationIds = new Set(participationRows.map((row) => row.id));

  const claims = data.source_claims
    .filter((claim) => {
      if (claim.entity_type === "person_locations") {
        return locationIds.has(claim.entity_id);
      }
      if (claim.entity_type === "participations") {
        return participationIds.has(claim.entity_id);
      }
      return false;
    })
    .map((claim) => {
      const source = data.sources.find((s) => s.id === claim.source_id) || null;
      return {
        ...claim,
        source
      };
    });

  res.json({
    person,
    participations: participationRows,
    locations: locationRows,
    claims
  });
});

app.get("/api/statistics", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });
  const participationIds = new Set(rows.map((r) => r.participation_id));

  const stats = {
    contestants: rows.length,
    // Roles at the start and at the end of the game: recruitment turns Faithfuls into Traitors.
    traitors: rows.filter((r) => r.final_role === "traitor").length,
    faithfuls: rows.filter((r) => r.final_role === "faithful").length,
    starting_traitors: rows.filter((r) => r.starting_role === "traitor").length,
    starting_faithfuls: rows.filter((r) => r.starting_role === "faithful").length,
    winners: rows.filter((r) => r.winner).length,
    cities: new Set(rows.filter((r) => r.city).map((r) => r.city)).size,
    countries: new Set(rows.filter((r) => r.country).map((r) => r.country)).size,
    seasons: new Set(rows.map((r) => r.season_id)).size,
    franchises: new Set(rows.map((r) => r.franchise_id)).size,
    unplaced: rows.filter((r) => r.latitude === null || r.longitude === null).length,
    votes: (data.votes || []).filter((v) => participationIds.has(v.voter_participation_id) || participationIds.has(v.target_participation_id)).length,
    votes_between: (data.votes || []).filter((v) => participationIds.has(v.voter_participation_id) && participationIds.has(v.target_participation_id)).length,
    // What the analytics tabs have to work with, so tabs with nothing to show can be hidden.
    roles: rows.filter((r) => ["faithful", "traitor"].includes(r.final_role)).length,
    places: rows.filter((r) => r.city || r.region).length,
    exits: rows.filter((r) => r.exit_type && r.exit_type !== "unknown").length
  };

  res.json(stats);
});

app.get("/api/filter-context", (req, res) => {
  const data = loadData();
  const franchisesById = indexById(data.franchises);

  let seasons = data.seasons;
  if (req.query.country) {
    seasons = seasons.filter((season) => {
      const franchise = franchisesById[season.franchise_id];
      return franchise && franchise.country === req.query.country;
    });
  }
  if (req.query.seasonId && req.query.seasonId !== "all") {
    seasons = seasons.filter((season) => season.id === req.query.seasonId);
  }

  const seasonFranchiseIds = new Set(seasons.map((season) => season.franchise_id));
  const hosts = [...new Set(data.franchises.filter((franchise) => seasonFranchiseIds.has(franchise.id)).map((franchise) => franchise.host).filter(Boolean))];
  const venues = [...new Set(seasons.map((season) => season.filming_location).filter(Boolean))];

  res.json({
    hosts,
    venues,
    // Seasons in this selection that have not passed the source cross-checks
    unverified: seasons.filter((season) => season.data_status === "unverified").map((season) => season.title)
  });
});

app.get("/api/seasons/:seasonId/statistics", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, { seasonId: req.params.seasonId });

  const stats = {
    contestants: rows.length,
    traitors: rows.filter((r) => r.final_role === "traitor").length,
    faithfuls: rows.filter((r) => r.final_role === "faithful").length,
    winners: rows.filter((r) => r.winner).length,
    cities: new Set(rows.filter((r) => r.city).map((r) => r.city)).size,
    countries: new Set(rows.filter((r) => r.country).map((r) => r.country)).size
  };

  res.json(stats);
});

app.get("/api/leaderboard", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  }).filter((row) => row.city);

  const byCity = {};
  rows.forEach((row) => {
    const key = `${row.city}, ${row.country}`;
    if (!byCity[key]) {
      byCity[key] = {
        city: row.city,
        region: row.region,
        country: row.country,
        total_contestants: 0,
        traitors_count: 0,
        faithfuls_count: 0,
        winners_count: 0,
        contestants: []
      };
    }
    byCity[key].total_contestants += 1;
    if (row.final_role === "traitor") byCity[key].traitors_count += 1;
    if (row.final_role === "faithful") byCity[key].faithfuls_count += 1;
    if (row.winner) byCity[key].winners_count += 1;
    byCity[key].contestants.push({
      participation_id: row.participation_id,
      person_id: row.person_id,
      name: row.name,
      final_role: row.final_role,
      season_title: row.season_title,
      winner: row.winner
    });
  });

  const ranked = Object.values(byCity).sort((a, b) => b.total_contestants - a.total_contestants || a.city.localeCompare(b.city));
  res.json(ranked);
});

app.get("/api/outcome-funnel", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });

  const count = (predicate) => rows.filter(predicate).length;
  res.json({
    total: rows.length,
    starting_roles: {
      faithful: count((row) => row.starting_role === "faithful"),
      traitor: count((row) => row.starting_role === "traitor"),
      not_recorded: count((row) => !row.starting_role || row.starting_role === "unknown")
    },
    outcomes: {
      murder: count((row) => row.exit_type === "murder"),
      banishment: count((row) => row.exit_type === "banishment"),
      quit: count((row) => row.exit_type === "quit"),
      removed: count((row) => row.exit_type === "removed"),
      eliminated: count((row) => row.exit_type === "eliminated"),
      finalists: count((row) => row.exit_type === "finale" || row.winner),
      winners: count((row) => row.winner)
    },
    // Neither an exit nor the final is recorded, so every group adds up to the whole cast.
    not_recorded: count((row) => !["murder", "banishment", "quit", "removed", "eliminated", "finale"].includes(row.exit_type) && !row.winner)
  });
});

// Per season: how each starting role fared, when players left and how, and how many places the cast came from.
function advancedAnalytics(rows) {
  const median = (values) => {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  const groupBy = (keyFor) => rows.reduce((groups, row) => {
    const key = keyFor(row);
    (groups[key] ||= []).push(row);
    return groups;
  }, {});

  // Seasons in broadcast order (franchise, then season number), each labelled with its title.
  const bySeason = Object.values(groupBy((row) => row.season_id))
    .sort((a, b) => (a[0].franchise_name || "").localeCompare(b[0].franchise_name || "") || a[0].season_number - b[0].season_number);

  // How each role fared, per season, by the role a player ended with: that is recorded for nearly everyone,
  // while a third of the seasons don't say who started as a Traitor. The median needs a recorded episode for
  // at least half of those who left; otherwise there is none.
  const roleStats = (group, role) => {
    const players = group.filter((row) => row.final_role === role);
    const left = players.filter((row) => !row.winner && row.exit_type !== "finale");
    const episodes = left.map((row) => row.exit_episode).filter(Number.isFinite);
    return {
      players: players.length,
      exit_episode: episodes.length * 2 >= left.length ? median(episodes) : null,
      finalists: players.filter((row) => row.winner || row.exit_type === "finale").length,
      won: players.filter((row) => row.winner).length
    };
  };
  const roles = bySeason.map((group) => ({
    season_title: group[0].season_title, season_country: group[0].season_country,
    faithful: roleStats(group, "faithful"),
    traitor: roleStats(group, "traitor")
  })).filter((r) => r.faithful.players || r.traitor.players);

  // When players left: one row per episode, one count per way of leaving. The final counts finalists and winners.
  const EXITS = ["murder", "banishment", "quit", "removed", "eliminated", "finale"];
  const exitOf = (row) => (row.winner ? "finale" : row.exit_type);
  const leaving = rows.filter((row) => EXITS.includes(exitOf(row)));
  const eliminations = {
    columns: EXITS.filter((exit) => leaving.some((row) => exitOf(row) === exit)),
    rows: Object.entries(groupBy((row) => String(row.exit_episode ?? "")))
      .filter(([, group]) => group.some((row) => EXITS.includes(exitOf(row))))
      .map(([episode, group]) => ({
        episode: episode === "" ? null : Number(episode),
        counts: Object.fromEntries(EXITS.map((exit) => [exit, group.filter((row) => exitOf(row) === exit).length]))
      }))
      .sort((a, b) => (a.episode ?? Infinity) - (b.episode ?? Infinity))
  };

  // null, not 0, where nobody's city (or region) is recorded.
  const distinct = (group, field) => new Set(group.map((row) => row[field]).filter(Boolean)).size || null;
  const diversity = bySeason
    .map((group) => ({ season_title: group[0].season_title, season_country: group[0].season_country, contestants: group.length, cities: distinct(group, "city"), regions: distinct(group, "region") }))
    .filter((r) => r.cities || r.regions);

  return { roles, eliminations, diversity };
}

app.get("/api/advanced-analytics", (req, res) => {
  const data = loadData();
  const rows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });
  res.json(advancedAnalytics(rows));
});

const roundKey = (v) => `${v.season_id}|${v.episode}|${v.round || 1}`; // revotes are their own round

// Voting figures for the filtered cast (participantRows). Filters choose whose votes are counted, never what
// a round looked like: majorities and the rounds returned always use every vote cast in that round.
function votingAnalytics(data, participantRows) {
  const allowedPartIds = new Set(participantRows.map((p) => p.participation_id));
  const partMap = indexById(data.participations);
  const peopleMap = indexById(data.people);
  const seasonsById = indexById(data.seasons);
  const franchisesById = indexById(data.franchises);
  const votes = data.votes || [];
  const matches = (v) => allowedPartIds.has(v.voter_participation_id) || allowedPartIds.has(v.target_participation_id);
  const roundsInScope = new Set(votes.filter(matches).map(roundKey));
  const roundVotes = votes.filter((v) => roundsInScope.has(roundKey(v)));

  const tallies = {};
  roundVotes.forEach((v) => {
    const tally = (tallies[roundKey(v)] ||= {});
    tally[v.target_participation_id] = (tally[v.target_participation_id] || 0) + 1;
  });

  const contestantStats = {};
  participantRows.forEach((p) => {
    contestantStats[p.participation_id] = {
      participation_id: p.participation_id,
      person_id: p.person_id,
      name: p.name,
      starting_role: p.starting_role,
      final_role: p.final_role,
      season_id: p.season_id,
      season_title: p.season_title,
      season_country: p.season_country,
      votes_cast: 0,
      correct_traitor_votes: 0,
      votes_on_faithfuls: 0,
      votes_on_unknown: 0,
      votes_received: 0,
      majority_aligned_votes: 0
    };
  });

  roundVotes.forEach((v) => {
    const voter = contestantStats[v.voter_participation_id];
    const target = contestantStats[v.target_participation_id];
    if (target) target.votes_received += 1;
    if (!voter) return;

    voter.votes_cast += 1;
    const targetRole = roleAtEpisode(partMap[v.target_participation_id], v.episode);
    if (targetRole === "traitor") voter.correct_traitor_votes += 1;
    else if (targetRole === "faithful") voter.votes_on_faithfuls += 1;
    else voter.votes_on_unknown += 1;
    // In a tie, a vote for any of the tied names is with the majority.
    const tally = tallies[roundKey(v)];
    if (tally[v.target_participation_id] === Math.max(...Object.values(tally))) voter.majority_aligned_votes += 1;
  });

  // A rate needs votes behind it: null, not 0%, for someone who never voted.
  const rate = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);
  // Unknown target roles are mostly recruited Traitors whose recruitment episode isn't recorded, so leaving
  // them out (or counting them as misses) understates accuracy. Past one vote in ten there is no rate.
  const roleRate = (part, c) => (c.votes_on_unknown > c.votes_cast * 0.1 ? null : rate(part, c.votes_cast - c.votes_on_unknown));
  // Judged on the whole season's votes: in Portugal every vote for a Traitor is one of the unknown ones, so a
  // player with none of those isn't 0% accurate.
  const seasonVotes = {};
  votes.forEach((v) => {
    const season = (seasonVotes[v.season_id] ||= { cast: 0, unknown: 0 });
    season.cast += 1;
    if (!roleAtEpisode(partMap[v.target_participation_id], v.episode)) season.unknown += 1;
  });
  const contestants = Object.values(contestantStats);
  contestants.forEach((c) => {
    c.roles_recorded = (seasonVotes[c.season_id]?.unknown || 0) <= (seasonVotes[c.season_id]?.cast || 0) * 0.1;
    c.accuracy_rate = c.roles_recorded ? roleRate(c.correct_traitor_votes, c) : null;
    c.false_accusation_rate = c.roles_recorded ? roleRate(c.votes_on_faithfuls, c) : null;
    c.majority_alignment_rate = rate(c.majority_aligned_votes, c.votes_cast);
  });
  const sum = (field, rows = contestants) => rows.reduce((total, c) => total + c[field], 0);
  const countries = [...new Set(contestants.filter((c) => c.votes_cast).map((c) => c.season_country))].map((country) => {
    const rows = contestants.filter((c) => c.votes_cast && c.season_country === country);
    const total = { country, seasons: new Set(rows.map((c) => c.season_id)).size };
    ["votes_cast", "correct_traitor_votes", "votes_on_faithfuls", "votes_on_unknown"].forEach((field) => { total[field] = sum(field, rows); });
    total.accuracy_rate = roleRate(total.correct_traitor_votes, total);
    return total;
  });
  const totalVotes = sum("votes_cast");

  return {
    summary: {
      total_votes_cast: totalVotes,
      traitor_detection_accuracy: rate(sum("correct_traitor_votes"), totalVotes),
      false_accusation_rate: rate(sum("votes_on_faithfuls"), totalVotes),
      unknown_role_rate: rate(sum("votes_on_unknown"), totalVotes),
      total_contestants: participantRows.length
    },
    countries: countries.sort((a, b) => (b.accuracy_rate ?? -1) - (a.accuracy_rate ?? -1) || b.votes_cast - a.votes_cast),
    contestants: contestants.sort((a, b) => b.votes_cast - a.votes_cast || b.accuracy_rate - a.accuracy_rate),
    // Whole rounds; `matches` marks the votes by or for someone in the filtered cast.
    raw_votes: roundVotes.map((v) => {
      const voterPart = partMap[v.voter_participation_id];
      const targetPart = partMap[v.target_participation_id];
      const season = seasonsById[v.season_id];
      return {
        id: v.id,
        matches: matches(v),
        season_id: v.season_id,
        season_title: season?.title || v.season_id,
        season_country: franchisesById[season?.franchise_id]?.country || null,
        season_number: season?.season_number ?? null,
        season_aired: season?.first_aired || null,
        episode: v.episode,
        round: v.round || 1,
        vote_type: v.vote_type,
        voter_person_id: voterPart ? voterPart.person_id : null,
        voter_name: voterPart ? peopleMap[voterPart.person_id]?.name : "Unknown",
        voter_role: roleAtEpisode(voterPart, v.episode) || "unknown",
        target_person_id: targetPart ? targetPart.person_id : null,
        target_name: targetPart ? peopleMap[targetPart.person_id]?.name : "Unknown",
        target_role: roleAtEpisode(targetPart, v.episode) || "unknown",
        target_exit_type: targetPart ? targetPart.exit_type : null,
        target_exit_episode: targetPart ? targetPart.exit_episode : null
      };
    })
  };
}

app.get("/api/voting-analytics", (req, res) => {
  const data = loadData();
  res.json(votingAnalytics(data, getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  })));
});

// Labels build_dataset.js writes for every event; anything else is a note from the source worth showing.
const ROUTINE_LABEL = /^(Entered the game as an? |Left the game \(|Selected as an original Traitor$|Recruited to the Traitors$|Won the game$)/;

// One player's game: an entry per season and episode, with what happened, how they voted and who named
// them. It returns facts, not sentences, so the client can put them in the interface language.
function playerTimeline(data, personId) {
  const parts = data.participations.filter((p) => p.person_id === personId);
  const partMap = indexById(data.participations);
  const peopleMap = indexById(data.people);
  const seasonsById = indexById(data.seasons);
  const player = (partId, episode) => ({
    person_id: partMap[partId]?.person_id ?? null,
    name: peopleMap[partMap[partId]?.person_id]?.name ?? null,
    role: roleAtEpisode(partMap[partId], episode) || "unknown"
  });

  return parts
    .map((part) => ({ part, season: seasonsById[part.season_id] }))
    .sort((a, b) => a.season.season_number - b.season.season_number)
    .flatMap(({ part, season }) => {
      const episodes = {};
      const at = (episode) => (episodes[episode ?? ""] ||= { season_title: season.title, episode: episode ?? null, events: [], votes_cast: [], votes_received: [] });
      (data.game_events || [])
        .filter((e) => e.actor_participation_id === part.id || e.target_participation_id === part.id) // a recruit is the target
        .sort((a, b) => (a.event_order || 1) - (b.event_order || 1))
        .forEach((e) => {
          const label = e.metadata?.label || "";
          at(e.episode).events.push({ type: e.event_type, role: e.result, note: ROUTINE_LABEL.test(label) ? null : label || null });
        });
      (data.votes || []).forEach((v) => {
        const revote = (v.round || 1) > 1;
        if (v.voter_participation_id === part.id) at(v.episode).votes_cast.push({ ...player(v.target_participation_id, v.episode), revote });
        if (v.target_participation_id === part.id) at(v.episode).votes_received.push({ ...player(v.voter_participation_id, v.episode), revote });
      });
      // An exit without a known episode has no event; it still belongs in the player's game.
      const EXIT_EVENT = { murder: "murdered", banishment: "banishment", quit: "quit", removed: "removed", eliminated: "eliminated", finale: "finale" };
      const exit = part.winner ? "winner" : EXIT_EVENT[part.exit_type];
      if (exit && !Object.values(episodes).some((e) => e.events.some((event) => event.type === exit))) {
        at(part.exit_episode).events.push({ type: exit, role: part.exit_type, note: part.note || null });
      }
      return Object.values(episodes).map((e) => ({ ...e, final_role: part.final_role })).sort((a, b) => (a.episode ?? Infinity) - (b.episode ?? Infinity));
    });
}

app.get("/api/people/:personId/timeline", (req, res) => {
  const data = loadData();
  const person = data.people.find((p) => p.id === req.params.personId);
  if (!person) {
    res.status(404).json({ error: "Person not found" });
    return;
  }
  res.json({ person, timeline: playerTimeline(data, person.id) });
});

app.get("/api/voting-graph", (req, res) => {
  const data = loadData();
  const participantRows = getParticipantRows(data, {
    country: req.query.country || null,
    seasonId: req.query.seasonId || "all",
    role: req.query.role || null,
    outcome: req.query.outcome || null
  });

  const allowedPartIds = new Set(participantRows.map((p) => p.participation_id));
  const seasonsById = indexById(data.seasons);
  const nodes = participantRows.map((p) => ({
    id: p.participation_id,
    person_id: p.person_id,
    name: p.name,
    role: p.final_role,
    starting_role: p.starting_role,
    winner: p.winner,
    placement: p.placement,
    season_id: p.season_id,
    season_title: p.season_title,
    season_country: p.season_country,
    season_aired: seasonsById[p.season_id]?.first_aired || null,
    city: p.city
  }));

  const linkMap = {};
  (data.votes || []).forEach((v) => {
    if (allowedPartIds.has(v.voter_participation_id) && allowedPartIds.has(v.target_participation_id)) {
      const key = `${v.voter_participation_id}->${v.target_participation_id}`;
      if (!linkMap[key]) {
        linkMap[key] = {
          source: v.voter_participation_id,
          target: v.target_participation_id,
          value: 0,
          episodes: []
        };
      }
      linkMap[key].value += 1;
      linkMap[key].episodes.push(v.episode);
    }
  });

  res.json({
    nodes,
    links: Object.values(linkMap)
  });
});

function startServer(preferredPort) {
  const server = app.listen(preferredPort, () => {
    console.log(`Reality competition analytics app running on http://localhost:${preferredPort}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      const nextPort = preferredPort + 1;
      console.warn(`Port ${preferredPort} is in use. Retrying on ${nextPort}...`);
      startServer(nextPort);
      return;
    }

    throw error;
  });
}

if (require.main === module) {
  startServer(basePort);
}

module.exports = { roleAtEpisode, getParticipantRows, advancedAnalytics, votingAnalytics, playerTimeline };
