// Builds data/international-verified.json: rosters for non-English Traitors editions, read from each
// season's contestant table on Wikipedia (English or local-language edition, pinned to the revision read).
//
// Nothing is filled in that the table doesn't state: no hometown → null (placed at country level),
// no entry episode → null. Each season is checked against SEASONS[].expect (cast size and winners, from
// the franchise overview at https://en.wikipedia.org/wiki/The_Traitors); a mismatch is reported and the
// season is left out rather than guessed.

const fs = require('fs');
const path = require('path');
const { FRANCHISES, SEASONS } = require('./data/international-sources.js');

const OUT_FILE = path.join(__dirname, 'data', 'international-verified.json');
const CACHE_DIR = path.join(__dirname, '.cache', 'wikipedia');
const UA = { 'User-Agent': 'traitors-analytics-dataset-builder/1.0' };

const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const cellText = (html) => decode(html
  .replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<(?:br|hr)\s*\/?>|<\/li>\s*<li[^>]*>/g, ' / ').replace(/<[^>]+>/g, ''))
  .replace(/\s*\[[a-z]{2,3}\]/g, '').replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function tableGrid(tableHtml) {
  const grid = [];
  const rows = tableHtml.split(/<tr\b[^>]*>/).slice(1);
  rows.forEach((rowHtml, r) => {
    // A pure header row whose cells claim rowspan into a data row (a source markup slip) spans only itself.
    const headerOnly = !/<td\b/.test(rowHtml) && !/scope="row"/.test(rowHtml) && /<td\b/.test(rows[r + 1] || '');
    grid[r] = grid[r] || [];
    let c = 0;
    for (const m of rowHtml.matchAll(/<(t[hd])\b([^>]*)>([\s\S]*?)(?=<t[hd]\b|<\/tr>|<\/table>|$)/g)) {
      while (grid[r][c] !== undefined) c++;
      const colspan = +(m[2].match(/colspan="(\d+)"/) || [0, 1])[1];
      const rowspan = headerOnly ? 1 : +(m[2].match(/rowspan="(\d+)"/) || [0, 1])[1];
      const bg = (m[2].match(/bgcolor="#?([0-9a-f]{6})"|background(?:-color)?:\s*#([0-9a-f]{6})/i) || []).slice(1).find(Boolean);
      const refs = [...m[3].matchAll(/href="#(cite_note-[^"]+)"/g)].map((x) => x[1]);
      const links = [...m[3].matchAll(/href="\/wiki\/([^"#?]+)"/g)].map((x) => decodeURIComponent(x[1]).replace(/_/g, ' '));
      const cell = { tag: m[1], text: cellText(m[3]), bg: bg ? bg.toLowerCase() : null, refs, links };
      for (let dr = 0; dr < rowspan; dr++) {
        grid[r + dr] = grid[r + dr] || [];
        for (let dc = 0; dc < colspan; dc++) grid[r + dr][c + dc] = cell;
      }
      c += colspan;
    }
  });
  return grid;
}

async function fetchPage(lang, page) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, `${lang}_${page}`.replace(/[^\p{L}\p{N}]+/gu, '_') + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const url = `https://${lang}.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text|revid&page=${encodeURIComponent(page)}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    const body = await res.text();
    if (res.ok && body.startsWith('{')) {
      const json = JSON.parse(body);
      if (json.error) throw new Error(`${lang}:${page}: ${json.error.info}`);
      fs.writeFileSync(file, body);
      await sleep(3000);
      return json;
    }
    if (attempt === 5) throw new Error(`${lang}:${page}: HTTP ${res.status}`);
    await sleep(15000 * attempt);
  }
}

// --- Multilingual vocabulary ------------------------------------------------------------------
const TRAITOR = /тёмн|темн|traitor|petolli|verr[aä]der|forr[æa]der|förrädare|zrád|petturi|traîtr|zdraj|traid|trădăt|áruló|предател|зрадни|προδότ|בוגד|traditor|izdajni|reetur/i;
const FAITHFUL = /светл|faithful|loyal|lojal|getrouw|bondgeno|věrn|uskollinen|fiel|fiéis|leal|loial|hűséges|ártatlan|верн|лоял|вірн|πιστ|נאמן|trogen|trogna|innocent|ustaal|lojaln/i;
const NO_ROLE = /^(none|žádná|ingen|—|-|n\/a)$/i;
const EXIT_WORDS = [
  ['winner', /winner|^won|vinder|vinner|vinnare|winnares|gewonnen|vítěz|voitt|gagnant|winnaar|zwyci|vencedor|ganador|vincit|câștig|győztes|nyertes|победит|переможе|νικητ|זוכ|pobedni|võitja/i],
  ['removed', /^dsq$|removed|disqualif|diskvalif|vyloučen|exclu|usunię|expuls|squalific|descalific|eltávolít|отстран|hjemsendt av produksjonen/i],
  ['quit', /вышл|вышел|выбыл|left for medical|feladta|vertrokken|quit|left the|walked|withdr|forlod|lämnade|hoppade av|odstoup|vetäyt|keskeyt|gestopt|abandon|zrezygn|desisti|ritirat|retras|kilép|напусн|покину|αποχώρ|פרש|odusta|lahkus|trakk seg|udtrådt|opgav/i],
  ['finale', /финалист|nem nyerhetett|sijoittunut|runner|finalist|tvåa|^trea|tweede plaats|derde plaats|andenplads|tredjeplads|second|troisième|deuxième|conseil final|druh|třetí|toinen|kolmas|tweede|derde|segund|tercer|secondo|terzo|andraplats|tredjeplats|második|harmadik|endgame|final round/i],
  ['murder', /устран|killed by traitor|eliminert av (forræder|bøddel)|élimin[ée]+\s*\(traîtres\)|zavrazd|megöl|vergiftigd|murder|myrdet|mördad|zavražd|murhat|vermoord|zamordowan|assassin|asesinad|ucis|uccis|meggyilkol|убит|вбит|δολοφον|נרצח|ubijen|mõrva|ermordet/i],
  ['banishment', /изгна|élimin[ée]+\s*\(conseil\)|banish|forvist|förvisad|vyhnan|karkotet|verbann|wygnan|banid|desterrad|bandit|alungat|száműz|kiszavaz|изгон|прогон|вигна|εξορ|הודח|прогнан|izbačen|bann|pagenda/i],
  ['eliminated', /élimin[ée]+ \(épreuve|eliminat|vyřazen|uitgeschakeld|eliminad/i]
];
const EPISODE_NUM = /(?:episode|episodio|episódio|epizod[ae]?|odcinek|odc\.|avsnitt|jakso|afl\.?|aflevering|ép\.?|ep\.?|folge|епизод|епізод|επεισόδιο|פרק)\s*(\d+)/i;

const HEADERS = {
  name: /^(участни|contestant|name|navn|nimi|deltager|deltagare|soutěžící|participant|uczestnik|nome|concursante|concorrente|szereplő|deelnemer|играч|учасни)/i,
  age: /^(age|alder|ikä|wiek|idade|edad|età|věk)/i,
  from: /^(from|residence|hometown|procedencia|origem|bosted|hjemsted)/i,
  occupation: /род деятельности|occupation|notability|beskæftigelse|kjent som|tunnettu|ocupa|professione|zawód/i,
  role: /^сторона|affiliation|^role|^rolle|^rol$|^rola|joukkue|equipo|afiliação|anslutning|příslušnost|deltager-rolle|^rôle/i,
  finish: /^итог|finish|grund til exit|^utfall|^tulos|^wynik|^resultado|^resultaat|^resultat|^posição|^statut|^stato|konec ve hře|^outcome/i,
  lastSeen: /last seen|hjemsendt|durée/i
};

function classifyExit(text) {
  for (const [exit, re] of EXIT_WORDS) if (re.test(text)) return exit;
  return null;
}

// "Faithful (ep 1–4) Traitor", "Loyal (1-2) puis Traître", "Lojal (Ep. 1–8)" → roles and recruit episode.
function parseRole(text) {
  const t = text.trim();
  if (!t || NO_ROLE.test(t)) return { start: null, final: null, recruited: null };
  const hasT = TRAITOR.test(t), hasF = FAITHFUL.test(t);
  if (hasT && !hasF) return { start: 'traitor', final: 'traitor', recruited: null };
  if (hasF && !hasT) return { start: 'faithful', final: 'faithful', recruited: null };
  if (!hasT && !hasF) return { start: null, final: null, recruited: null, unknown: t };
  const range = t.match(new RegExp(`(?:${FAITHFUL.source})[^\\d]{0,12}?(\\d+)\\s*[-–à]\\s*(\\d+)`, 'i'));
  return { start: 'faithful', final: 'traitor', recruited: range ? +range[2] : null };
}

function columnIndex(header, re) {
  const i = header.findIndex((h) => re.test(h));
  return i < 0 ? null : i;
}

// Contestant table with one row per player (most editions).
const RECRUITED_NOTE = /recruited in episode (\d+)|завербован[а-яё]* (?:в|во) (\d+)/i;

function parseStandard(grid, season, noteText = () => '') {
  const headerRow = grid.findIndex((row) => row && row.some((c) => HEADERS.name.test(c.text)));
  const header = grid[headerRow].map((c) => c.text);
  const col = Object.fromEntries(Object.entries(HEADERS).map(([k, re]) => [k, columnIndex(header, re)]));
  if (season.cols) Object.assign(col, season.cols);
  const players = new Map();
  for (const row of grid.slice(headerRow + 1)) {
    if (!row || row.every((c) => c === row[0]) || row.every((c) => c.tag === 'th' && HEADERS.name.test(c.text))) continue; // full-width notes, repeated headers
    const get = (k) => (col[k] == null || !row[col[k]] ? '' : row[col[k]].text);
    let name = get('name');
    if (!name) continue;
    let occupation = get('occupation') || null;
    let age = parseInt(get('age'), 10);
    // "Radovan (Radovan Oravkin) / 32 let, moderátor" (cs) · "Andreas Hamrén Österlund / Medium" (sv)
    const cz = name.match(/^[^(]+\(([^)]+)\)\s*\/\s*(\d+)\s*let,?\s*(.*)$/);
    if (cz) { name = cz[1]; age = +cz[2]; occupation = cz[3] || occupation; }
    else if (name.includes(' / ')) { const [n, ...rest] = name.split(' / '); name = n; occupation = occupation || rest.join(' / '); }
    const paren = name.match(/^(.+?)\s*\(([^)]+)\)$/); // "Bart Kaëll (zanger)"
    if (paren && season.nameParenIsOccupation) { name = paren[1]; occupation = occupation || paren[2]; }
    name = name.replace(/\s+/g, ' ').trim();

    let role = parseRole(get('role'));
    const recruitNote = (row[col.role]?.refs || []).map(noteText).join(' ').match(RECRUITED_NOTE);
    if (recruitNote && role.final === 'traitor') role = { start: 'faithful', final: 'traitor', recruited: +(recruitNote[1] || recruitNote[2]) };
    if (season.roleColors) { const r = season.roleColors[row[0]?.bg]; role = { start: r || null, final: r || null, recruited: null }; }
    const finishText = `${get('finish')} ${get('lastSeen')}`.trim();
    const exit = classifyExit(finishText);
    const epMatch = finishText.match(EPISODE_NUM);
    const durée = get('lastSeen').match(/(\d+)\s*(?:à|–|-)\s*(\d+)/);
    let epOut = durée ? +durée[2] : epMatch ? +epMatch[1] : /^\d+$/.test(get('lastSeen')) ? +get('lastSeen') : null;
    if (!epOut) { const nums = get('finish').match(/\d+/g); if (nums && !/\d+(st|nd|rd|th)/.test(get('finish'))) epOut = +nums[nums.length - 1]; }
    const epIn = durée ? +durée[1] : null;

    const prev = players.get(name); // Norway lists a recruited player once per role
    if (prev) { prev.roleText += ' ' + get('role'); prev.role = parseRole(prev.roleText); continue; }
    const from = get('from'); // "Bilbao/Cambrils" names two places: keep neither
    players.set(name, { name, age: Number.isFinite(age) ? age : null, from: from && !from.includes('/') ? from : null, occupation, role, roleText: get('role'), exit, epIn, epOut, finishText });
  }
  return [...players.values()];
}

// Episode grid (Flanders, Hungary): one column per episode, the player's last filled cell is how they left.
function parseGrid(grid, season) {
  const epLike = (row) => (row || []).filter((c) => /^(afl\.\s*)?\d+\.?$/i.test(c.text)).length;
  const header = grid.reduce((best, row) => (epLike(row) > epLike(best) ? row : best), []);
  const epCols = header.map((c, i) => ({ i, ep: parseInt(c.text.replace(/^afl\.\s*/i, ''), 10) })).filter((x) => Number.isFinite(x.ep));
  const nameCol = season.cols?.name ?? 1;
  const roleCol = season.cols?.role ?? null;
  const players = [];
  const seen = new Set(); // a rowspan'd name cell spans continuation rows of the same player
  for (const row of grid) {
    if (!row || row[nameCol]?.tag === 'th' || !row[nameCol]?.text || seen.has(row[nameCol])) continue;
    seen.add(row[nameCol]);
    const cells = epCols.map(({ i, ep }) => ({ ep, text: row[i]?.text || '' })).filter((c) => c.text && !/^reünie$/i.test(c.text));
    const exitCell = cells.find((c) => classifyExit(c.text) && !FAITHFUL.test(c.text) && !TRAITOR.test(c.text));
    const roles = cells.map((c) => (TRAITOR.test(c.text) ? 'traitor' : FAITHFUL.test(c.text) ? 'faithful' : null)).filter(Boolean);
    const roleText = roleCol != null ? row[roleCol].text : '';
    let role = roleCol != null ? parseRole(roleText) : { start: roles[0] || null, final: roles[roles.length - 1] || null, recruited: null };
    if (roleCol == null && role.start === 'faithful' && role.final === 'traitor') {
      const firstT = cells.find((c) => TRAITOR.test(c.text));
      role.recruited = firstT ? firstT.ep - 1 : null;
    }
    const rank = row[0]?.text || '';
    // Flanders ranks: "Win." won; "Ver." lost the final to the Traitors (no exit cell, still in at the end)
    const exit = exitCell ? classifyExit(exitCell.text) : /^win/i.test(rank) ? 'winner' : /^ver\.?$/i.test(rank) ? 'finale' : null;
    let name = row[nameCol].text, occupation = null;
    const paren = name.match(/^(.+?)\s*\(([^)]+)\)$/);
    if (paren && season.nameParenIsOccupation) { name = paren[1]; occupation = paren[2]; }
    players.push({ name, age: null, from: null, occupation, role, roleText, exit, epIn: null, epOut: exitCell ? exitCell.ep : null, finishText: exitCell?.text || rank });
  }
  return players;
}

const sameName = (a, b) => a.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L} ]/gu, '').trim() ===
  b.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L} ]/gu, '').trim();

async function main() {
  const out = { retrieved_at: new Date().toISOString(), franchises: FRANCHISES, seasons: [], rejected: [] };
  for (const season of SEASONS) {
    const { parse } = await fetchPage(season.lang, season.page);
    const tables = parse.text.match(/<table[^>]*class="[^"]*wikitable[\s\S]*?<\/table>/g) || [];
    const grid = tableGrid(tables[season.table] || '');
    const notesHtml = parse.text.replace(/&#95;/g, '_'); // footnote ids are HTML-escaped
    const noteText = (id) => { const m = notesHtml.match(new RegExp(`<li id="${id}"[^>]*>([\\s\\S]*?)</li>`)); return m ? cellText(m[1]) : ''; };
    const players = season.format === 'grid' ? parseGrid(grid, season) : parseStandard(grid, season, noteText);
    if (season.roles === 'final') {
      // The table shows where each player ended up, not whether a Traitor was original or recruited.
      for (const p of players) if (p.role.final === 'traitor') p.role = { start: null, final: 'traitor', recruited: null };
    }
    const finalEp = season.episodes ?? (Math.max(...players.map((p) => p.epOut || 0)) || null);
    const problems = [];
    for (const p of players) {
      Object.assign(p, season.fix?.[p.name] || {});
      if (p.exit === 'winner' || (p.exit === 'finale' && !p.epOut)) p.epOut = p.epOut || finalEp;
      if (!p.exit) problems.push(`no exit for ${p.name} ("${p.finishText}")`);
      if (p.role.unknown) problems.push(`unknown role for ${p.name} ("${p.role.unknown}")`);
      // Keep the source's wording for the less common exits.
      if (p.note === undefined) p.note = ['quit', 'removed', 'eliminated'].includes(p.exit) || /bøddel/i.test(p.finishText) ? p.finishText : null;
    }
    const winners = players.filter((p) => p.exit === 'winner').map((p) => p.name);
    const { count, winners: expectWinners } = season.expect;
    if (count != null && players.length !== count) problems.push(`cast ${players.length}, expected ${count}`);
    const surname = (n) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).pop();
    const tokens = (n) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).sort().join(' '); // Hungarian family-name-first order
    const missing = expectWinners.filter((w) => !winners.some((n) => sameName(n, w) || surname(n) === surname(w) || tokens(n) === tokens(w)));
    if (missing.length || winners.length !== expectWinners.length) problems.push(`winners [${winners.join(', ')}], expected [${expectWinners.join(', ')}]`);

    const label = `${season.id} (${season.lang}:${season.page} #${season.table})`;
    if (problems.length) {
      console.log(`✗ ${label}\n    ${problems.join('\n    ')}`);
      out.rejected.push({ id: season.id, problems });
      continue;
    }
    console.log(`✓ ${label}: ${players.length} players, winners ${winners.join(', ')}`);
    out.seasons.push({
      id: season.id, franchise_id: season.franchise_id, number: season.number, episodes: finalEp,
      filming_location: season.filming_location ?? null, first_aired: season.first_aired ?? null, last_aired: season.last_aired ?? null,
      source_page: `https://${season.lang}.wikipedia.org/w/index.php?oldid=${parse.revid}`,
      official_sources: season.official_sources || [],
      // Same row layout as data/english-editions.js
      roster: players.map((p) => [p.name, p.age, p.from, null, p.occupation, p.role.start, p.role.final, p.role.recruited ?? null,
        p.exit, p.epIn, p.epOut, p.exit === 'winner' ? 1 : null, p.note])
    });
  }
  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 1));
  console.log(`\n${out.seasons.length} seasons verified, ${out.rejected.length} rejected → ${path.relative(__dirname, OUT_FILE)}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { parseRole, classifyExit, cellText, tableGrid, fetchPage };
