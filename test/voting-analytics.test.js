// Filters choose whose votes are counted; they must not change what a round looked like.
const test = require("node:test");
const assert = require("node:assert");
const { getParticipantRows, votingAnalytics, playerTimeline } = require("../server.js");
const data = require("../data/canonical-data.json");

const analytics = (filters) => votingAnalytics(data, getParticipantRows(data, filters));

test("a role filter keeps whole rounds and every player's own rates", () => {
  const all = analytics({ seasonId: "s_uk_1" });
  const traitors = analytics({ seasonId: "s_uk_1", role: "traitor" });
  const episode2 = (result) => result.raw_votes.filter((v) => v.episode === 2).length;
  assert.strictEqual(episode2(traitors), episode2(all));
  assert.ok(traitors.raw_votes.some((v) => !v.matches));
  const byId = new Map(all.contestants.map((c) => [c.participation_id, c]));
  for (const c of traitors.contestants) assert.deepStrictEqual(c, byId.get(c.participation_id));
});

test("someone who never voted has no rate, rather than 0%", () => {
  const silent = analytics({ seasonId: "s_uk_1" }).contestants.filter((c) => !c.votes_cast);
  assert.ok(silent.length);
  for (const c of silent) assert.strictEqual(c.accuracy_rate, null);
});

test("a timeline has one entry per season and episode and accounts for every event and vote", () => {
  for (const { person_id: id } of data.participations.slice(0, 200)) {
    const timeline = playerTimeline(data, id);
    const keys = timeline.map((t) => `${t.season_title}|${t.episode}`);
    assert.strictEqual(new Set(keys).size, keys.length);
    const parts = new Set(data.participations.filter((p) => p.person_id === id).map((p) => p.id));
    assert.strictEqual(timeline.flatMap((t) => t.votes_cast).length, data.votes.filter((v) => parts.has(v.voter_participation_id)).length);
    assert.strictEqual(timeline.flatMap((t) => t.events).length, data.game_events.filter((e) => parts.has(e.actor_participation_id) || parts.has(e.target_participation_id)).length);
  }
});

test("no accuracy is given where the targets' roles are largely unrecorded", () => {
  const { countries } = analytics({});
  const by = (country) => countries.find((c) => c.country === country);
  assert.strictEqual(by("Portugal").accuracy_rate, null);
  assert.strictEqual(by("Canada").accuracy_rate, null);
  assert.strictEqual(by("Australia").accuracy_rate, 21);
  for (const c of countries) assert.strictEqual(c.correct_traitor_votes + c.votes_on_faithfuls + c.votes_on_unknown, c.votes_cast);
});

test("a player is not 0% accurate in a season that doesn't record its Traitors", () => {
  for (const c of analytics({ country: "Portugal" }).contestants) assert.strictEqual(c.accuracy_rate, null);
});
