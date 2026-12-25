// advancedAnalytics feeds How each role fared and When they left.
const test = require("node:test");
const assert = require("node:assert");
const { advancedAnalytics } = require("../server.js");

const row = (over) => ({ season_id: "s1", season_title: "Show 1", franchise_name: "Show", season_number: 1, final_role: "faithful", winner: false, exit_type: null, exit_episode: null, placement: null, city: null, region: null, ...over });

test("role medians leave out finalists; the grid counts winners in the finale column and keeps unknown episodes", () => {
  const { roles, eliminations } = advancedAnalytics([
    row({ exit_type: "murder", exit_episode: 2, placement: 9 }),
    row({ exit_type: "banishment", exit_episode: 4, placement: 7 }),
    row({ exit_type: "finale", exit_episode: 12, placement: 2 }),
    row({ final_role: "traitor", winner: true, exit_type: "finale", exit_episode: 12, placement: 1 }),
    row({ exit_type: "quit", exit_episode: null })
  ]);
  assert.deepStrictEqual(roles[0].faithful, { players: 4, exit_episode: 3, finalists: 1, won: 0 });
  assert.deepStrictEqual(roles[0].traitor, { players: 1, exit_episode: null, finalists: 1, won: 1 });
  assert.deepStrictEqual(eliminations.columns, ["murder", "banishment", "quit", "finale"]);
  assert.deepStrictEqual(eliminations.rows.map((r) => r.episode), [2, 4, 12, null]);
  assert.strictEqual(eliminations.rows[2].counts.finale, 2);
});
