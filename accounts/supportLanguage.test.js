import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");

test("the request heading belongs to support, not recovery", () => {
  assert.match(html, /id="requests-heading">Your requests<\/h3>\s*<div id="tickets"/);
  assert.equal(html.split('id="requests-heading"').length, 2);
});

test("switching ticket language updates messages and dates in place without replacing a draft", () => {
  const labels = [];
  const draft = { value: "Still writing" };
  const nodes = {
    "#reply-language": { value: "" },
    "#requests-heading": {},
    "#tickets": { draft },
  };
  const context = {
    $: id => nodes[id],
    dayText: (en, fr) => fr,
    document: { querySelectorAll: () => labels },
    el(tag, props) { labels.push(props); return props; },
  };
  runInNewContext(source.slice(source.indexOf("const ticketLabels"), source.indexOf("let ready = false", source.indexOf("const ticketLabels"))), context);
  const state = context.ticketState("answered");
  const byline = context.ticketByline({ from: "you", at: "2026-01-01T12:00:00Z" });
  context.translateTickets();
  assert.equal(state.textContent, "Réponse reçue");
  assert.match(byline.textContent, /^Vous · /);
  assert.equal(nodes["#tickets"].lang, "fr-CA");
  nodes["#reply-language"].value = "en";
  context.translateTickets();
  assert.equal(nodes["#requests-heading"].textContent, "Your requests");
  assert.equal(state.textContent, "Answered");
  assert.match(byline.textContent, /^You · /);
  assert.equal(nodes["#tickets"].draft, draft);
  assert.equal(draft.value, "Still writing");
});
