// Integrity checks for data/canonical-data.json (spec §19 validation rules). Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const data = require('../data/canonical-data.json');

test('ids are unique in every table', () => {
  for (const [table, rows] of Object.entries(data)) {
    assert.strictEqual(new Set(rows.map((r) => r.id)).size, rows.length, `duplicate ids in ${table}`);
  }
});

test('participations follow the game rules', () => {
  const seasons = Object.fromEntries(data.seasons.map((s) => [s.id, s]));
  for (const p of data.participations) {
    const where = `${p.id} (${p.season_id})`;
    if (p.winner) assert.strictEqual(p.placement, 1, `winner without placement 1: ${where}`);
    assert.ok(!(p.starting_role === 'traitor' && p.final_role === 'faithful'), `traitor became faithful: ${where}`);
    if (p.starting_episode != null && p.exit_episode != null) assert.ok(p.exit_episode >= p.starting_episode, `exit before entry: ${where}`);
    const eps = seasons[p.season_id].episode_count;
    if (eps && p.exit_episode != null) assert.ok(p.exit_episode <= eps, `exit after last episode: ${where}`);
  }
});

test('verified seasons only use the defined exit types', () => {
  const allowed = new Set(['winner', 'finale', 'banishment', 'murder', 'quit', 'removed', 'eliminated', null]);
  const verified = new Set(data.seasons.filter((s) => s.data_status === 'verified').map((s) => s.id));
  for (const p of data.participations.filter((p) => verified.has(p.season_id))) {
    assert.ok(allowed.has(p.exit_type), `unexpected exit_type "${p.exit_type}" on ${p.id}`);
  }
});

test('every verified season cites its source', () => {
  const verified = data.seasons.filter((s) => s.data_status === 'verified');
  assert.ok(verified.length > 0);
  for (const s of verified) {
    assert.ok(data.sources.some((src) => src.season_id === s.id && src.url), `no source for ${s.id}`);
  }
});

test('votes are between players of the same season who were still in the game', () => {
  const parts = Object.fromEntries(data.participations.map((p) => [p.id, p]));
  for (const v of data.votes) {
    const voter = parts[v.voter_participation_id];
    const target = parts[v.target_participation_id];
    assert.ok(voter && target, `unknown player in vote ${v.id}`);
    assert.strictEqual(voter.season_id, v.season_id, `voter from another season: ${v.id}`);
    assert.strictEqual(target.season_id, v.season_id, `target from another season: ${v.id}`);
    for (const p of [voter, target]) {
      if (p.exit_episode != null) assert.ok(v.episode <= p.exit_episode, `${v.id}: player ${p.id} had already left (ep ${p.exit_episode}) at ep ${v.episode}`);
    }
    assert.ok(v.source_url, `vote without source: ${v.id}`);
  }
});
