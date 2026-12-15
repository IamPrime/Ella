const test = require("node:test");
const assert = require("node:assert");
const { parseRole, classifyExit, cellText } = require("../fetch_international.js");

test("finish cells in several languages map to exit types", () => {
  assert.strictEqual(classifyExit("Murdered (Episode 2)"), "murder");
  assert.strictEqual(classifyExit("Vermoord in aflevering 8"), "murder");
  assert.strictEqual(classifyExit("Éliminée (Traîtres) Ép. 1 à 5"), "murder");
  assert.strictEqual(classifyExit("Éliminé (Conseil) Ép. 1 à 4"), "banishment");
  assert.strictEqual(classifyExit("Éliminée (Conseil final)"), "finale");
  assert.strictEqual(classifyExit("Förvisad (Avsnitt 1)"), "banishment");
  assert.strictEqual(classifyExit("Vinnare (avsnitt 8)"), "winner");
  assert.strictEqual(classifyExit("Tvåa (avsnitt 8)"), "finale");
  assert.strictEqual(classifyExit("Feladta a játékot"), "quit");
  assert.strictEqual(classifyExit("DSQ"), "removed");
  assert.strictEqual(classifyExit("Halállista"), null); // on the death list, not out of the game
});

test("role cells give starting role, final role and recruitment episode", () => {
  assert.deepStrictEqual(parseRole("Traitor"), { start: "traitor", final: "traitor", recruited: null });
  assert.deepStrictEqual(parseRole("Getrouwe"), { start: "faithful", final: "faithful", recruited: null });
  assert.deepStrictEqual(parseRole("TraitorFaithful (ep 1–4)"), { start: "faithful", final: "traitor", recruited: 4 });
  assert.deepStrictEqual(parseRole("Loyal (1-2) puis Traître"), { start: "faithful", final: "traitor", recruited: 2 });
  assert.deepStrictEqual(parseRole("Žádná"), { start: null, final: null, recruited: null });
});

test("cellText keeps multi-line cells apart", () => {
  assert.strictEqual(cellText("Singer<hr />Voice actor"), "Singer / Voice actor");
  assert.strictEqual(cellText("Writer<br/>Director"), "Writer / Director");
});
