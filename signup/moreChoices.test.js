// The sign-up form asks a name, a kind of shop and a country. Everything already filled in or optional stays folded under
// "More choices", so new questions added there never make the form long again (22 December 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../join/index.html", import.meta.url), "utf8");
const form = page.slice(page.indexOf('id="start-form"'), page.indexOf("</form>", page.indexOf('id="start-form"')));
const from = form.indexOf('<details class="fd-more"'), to = form.indexOf("</details>", from);
const folded = form.slice(from, to), asked = form.slice(0, from) + form.slice(to);

test("optional and already filled in answers are folded, closed at first", () => {
  assert.ok(from > 0 && to > from);
  for (const id of ["catalogue-group", "starter-gallery", "zone-label", 'name="language"']) assert.ok(folded.includes(id), id);
  assert.doesNotMatch(form, /<details[^>]*\sopen/);
});

test("only the name and the country are fields outside it, beside the kind of shop and the terms", () => {
  const names = [...asked.matchAll(/<(?:input|select)[^>]*name="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(names, ["pressName", "country", "termsAccepted"]);
});
