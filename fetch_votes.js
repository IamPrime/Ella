// Collects round table votes for the verified seasons in data/english-editions.js from each season's
// Wikipedia "Elimination history" / "Voting history" table (votes recorded from the broadcast episodes),
// and writes data/english-votes.json for build_dataset.js.
//
// A round is kept only when every vote in it resolves to a rostered player AND the per-target counts
// match the "Vote" tally row printed in the same table. Anything else is reported, never guessed.

const fs = require('fs');
const path = require('path');
const { SEASONS } = require('./data/english-editions.js');

const OUT_FILE = path.join(__dirname, 'data', 'english-votes.json');
const CACHE_DIR = path.join(__dirname, '.cache', 'wikipedia'); // raw API responses, so re-runs don't re-fetch

// Short names the voting tables use that can't be derived from the contestant's full name.
const MANUAL_ALIASES = {
  s_us_3: { 'Bob TDQ': 'Bob the Drag Queen' },
  s_nz_3: { Elliot: 'Elliott Lam' } // the page's own tables spell it both ways
};
const UA = { 'User-Agent': 'traitors-analytics-dataset-builder/1.0' };

const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const cellText = (html) => decode(html
  .replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<\/li>\s*<li>/g, '|').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''))
  .replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

// Expands an HTML table into a grid of cell references, honouring rowspan/colspan.
function tableGrid(tableHtml) {
  const grid = [];
  const rows = tableHtml.match(/<tr[\s\S]*?<\/tr>/g) || [];
  rows.forEach((rowHtml, r) => {
    grid[r] = grid[r] || [];
    let c = 0;
    for (const m of rowHtml.matchAll(/<(t[hd])\b([^>]*)>([\s\S]*?)(?=<t[hd]\b|<\/tr>)/g)) {
      while (grid[r][c]) c++;
      const attrs = m[2];
      const colspan = +(attrs.match(/colspan="(\d+)"/) || [0, 1])[1];
      const rowspan = +(attrs.match(/rowspan="(\d+)"/) || [0, 1])[1];
      const cell = { tag: m[1], text: cellText(m[3]), id: `${r}:${c}` };
      for (let dr = 0; dr < rowspan; dr++) {
        grid[r + dr] = grid[r + dr] || [];
        for (let dc = 0; dc < colspan; dc++) grid[r + dr][c + dc] = cell;
      }
      c += colspan;
    }
  });
  return grid;
}

// Name aliases from the page's contestant table (e.g. 'Wilfred "Wilf" Webster') mapped to roster names.
function buildAliases(html, roster, manual = {}) {
  const rosterNames = roster.map((r) => r[0]);
  const byNorm = new Map(rosterNames.map((n) => [norm(n), n]));
  const aliases = new Map();
  const add = (alias, name) => {
    const k = norm(alias);
    if (!k) return;
    if (aliases.has(k) && aliases.get(k) !== name) aliases.set(k, null); // ambiguous
    else aliases.set(k, name);
  };
  const pageNames = [...html.matchAll(/<span class="fn">([\s\S]*?)<\/span>/g)].map((m) => cellText(m[1]));
  for (const full of [...new Set([...rosterNames, ...pageNames])]) {
    const nick = (full.match(/"([^"]+)"/) || [])[1];
    const plain = full.replace(/"[^"]+"\s*/g, '').replace(/\s+/g, ' ').trim();
    const parts = plain.split(' ');
    // Link a page name to the roster: exact, or same last name with a matching first name / nickname.
    const name = byNorm.get(norm(full)) || byNorm.get(norm(plain))
      || (nick && byNorm.get(norm(`${nick} ${parts.slice(1).join(' ')}`)))
      || rosterNames.find((n) => norm(n).split(' ').slice(-1)[0] === norm(parts.slice(-1)[0]) &&
        [parts[0], nick].filter(Boolean).some((f) => norm(n).startsWith(norm(f)) || norm(f).startsWith(norm(n).split(' ')[0])));
    if (!name) continue;
    add(full, name); add(plain, name); add(name, name);
    for (const first of [parts[0], nick, name.split(' ')[0], (name.match(/"([^"]+)"/) || [])[1]].filter(Boolean)) {
      add(first, name);
      const last = parts.length > 1 ? parts.slice(-1)[0] : name.split(' ').slice(-1)[0];
      add(`${first} ${last[0]}`, name); add(`${first} ${last[0]}.`, name);
    }
  }
  // A last name alone ("Ayan" for Chanel Ayan) only when no one else in the season shares it.
  const lastCounts = {};
  for (const n of rosterNames) { const l = norm(n).split(' ').pop(); lastCounts[l] = (lastCounts[l] || 0) + 1; }
  for (const n of rosterNames) { const l = norm(n).split(' ').pop(); if (lastCounts[l] === 1 && !aliases.has(l)) aliases.set(l, n); }
  // Everything but the last name ("Mary Jo", "Sarah Nicole", "Spicy Vee").
  for (const n of rosterNames) { const t = n.replace(/"[^"]+"\s*/g, '').split(' '); if (t.length > 2) add(t.slice(0, -1).join(' '), n); }
  for (const [alias, name] of Object.entries(manual)) aliases.set(norm(alias), name);
  return aliases;
}

async function fetchPageHtml(url) {
  const title = decodeURIComponent(url.split('/wiki/')[1]);
  const cacheFile = path.join(CACHE_DIR, `${title.replace(/[^\w-]+/g, '_')}.json`);
  let json = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : null;
  if (!json) {
    const api = `https://en.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text|revid&page=${encodeURIComponent(title)}`;
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(api, { headers: UA });
      if (res.status === 429 && attempt < 5) { await sleep(+(res.headers.get('retry-after') || 0) * 1000 || 15000 * attempt); continue; }
      if (!res.ok) throw new Error(`Wikipedia ${res.status} for ${title}`);
      json = await res.json();
      break;
    }
    if (!json.error) { fs.mkdirSync(CACHE_DIR, { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify(json)); }
    await sleep(3000);
  }
  if (json.error) throw new Error(`${title}: ${json.error.info}`);
  return { html: json.parse.text, revid: json.parse.revid, title: json.parse.title };
}

function findVotingTable(html) {
  for (const id of ['Elimination_history', 'Voting_history', 'Round_Table_history', 'Elimination_table']) {
    const i = html.indexOf(`id="${id}"`);
    if (i < 0) continue;
    const t = html.indexOf('<table', i);
    if (t >= 0) return html.slice(t, html.indexOf('</table>', t));
  }
  return null;
}

function parseSeason(season, html) {
  const report = { season_id: season.id, rounds_kept: 0, rounds_rejected: [], unresolved: new Set() };
  const table = findVotingTable(html);
  if (!table) { report.error = 'no voting table found'; return { votes: [], report }; }
  const grid = tableGrid(table);
  const aliases = buildAliases(html, season.roster, MANUAL_ALIASES[season.id]);
  const resolve = (t) => aliases.get(norm(t)) || null;

  const header = grid[0];
  // Columns are episode numbers; some pages label a round table that straddles two episodes "4/5"
  // (round table, then that night's murder) — the round table belongs to the first.
  const labelWidth = header.findIndex((cell) => /^\d+(\/\d+)?$/.test(cell.text));
  const episodeOf = (c) => parseInt(header[c]?.text, 10) || null;
  const voteRow = grid.find((row) => norm(row[0]?.text || '') === 'vote');
  if (!voteRow) { report.error = 'no Vote tally row'; return { votes: [], report }; }

  const players = [];
  const voteRowIndex = grid.indexOf(voteRow);
  grid.forEach((row, r) => {
    const label = row.slice(0, labelWidth).map((c) => c && c.text).filter(Boolean).pop();
    const name = label && resolve(label);
    if (name) players.push({ name, row });
    else if (r > voteRowIndex && label && row.length > labelWidth) report.unresolved.add(`row "${label}"`);
  });

  const votes = [];
  const seen = new Set();
  const roundsByEpisode = {};
  for (let c = labelWidth; c < voteRow.length; c++) {
    const tallyCell = voteRow[c];
    if (!tallyCell || seen.has(tallyCell.id)) continue;
    seen.add(tallyCell.id);
    const episode = episodeOf(c);
    const tally = tallyCell.text.split(/[–\-—]/).map((s) => +s.trim()).filter((n) => Number.isInteger(n) && n > 0);
    if (!episode || tally.length === 0) continue;
    const round = (roundsByEpisode[episode] = (roundsByEpisode[episode] || 0) + 1);

    const roundVotes = [];
    let problem = null;
    for (const p of players) {
      const cell = p.row[c];
      if (!cell || !cell.text) continue;
      // "Matthew (2)" / "Natalie (2x)": the player cast two votes (e.g. a won advantage).
      const multi = cell.text.match(/^(.*?)\s*\((\d)x?\)$/);
      const target = resolve(multi ? multi[1] : cell.text);
      if (target) for (let i = 0; i < (multi ? +multi[2] : 1); i++) roundVotes.push({ voter: p.name, target, ...(multi ? { note: `cast ${multi[2]} votes` } : {}) });
      else if (!/no vote|not in game|bribed|^banish$|^end( game)?$|eliminated|banished|murdered|immune|walked|quit|left|disqualified|winner|runner|none|^$/i.test(cell.text)) {
        report.unresolved.add(cell.text);
        problem = `unresolved vote "${cell.text}" by ${p.name}`;
      }
    }
    const counts = Object.values(roundVotes.reduce((a, v) => ((a[v.target] = (a[v.target] || 0) + 1), a), {})).sort((a, b) => b - a);
    const expected = [...tally].sort((a, b) => b - a);
    if (!problem && counts.join('-') !== expected.join('-')) problem = `counts ${counts.join('-') || 'none'} ≠ stated tally ${expected.join('-')}`;
    if (problem) { report.rounds_rejected.push(`ep ${episode} round ${round}: ${problem}`); continue; }
    report.rounds_kept++;
    for (const v of roundVotes) votes.push({ season_id: season.id, episode, round, ...v });
  }
  return { votes, report };
}

async function main() {
  const all = [];
  const pages = {};
  for (const season of SEASONS) {
    try {
      const page = await fetchPageHtml(season.source_page);
      const { votes, report } = parseSeason(season, page.html);
      pages[season.id] = { url: season.source_page, revid: page.revid };
      all.push(...votes.map((v) => ({ ...v, source_url: `https://en.wikipedia.org/w/index.php?oldid=${page.revid}` })));
      console.log(`${season.id}: ${votes.length} votes, ${report.rounds_kept} rounds kept` +
        (report.error ? `, ERROR ${report.error}` : '') +
        (report.rounds_rejected.length ? `\n   rejected: ${report.rounds_rejected.join('\n             ')}` : '') +
        (report.unresolved.size ? `\n   unresolved names: ${[...report.unresolved].join(', ')}` : ''));
    } catch (err) {
      console.log(`${season.id}: FAILED ${err.message}`);
    }
  }
  fs.writeFileSync(OUT_FILE, JSON.stringify({ retrieved_at: new Date().toISOString(), pages, votes: all }, null, 2) + '\n');
  console.log(`\n${all.length} votes written to ${path.relative(__dirname, OUT_FILE)}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
