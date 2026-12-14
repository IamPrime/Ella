// Looks up coordinates for every contestant hometown in data/english-editions.js and
// data/international-verified.json using OpenStreetMap
// Nominatim, and caches them in data/geocode-cache.json so the build never guesses coordinates.
// Re-run after adding seasons; only places missing from the cache are queried (1 request/second,
// per Nominatim's usage policy).

const fs = require('fs');
const path = require('path');
const english = require('./data/english-editions.js');
const INTL_FILE = path.join(__dirname, 'data', 'international-verified.json');
const international = fs.existsSync(INTL_FILE) ? require(INTL_FILE) : { franchises: [], seasons: [] };

const CACHE_FILE = path.join(__dirname, 'data', 'geocode-cache.json');
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};

// Most specific place the source states: hometown > region > the franchise's country.
// International rows carry no region, so their key includes the country ("Valencia, Spain").
// Queries try within the franchise's country first, then without it, for contestants living abroad
// (e.g. "Paris, France" on The Traitors Canada).
function placeFor(row, franchiseCountry, international = false) {
  const [, , hometown, region] = row;
  const country = franchiseCountry.replace(/\s*\(.*\)$/, ''); // "Belgium (Flanders)" -> "Belgium"
  if (hometown && international) return { key: `${hometown}, ${country}`, queries: [`${hometown}, ${country}`, hometown], country, precision: 'city' };
  if (hometown) {
    const key = [hometown, region].filter(Boolean).join(', ');
    return { key, queries: [`${key}, ${country}`, key], country, precision: 'city' };
  }
  if (region) return { key: region, queries: [`${region}, ${country}`, region], country, precision: 'region' };
  return { key: franchiseCountry, queries: [country], country, precision: 'country' };
}

function allPlaces() {
  const places = new Map();
  for (const [source, isIntl] of [[english, false], [international, true]]) {
    const countryOf = Object.fromEntries((source.FRANCHISES || source.franchises).map((f) => [f.id, f.country]));
    for (const season of source.SEASONS || source.seasons) {
      for (const row of season.roster) {
        const place = placeFor(row, countryOf[season.franchise_id], isIntl);
        places.set(place.key, place);
      }
    }
  }
  return places;
}

// City-level lookups are restricted to settlements, so "Cork" can't match a street called Cork Hill.
async function lookup(query, precision) {
  const feature = precision === 'city' ? '&featureType=settlement' : '';
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en${feature}&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'traitors-analytics-dataset-builder/1.0' } });
  if (!res.ok) throw new Error(`Nominatim ${res.status} for "${query}"`);
  const [hit] = await res.json();
  return hit || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const places = allPlaces();

  const unresolved = [];
  for (const place of places.values()) {
    if (cache[place.key]) continue;
    let hit = null;
    for (const q of place.queries) {
      hit = await lookup(q, place.precision);
      await sleep(1100);
      if (hit) break;
    }
    if (!hit) { unresolved.push(place.key); continue; }
    cache[place.key] = {
      label: place.key,
      precision: place.precision,
      country: hit.address?.country || place.country,
      region: hit.address?.state || hit.address?.region || hit.address?.county || null,
      latitude: Number(hit.lat),
      longitude: Number(hit.lon),
      osm_display_name: hit.display_name
    };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n');
    console.log(`ok   ${place.key} -> ${hit.display_name}`);
  }
  console.log(`\n${places.size} places, ${unresolved.length} unresolved${unresolved.length ? ': ' + unresolved.join('; ') : ''}`);
}

if (require.main === module) main().catch((err) => { console.error(err); process.exit(1); });
module.exports = { placeFor };
