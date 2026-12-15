const test = require("node:test");
const assert = require("node:assert");
const { TRANSLATIONS } = require("../public/i18n.js");

test("every UI language defines every English key with a non-empty string", () => {
  const keys = Object.keys(TRANSLATIONS.en);
  for (const [lang, table] of Object.entries(TRANSLATIONS)) {
    assert.deepStrictEqual(Object.keys(table).sort(), [...keys].sort(), `${lang} keys differ from en`);
    for (const key of keys) assert.ok(String(table[key]).trim(), `${lang}.${key} is empty`);
  }
});

test("non-Latin languages are written in their own script", () => {
  const scripts = { bg: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, el: /\p{Script=Greek}/u, he: /\p{Script=Hebrew}/u, hi: /\p{Script=Devanagari}/u, te: /\p{Script=Telugu}/u };
  for (const [lang, re] of Object.entries(scripts)) {
    for (const [key, value] of Object.entries(TRANSLATIONS[lang])) {
      assert.ok(re.test(value), `${lang}.${key} = "${value}" is not in the expected script`);
    }
  }
});
