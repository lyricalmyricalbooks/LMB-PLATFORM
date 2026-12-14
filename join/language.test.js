import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHOP_TYPES, PUBLISHES } from "../signup/form.js";
import { TOO_MANY_SENT, TOO_MANY_WRONG, NO_MATCH } from "../signup/signInCode.js";
import { frenchWords } from "./language.js";

test("French signup covers the form, business choices and sign-in recovery", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const copy = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, "").replace(/<[^>]*>/g, "|")
    .split("|").map(text => text.trim().replace("&rarr;", "→")).filter(text => /[A-Za-z]/.test(text));
  const shared = new Set(["Colophon", "English", "Français", "Français (Canada)", "Code", html.match(/id="form-address">([^<]+)/)[1], "Zines", "Services"]);
  for (const key of [...copy, ...SHOP_TYPES.flatMap(t => [t.label, t.line, t.tools]),
    ...PUBLISHES.options.map(o => o.id === "books" ? "Books and small presses" : o.label), TOO_MANY_SENT, TOO_MANY_WRONG, NO_MATCH]) {
    assert.ok(shared.has(key) || frenchWords[key]?.trim(), key);
  }
});
