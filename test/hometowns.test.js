const test = require("node:test");
const assert = require("node:assert");
const { castLinks } = require("../fetch_hometowns.js");

// A Swedish-style cast table: the name cell links the person and their occupation, one contestant has
// no article, and a second wikitable (episode guide) names nobody.
const html = `
<table class="wikitable"><tr><th>Avsnitt</th></tr><tr><td><a href="/wiki/Youtuber">Youtuber</a></td></tr></table>
<table class="wikitable">
  <tr><th>Deltagare</th><th>Resultat</th></tr>
  <tr><td><a href="/wiki/Youtuber">Youtuber</a>: <a href="/wiki/Lucas_Simonsson">Lucas Simonsson</a> / Youtuber</td><td>Förvisad</td></tr>
  <tr><td><a href="/wiki/Bosse_Andersson_(fotbollsspelare)">Bosse Andersson</a> / Fotbollsspelare</td><td>Mördad</td></tr>
  <tr><td>Anna Svensson / <a href="/wiki/Sjuksk%C3%B6terska">Sjuksköterska</a></td><td>Vinnare</td></tr>
</table>`;

test("cast links follow only the article that names the contestant", () => {
  const links = castLinks(html, ["Lucas Simonsson", "Bosse Andersson", "Anna Svensson"]);
  assert.deepStrictEqual(Object.fromEntries(links), {
    "Lucas Simonsson": "Lucas Simonsson",
    "Bosse Andersson": "Bosse Andersson (fotbollsspelare)"
  });
});
