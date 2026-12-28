// The small account pages in French (accounts/pageFrench.js): every word on each page and every word its script writes
// has a French version, so a new line can't slip through in English.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHITCHATS_FR, COMMON_FR, CONNECT_AI_FR, INSTALL_FR, KEEP_FR, pageIsFrench, translator } from "./pageFrench.js";
import { SCOPES } from "../services/apps/scopes.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const PAGES = { keep: KEEP_FR, chitchats: CHITCHATS_FR, install: INSTALL_FR, "connect-ai": CONNECT_AI_FR };
/** Names that read the same in both languages. */
const SAME = new Set(["Chit Chats", "0"]);

/** The words a visitor sees in a page: text between tags, outside styles, scripts, drawings and comments. */
const pageWords = (html) => html
  .replace(/<!--[\s\S]*?-->|<(style|script|svg)\b[\s\S]*?<\/\1>/g, "<x>")
  .split(/<[^>]*>/).map((part) => part.trim()).filter((part) => part && /[\p{L}\d]/u.test(part));

for (const [name, words] of Object.entries(PAGES)) {
  const all = { ...words, ...COMMON_FR };
  test(`${name}: every word on the page has French`, () => {
    const html = read(`./${name}.html`);
    const missing = pageWords(html).filter((text) => !SAME.has(text) && !Object.hasOwn(all, text));
    assert.deepEqual(missing, []);
    for (const [, value] of html.matchAll(/ (?:title|aria-label)="([^"]+)"/g)) assert.ok(all[value], value);
  });
  test(`${name}: every word the script writes has French`, () => {
    const script = read(name === "connect-ai" ? "./connectAi.js" : `./${name}.js`);
    const asked = [...script.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1].replace(/\\'/g, "'")}"`));
    assert.ok(asked.length > 0);
    assert.deepEqual(asked.filter((text) => !all[text]), []);
    assert.doesNotMatch(script, /(?:textContent|status\.textContent) = "[A-Z]|fail\("[A-Z]|confirm\("/);
  });
}

test("every permission an app can ask for has French", () => {
  assert.deepEqual(Object.values(SCOPES).map((s) => s.words).filter((w) => !INSTALL_FR[w]), []);
});

test("the address wins, then the saved choice, then the browser", () => {
  assert.equal(pageIsFrench({ search: "?lang=fr", saved: "en", preferred: "en-CA" }), true);
  assert.equal(pageIsFrench({ search: "?lang=en", saved: "fr", preferred: "fr-CA" }), false);
  assert.equal(pageIsFrench({ saved: "fr", preferred: "en-CA" }), true);
  assert.equal(pageIsFrench({ preferred: "fr-CA" }), true);
  assert.equal(pageIsFrench({ preferred: "en-US" }), false);
});

test("filled-in words keep their values, and unknown words stay as written", () => {
  const line = "Chit Chats stopped accepting your details{why}. Press Change details to enter them again.";
  assert.match(translator(CHITCHATS_FR, true)(line, { why: " (12)" }), /vos renseignements \(12\)\. Appuyez/);
  assert.match(translator(CHITCHATS_FR, false)(line, { why: " (12)" }), /your details \(12\)\. Press/);
  assert.equal(translator(INSTALL_FR, true)("Something the server said"), "Something the server said");
});
