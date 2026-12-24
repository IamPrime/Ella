const test = require("node:test");
const assert = require("node:assert");
const { parseSeason } = require("../fetch_votes.js");

// A Swedish-style vote table: no section anchor, a "Röster" tally row, a "(x2)" double vote,
// a "-" for a player sitting out a revote, and one round whose listed votes disagree with its tally.
const row = (...cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const html = `<table class="wikitable">
  ${row("Avsnitt", "1", "2", "2")}
  ${row("Röster", "3-1", "3-1", "2")}
  ${row("Anna", "Bert", "Carl", "Carl")}
  ${row("Bert", "Carl", "Anna", "-")}
  ${row("Carl", "Bert (x2)", "Anna", "-")}
  ${row("Dana", "Bert", "Förvisad (Avsnitt 2)", "Förvisad (Avsnitt 2)")}
  ${row("Eva", "Bert", "Anna", "Carl")}
</table>`;
const season = { id: "s_test", roster: ["Anna Ek", "Bert Berg", "Carl Ås", "Dana Ny", "Eva Lind"].map((n) => [n]) };

test("international tables: tally label, (x2) votes and revotes are read; a round that disagrees with its tally is rejected", () => {
  const { votes, report } = parseSeason(season, html);
  // Episode 1: Bert 5 (Carl's vote counts twice) is not 3-1, so the round is rejected.
  assert.deepStrictEqual(report.rounds_rejected, ["ep 1 round 1: counts 5-1 ≠ stated tally 3-1"]);
  // Episode 2: Anna 3, Carl 1, then a revote (round 2) where the tied players sit out: Carl 2.
  assert.deepStrictEqual(votes.map((v) => [v.episode, v.round, v.voter, v.target]), [
    [2, 1, "Anna Ek", "Carl Ås"], [2, 1, "Bert Berg", "Anna Ek"], [2, 1, "Carl Ås", "Anna Ek"], [2, 1, "Eva Lind", "Anna Ek"],
    [2, 2, "Anna Ek", "Carl Ås"], [2, 2, "Eva Lind", "Carl Ås"]
  ]);
});
