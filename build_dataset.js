// Builds data/canonical-data.json from:
//   - data/english-editions.js       verified UK/US/AU/NZ/CA editions and spin-offs (per-season sources)
//   - data/international-verified.json other editions, read from Wikipedia by fetch_international.js
//   - data/geocode-cache.json        coordinates for those hometowns (run geocode_locations.js first)
//   - data/hometowns.json            a residence or birthplace, from the contestant's linked Wikipedia
//                                    article's Wikidata item, where the cast table gives no hometown
//                                    (run fetch_hometowns.js)
//   - data/international-editions.js editions not yet verified (marked data_status "unverified")
//
//   - data/english-votes.json        round table votes for those seasons (run fetch_votes.js)
//   - data/international-votes.json  the same for Swedish, Greek and Portuguese seasons (fetch_votes.js)
//
// No data is generated here: votes come only from fetch_votes.js (tally-checked against the source),
// and recruitment events are only emitted when the source states the episode.

const fs = require('fs');
const path = require('path');
const english = require('./data/english-editions.js');
const { EDITIONS: international } = require('./data/international-editions.js');
const { placeFor } = require('./geocode_locations.js');
const INTL_FILE = path.join(__dirname, 'data', 'international-verified.json');
const intlVerified = fs.existsSync(INTL_FILE) ? require(INTL_FILE) : { retrieved_at: null, franchises: [], seasons: [] };
const geocode = require('./data/geocode-cache.json');
const HOMETOWNS_FILE = path.join(__dirname, 'data', 'hometowns.json');
const hometowns = fs.existsSync(HOMETOWNS_FILE) ? require(HOMETOWNS_FILE) : { people: {} };
const readVotes = (file) => (fs.existsSync(path.join(__dirname, 'data', file)) ? require(`./data/${file}`).votes : []);
// Both files come from fetch_votes.js; the international one covers the seasons in its INTERNATIONAL_VOTE_SEASONS.
const englishVotes = [...readVotes('english-votes.json'), ...readVotes('international-votes.json')];

const franchises = [];
const seasons = [];
const people = [];
const locations = [];
const personLocations = [];
const participations = [];
const sources = [];
const sourceClaims = [];
const gameEvents = [];
const votes = [];

const counters = { pl: 0, part: 0, claim: 0, evt: 0, v: 0 };
const partBySeasonName = new Map(); // "season_id|name" -> participation id, for linking votes
const nextId = (kind) => `${kind}_${++counters[kind]}`;

function slugifyId(name) {
  // Keeps letters from any script, so non-Latin names (e.g. Cyrillic) don't collapse to an empty id.
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
}

const locationIds = new Map();
function getOrCreateLocation(key, loc) {
  if (locationIds.has(key)) return locationIds.get(key);
  const id = `loc_${slugifyId(key)}`;
  locations.push({ id, city: loc.city, region: loc.region, country: loc.country, latitude: loc.latitude, longitude: loc.longitude, precision: loc.precision });
  locationIds.set(key, id);
  return id;
}

// One person record per contestant name within a franchise; the same name in another franchise
// stays a separate person (no cross-show entity resolution yet).
const personIds = new Set();
const personByFranchiseName = new Map();
function addPerson(name, franchiseId, occupation) {
  const key = `${franchiseId}|${name}`;
  if (personByFranchiseName.has(key)) return personByFranchiseName.get(key); // returning player
  let id = `p_${slugifyId(name)}`;
  if (personIds.has(id)) id = `p_${franchiseId.replace(/^fr_/, '')}_${slugifyId(name)}`;
  personByFranchiseName.set(key, id);
  personIds.add(id);
  people.push({ id, name, normalized_name: name.toLowerCase(), occupation: occupation || null });
  return id;
}

function addParticipation({ seasonId, personId, sourceId, c }) {
  const partId = nextId('part');
  participations.push({
    id: partId,
    season_id: seasonId,
    person_id: personId,
    starting_role: c.start,
    final_role: c.final,
    starting_episode: c.ep_in,
    exit_episode: c.ep_out,
    exit_type: c.exit,
    placement: c.place,
    winner: c.exit === 'winner',
    recruited_episode: c.recruited_ep ?? null,
    note: c.note || null
  });

  if (c.ep_in != null && c.start) {
    gameEvents.push({
      id: nextId('evt'), season_id: seasonId, episode: c.ep_in, event_order: 1,
      event_type: c.start === 'traitor' ? 'traitor_selected' : 'joined',
      actor_participation_id: partId, target_participation_id: null, result: c.start,
      metadata: { label: c.start === 'traitor' ? 'Selected as an original Traitor' : 'Entered the game as a Faithful', source_id: sourceId }
    });
  }
  if (c.recruited_ep != null) {
    gameEvents.push({
      id: nextId('evt'), season_id: seasonId, episode: c.recruited_ep, event_order: 2,
      event_type: 'traitor_recruited', actor_participation_id: null, target_participation_id: partId, result: 'traitor',
      metadata: { label: 'Recruited to the Traitors', source_id: sourceId }
    });
  }
  if (c.exit && c.ep_out != null) {
    const type = { winner: 'winner', murder: 'murdered', banishment: 'banishment', finale: 'finale', quit: 'quit', removed: 'removed', eliminated: 'eliminated' }[c.exit] || 'eliminated';
    gameEvents.push({
      id: nextId('evt'), season_id: seasonId, episode: c.ep_out, event_order: 3,
      event_type: type, actor_participation_id: partId, target_participation_id: null, result: c.exit,
      metadata: { label: c.exit === 'winner' ? 'Won the game' : c.note || `Left the game (${c.exit})`, source_id: sourceId }
    });
  }
  return partId;
}

// --- Verified editions (English-language, then international) -------------------------------
const countryOf = {};
const verifiedSets = [
  { retrievedAt: english.RETRIEVED_AT, franchises: english.FRANCHISES, seasons: english.SEASONS, international: false },
  { retrievedAt: intlVerified.retrieved_at, franchises: intlVerified.franchises, seasons: intlVerified.seasons, international: true }
];
for (const set of verifiedSets) {
  for (const f of set.franchises) {
    franchises.push(f);
    countryOf[f.id] = f.country;
  }
}

for (const set of verifiedSets) for (const s of set.seasons) {
  const franchise = set.franchises.find((f) => f.id === s.franchise_id);
  const sourceId = `src_${s.id.replace(/^s_/, '')}`;
  const unit = set.international || franchise.name.includes('New Blood') ? 'Season' : 'Series';
  sources.push({
    id: sourceId, url: s.source_page, source_type: 'reference', publisher: 'Wikipedia',
    retrieved_at: set.retrievedAt, title: `${franchise.name} — ${unit} ${s.number} results`,
    season_id: s.id
  });
  s.official_sources.forEach((url, i) => sources.push({
    id: `${sourceId}_official_${i + 1}`, url, source_type: 'official', publisher: franchise.network,
    retrieved_at: set.retrievedAt, title: `${franchise.name} ${s.number} — official page`, season_id: s.id
  }));
  seasons.push({
    id: s.id, franchise_id: s.franchise_id, season_number: s.number,
    title: `${franchise.name} ${s.number}`, slug: `${franchise.slug}-s${s.number}`,
    contestant_count: s.contestant_count ?? s.roster.length, episode_count: s.episodes, filming_location: s.filming_location,
    first_aired: s.first_aired, last_aired: s.last_aired, data_status: 'verified'
  });

  for (const row of s.roster) {
    const [name, age, hometown, region, occupation, start, final, recruited_ep, exit, ep_in, ep_out, place, note] = row;
    const personId = addPerson(name, s.franchise_id, occupation);

    const { key, precision } = placeFor(row, countryOf[s.franchise_id], set.international);
    const found = precision === 'country' ? hometowns.people[`${s.id}|${name}`] : null;
    const plId = nextId('pl');
    if (found) {
      // The cast table names no hometown; the contestant's own article (via Wikidata) does.
      const placeKey = `${found.place}, ${found.country}`;
      const locId = getOrCreateLocation(placeKey, { city: found.place, region: found.region, country: found.country, latitude: found.latitude, longitude: found.longitude, precision: 'city' });
      const wdSourceId = `src_wd_${found.wikidata}`;
      if (!sources.some((x) => x.id === wdSourceId)) {
        sources.push({ id: wdSourceId, url: found.article, source_type: 'reference', publisher: 'Wikipedia / Wikidata', retrieved_at: hometowns.retrieved_at, title: `${name} — Wikipedia (Wikidata ${found.wikidata})` });
      }
      personLocations.push({ id: plId, person_id: personId, location_id: locId, location_type: found.kind, is_primary: true, source_id: wdSourceId });
      sourceClaims.push({ id: nextId('claim'), source_id: wdSourceId, entity_type: 'person_locations', entity_id: plId, field: found.kind, value: placeKey, confidence: 0.8 });
    } else {
      const geo = geocode[key];
      if (!geo) throw new Error(`No geocode for "${key}" — run node geocode_locations.js`);
      const locId = getOrCreateLocation(key, { city: hometown || region || geo.country, region: geo.region, country: geo.country, latitude: geo.latitude, longitude: geo.longitude, precision: geo.precision });
      personLocations.push({ id: plId, person_id: personId, location_id: locId, location_type: 'based_in', is_primary: true, source_id: sourceId });
      sourceClaims.push({ id: nextId('claim'), source_id: sourceId, entity_type: 'person_locations', entity_id: plId, field: 'based_in', value: key, confidence: hometown ? 0.9 : 0.5 });
    }

    const partId = addParticipation({ seasonId: s.id, personId, sourceId, c: { start, final, recruited_ep, exit, ep_in, ep_out, place, note } });
    partBySeasonName.set(`${s.id}|${name}`, partId);
    sourceClaims.push({ id: nextId('claim'), source_id: sourceId, entity_type: 'participations', entity_id: partId, field: 'result', value: `${final || 'unknown'} / ${exit || 'unknown'}`, confidence: 0.9 });
    if (age != null) sourceClaims.push({ id: nextId('claim'), source_id: sourceId, entity_type: 'participations', entity_id: partId, field: 'age_at_filming', value: String(age), confidence: 0.9 });
  }
}

for (const v of englishVotes) {
  const voter = partBySeasonName.get(`${v.season_id}|${v.voter}`);
  const target = partBySeasonName.get(`${v.season_id}|${v.target}`);
  if (!voter || !target) throw new Error(`Vote references unknown player: ${JSON.stringify(v)}`);
  votes.push({
    id: nextId('v'), season_id: v.season_id, episode: v.episode, round: v.round,
    voter_participation_id: voter, target_participation_id: target,
    vote_type: v.round === 1 ? 'roundtable' : 'revote', source_id: `src_${v.season_id.replace(/^s_/, '')}`, source_url: v.source_url,
    note: v.note || null
  });
}

// --- International editions not yet verified ----------------------------------------------------
// Only editions/seasons the verified data doesn't cover, and never an empty roster. Contestants are
// placed at country level rather than at a guessed city.
const verifiedSeasonIds = new Set(seasons.map((s) => s.id));
for (const edition of international) {
  const pending = edition.seasons.filter((def) => def.roster.length &&
    !verifiedSeasonIds.has(`s_${edition.franchise.id.replace('fr_', '').replace('_traitors', '')}_${def.number}`));
  if (!pending.length) continue;
  if (!countryOf[edition.franchise.id]) franchises.push(edition.franchise);
  sources.push(edition.source);
  const d = edition.defaultLocation;
  for (const def of pending) {
    const seasonId = `s_${edition.franchise.id.replace('fr_', '').replace('_traitors', '')}_${def.number}`;
    seasons.push({
      id: seasonId, franchise_id: edition.franchise.id, season_number: def.number, title: def.title, slug: def.slug,
      contestant_count: def.contestant_count, filming_location: def.filming_location, data_status: 'unverified'
    });
    for (const c of def.roster) {
      const personId = addPerson(c.name, edition.franchise.id, c.occupation);
      const key = d.country;
      const locId = getOrCreateLocation(key, { city: d.country, region: null, country: d.country, latitude: d.lat, longitude: d.lon, precision: 'country' });
      const plId = nextId('pl');
      personLocations.push({ id: plId, person_id: personId, location_id: locId, location_type: 'based_in', is_primary: true, source_id: edition.source.id });
      sourceClaims.push({ id: nextId('claim'), source_id: edition.source.id, entity_type: 'person_locations', entity_id: plId, field: 'based_in', value: c.city || d.country, confidence: 0.3 });
      addParticipation({
        seasonId, personId, sourceId: edition.source.id,
        c: { start: c.start, final: c.final, recruited_ep: null, exit: c.exit, ep_in: c.ep_in, ep_out: c.ep_out, place: c.place, note: null }
      });
    }
  }
}

const output = {
  franchises, seasons, people, locations, person_locations: personLocations, participations,
  sources, source_claims: sourceClaims, game_events: gameEvents, votes
};
fs.writeFileSync(path.join(__dirname, 'data', 'canonical-data.json'), JSON.stringify(output, null, 2), 'utf8');

const verified = seasons.filter((s) => s.data_status === 'verified').length;
console.log(`Dataset written: ${franchises.length} franchises, ${seasons.length} seasons (${verified} verified), ` +
  `${people.length} people, ${locations.length} locations, ${participations.length} participations, ` +
  `${gameEvents.length} game events, ${votes.length} votes`);
