const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// app.js is a browser script that touches the DOM on load, so evaluate just the two helpers.
const source = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const pick = (name) => source.match(new RegExp(`function ${name}\\([^]*?\\n}\\n`))[0];
const context = { URL, window: { location: { href: "http://localhost:3000/" } } };
vm.runInNewContext(`${pick("esc")}${pick("safeUrl")}this.esc = esc; this.safeUrl = safeUrl;`, context);

test("esc neutralises markup in scraped values", () => {
  assert.strictEqual(context.esc(`<img src=x onerror="alert('x')">&`), "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;");
  assert.strictEqual(context.esc(null), "");
  assert.strictEqual(context.esc(7), "7");
});

test("safeUrl keeps http(s) links and drops script URLs", () => {
  assert.strictEqual(context.safeUrl("https://en.wikipedia.org/wiki/The_Traitors"), "https://en.wikipedia.org/wiki/The_Traitors");
  assert.strictEqual(context.safeUrl("javascript:alert(1)"), null);
  assert.strictEqual(context.safeUrl("data:text/html,hi"), null);
});
