// Builds data/hometowns.json: a sourced place for contestants whose cast table gives no hometown.
//
// For each such contestant the season's own cast table is the starting point: if its name cell links to
// the contestant's Wikipedia article, that article's Wikidata item gives residence (P551) or, failing
// that, place of birth (P19), and the place's own coordinates (P625). Nothing is looked up by name
// search: no link, no place. An item that isn't a human (P31 Q5), a link whose title doesn't share a
// name with the contestant, or a place that is a whole country is skipped and stays at country level.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const english = require('./data/english-editions.js');
const { SEASONS: INTL_SOURCES } = require('./data/international-sources.js');
const { EDITIONS: UNVERIFIED } = require('./data/international-editions.js');
const intl = require('./data/international-verified.json');
const { tableGrid, fetchPage } = require('./fetch_international.js');

const OUT_FILE = path.join(__dirname, 'data', 'hometowns.json');
const CACHE_DIR = path.join(__dirname, '.cache', 'wikidata');
const UA = { 'User-Agent': 'traitors-analytics-dataset-builder/1.0' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COUNTRY_CLASSES = new Set(['Q6256', 'Q3624078', 'Q7275', 'Q3336843', 'Q185441']); // country, sovereign state, state, UK constituent country, EU member

const COUNTRY_NAMES = { 'Czech Republic': 'Czechia', 'Republic of Ireland': 'Ireland' }; // the app's names
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const tokens = (s) => norm(s).split(' ').filter((t) => t.length >= 3);

// The link in a contestant's name cell that names them: "Maxida Märak / Aktivist" links both the
// person and the occupation, so the title must share a name with the contestant.
function personLink(cell, name) {
  const own = new Set(tokens(name));
  return (cell.links || []).find((title) => !title.includes(':') && tokens(title.replace(/\s*\(.*\)$/, '')).some((t) => own.has(t))) || null;
}

// The cast table is the wikitable whose cells name the most roster players.
function castLinks(html, names) {
  const tables = html.match(/<table[^>]*class="[^"]*wikitable[\s\S]*?<\/table>/g) || [];
  let best = new Map();
  for (const table of tables) {
    const found = new Map();
    for (const row of tableGrid(table)) {
      for (const cell of row || []) {
        if (!cell) continue;
        const text = ` ${norm(cell.text)} `;
        for (const name of names) {
          if (found.has(name) || !text.includes(` ${norm(name)} `)) continue;
          const link = personLink(cell, name);
          if (link) found.set(name, link);
        }
      }
    }
    if (found.size > best.size) best = found;
  }
  return best;
}

async function getJson(url) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, crypto.createHash('sha1').update(url).digest('hex') + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    const body = await res.text();
    if (res.ok && body.startsWith('{')) {
      fs.writeFileSync(file, body);
      await sleep(1000);
      return JSON.parse(body);
    }
    if (attempt === 5) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(10000 * attempt);
  }
}

const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

// Wikipedia titles → Wikidata ids, following redirects.
async function itemsFor(lang, titles) {
  const out = new Map();
  for (const batch of chunks([...new Set(titles)], 50)) {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=${encodeURIComponent(batch.join('|'))}`;
    const { query } = await getJson(url);
    const alias = new Map();
    for (const { from, to } of [...(query.normalized || []), ...(query.redirects || [])]) alias.set(from, to);
    const byTitle = new Map((query.pages || []).map((p) => [p.title, p.pageprops?.wikibase_item]));
    for (const title of batch) {
      let t = title;
      for (let i = 0; i < 3 && alias.has(t); i++) t = alias.get(t);
      if (byTitle.get(t)) out.set(title, byTitle.get(t));
    }
  }
  return out;
}

async function entities(ids) {
  const out = {};
  for (const batch of chunks([...new Set(ids)], 50)) {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels&languages=en&ids=${batch.join('|')}`;
    Object.assign(out, (await getJson(url)).entities);
  }
  return out;
}

const values = (entity, prop) => (entity?.claims?.[prop] || []).filter((c) => c.rank !== 'deprecated' && c.mainsnak.datavalue);
const itemIds = (entity, prop) => values(entity, prop).map((c) => c.mainsnak.datavalue.value.id);
const label = (entity) => entity?.labels?.en?.value || null;
// The current value: none with an end date, preferred rank first (a residence, or Moscow's country today
// rather than the Duchy of Moscow).
const current = (entity, prop) => {
  const live = values(entity, prop).filter((c) => !c.qualifiers?.P582);
  return (live.find((c) => c.rank === 'preferred') || live[0])?.mainsnak.datavalue.value.id || null;
};

// Seasons with contestants the cast table leaves without a hometown, and where to read their links.
function pendingSeasons() {
  const list = [];
  for (const s of english.SEASONS) {
    const names = s.roster.filter((r) => !r[2] && !r[3]).map((r) => r[0]);
    if (names.length) list.push({ id: s.id, lang: 'en', page: decodeURIComponent(s.source_page.split('/wiki/')[1]).replace(/_/g, ' '), names });
  }
  for (const s of intl.seasons) {
    const names = s.roster.filter((r) => !r[2]).map((r) => r[0]);
    const src = INTL_SOURCES.find((x) => x.id === s.id);
    if (names.length && src) list.push({ id: s.id, lang: src.lang, page: src.page, names });
  }
  const verified = new Set([...english.SEASONS, ...intl.seasons].map((s) => s.id));
  for (const edition of UNVERIFIED) {
    const m = edition.source.url.match(/^https:\/\/(\w+)\.wikipedia\.org\/wiki\/(.+)$/);
    if (!m) continue; // not a Wikipedia page: no cast table to follow
    for (const def of edition.seasons) {
      const id = `s_${edition.franchise.id.replace('fr_', '').replace('_traitors', '')}_${def.number}`;
      if (!verified.has(id) && def.roster.length) list.push({ id, lang: m[1], page: decodeURIComponent(m[2]).replace(/_/g, ' '), names: def.roster.map((c) => c.name) });
    }
  }
  return list;
}

async function main() {
  const out = { retrieved_at: new Date().toISOString(), people: {}, skipped: {} };
  const skip = (seasonId, name, reason) => { out.skipped[`${seasonId}|${name}`] = reason; };
  const found = []; // { seasonId, name, lang, title }
  for (const season of pendingSeasons()) {
    const { parse } = await fetchPage(season.lang, season.page);
    const links = castLinks(parse.text, season.names);
    for (const name of season.names) {
      if (links.has(name)) found.push({ seasonId: season.id, name, lang: season.lang, title: links.get(name) });
      else skip(season.id, name, 'no article linked in the cast table');
    }
  }

  const qidOf = new Map();
  for (const lang of new Set(found.map((f) => f.lang))) {
    const items = await itemsFor(lang, found.filter((f) => f.lang === lang).map((f) => f.title));
    for (const [title, qid] of items) qidOf.set(`${lang}|${title}`, qid);
  }
  const people = await entities(found.map((f) => qidOf.get(`${f.lang}|${f.title}`)).filter(Boolean));

  const choice = new Map(); // person qid → { kind, place }
  for (const [qid, person] of Object.entries(people)) {
    if (!itemIds(person, 'P31').includes('Q5')) continue;
    const residence = current(person, 'P551');
    const birth = itemIds(person, 'P19')[0];
    choice.set(qid, [residence && { kind: 'based_in', place: residence }, birth && { kind: 'born_in', place: birth }].filter(Boolean));
  }
  const places = await entities([...choice.values()].flat().map((c) => c.place));
  const parents = await entities(Object.values(places).flatMap((p) => [current(p, 'P17'), current(p, 'P131')]).filter(Boolean));

  for (const f of found) {
    const qid = qidOf.get(`${f.lang}|${f.title}`);
    if (!qid) { skip(f.seasonId, f.name, `linked page "${f.title}" has no Wikidata item`); continue; }
    if (!choice.has(qid)) { skip(f.seasonId, f.name, `${qid} is not a person`); continue; }
    const pick = choice.get(qid).find(({ place }) => {
      const p = places[place];
      return p && label(p) && values(p, 'P625').length && !itemIds(p, 'P31').some((c) => COUNTRY_CLASSES.has(c)) && current(p, 'P17') !== place;
    });
    if (!pick) { skip(f.seasonId, f.name, `${qid} has no residence or birthplace below country level`); continue; }
    const p = places[pick.place];
    const { latitude, longitude } = values(p, 'P625')[0].mainsnak.datavalue.value;
    out.people[`${f.seasonId}|${f.name}`] = {
      kind: pick.kind, place: label(p), region: label(parents[current(p, 'P131')]), country: COUNTRY_NAMES[label(parents[current(p, 'P17')])] || label(parents[current(p, 'P17')]),
      latitude, longitude, wikidata: qid, place_qid: pick.place,
      article: `https://${f.lang}.wikipedia.org/wiki/${encodeURIComponent(f.title.replace(/ /g, '_'))}`
    };
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 1));
  const bySeason = {};
  for (const key of [...Object.keys(out.people), ...Object.keys(out.skipped)]) {
    const s = key.split('|')[0];
    bySeason[s] = bySeason[s] || { placed: 0, total: 0 };
    bySeason[s].total++;
    if (out.people[key]) bySeason[s].placed++;
  }
  for (const [s, { placed, total }] of Object.entries(bySeason)) console.log(`${s}: ${placed}/${total}`);
  console.log(`\n${Object.keys(out.people).length} placed, ${Object.keys(out.skipped).length} left at country level → ${path.relative(__dirname, OUT_FILE)}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { castLinks, personLink };
