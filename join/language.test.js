import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KINDS } from "../signup/kinds.js";
import { MAKING_ROWS, ROW_WORDS } from "../signup/making.js";
import { MARKETPLACE, NOTHING_FOUND, NOT_AN_ADDRESS, UNREACHABLE } from "../services/moving/oldShop.js";
import { TOO_MANY_SENT, TOO_MANY_WRONG, NO_MATCH } from "../signup/signInCode.js";
import { frenchWords, setupGuidance } from "./language.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const html = read("./index.html"), app = read("./app.js");

test("every word on the sign-up page, and every one its script says, has French", () => {
  const copy = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "|")
    .split("|").map((text) => text.trim()).filter((text) => /[A-Za-z]/.test(text));
  const boxes = [...html.matchAll(/(?:placeholder|aria-label)="([^"]+)"/g)].map((m) => m[1]);
  const said = [...app.matchAll(/word\((?:[^()"]*\? )?"((?:[^"\\]|\\.)*)"(?: : "((?:[^"\\]|\\.)*)")?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  const titles = [...app.match(/#making-title"\)\.textContent = (.*)/)[1].matchAll(/ "([A-Z][^"]+)"/g)].map((m) => m[1]);
  assert.ok(said.length > 40 && titles.length >= 5);
  const shared = new Set(["Colophon", "Français", "En français", "Step 1 of 3", "."]);
  for (const key of [...copy, ...boxes, ...said, ...titles, ...KINDS.map((k) => k.label), ...MAKING_ROWS.map((r) => r.label), ...Object.values(ROW_WORDS),
    TOO_MANY_SENT, TOO_MANY_WRONG, NO_MATCH, MARKETPLACE, NOTHING_FOUND, NOT_AN_ADDRESS, UNREACHABLE]) {
    assert.ok(shared.has(key) || frenchWords[key]?.trim(), key);
  }
});

test("no French word is left over from a page that has gone", () => {
  const making = read("../signup/making.js"), kinds = read("../signup/kinds.js"), codes = read("../signup/signInCode.js"), old = read("../services/moving/oldShop.js");
  const all = [html, app, making, kinds, codes, old].join("\n").replace(/&amp;/g, "&");
  assert.deepEqual(Object.keys(frenchWords).filter((key) => !all.includes(key)), []);
});

test("the choices and the next task agree in both languages", () => {
  for (const [picks, en, fr] of [
    [[], /skip.*set up/, /passer.*préparez/],
    [["prints"], /stock.*product/, /stocks.*produit/],
    [["books"], /ISBN.*book/, /ISBN.*livre/],
    [["booked"], /calendar.*service/, /calendrier.*service/],
    [["classes", "food"], /calendar.*product or service/, /calendrier.*produit ou un service/],
  ]) {
    for (const [french, expected] of [[false, en], [true, fr]]) {
      const { hint, next } = setupGuidance(picks, french);
      assert.match(hint + " " + next, expected);
    }
  }
});
