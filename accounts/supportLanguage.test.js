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

test("recovery history ignores delayed results and supports a French retry", async () => {
  const pending = [];
  const box = { replaceChildren(...nodes) { this.nodes = nodes; } };
  const context = {
    auth: { currentUser: {} },
    api: () => new Promise((resolve, reject) => pending.push({ resolve, reject })),
    $: () => box,
    el: (tag, props) => ({ ...props, addEventListener(name, fn) { this.retry = fn; } }),
    dayText: (en, fr) => fr,
    recoveryCard: value => value,
  };
  runInNewContext(source.slice(source.indexOf("let recoveryLoad"), source.indexOf("const recoveryDate")), context);
  const first = context.loadRecoveries();
  const second = context.loadRecoveries();
  pending[1].reject(new Error("offline"));
  await second;
  assert.equal(box.nodes[1].textContent, "Réessayer");
  const retry = box.nodes[1].retry();
  pending[2].resolve({ asked: [] });
  await retry;
  const empty = box.nodes[0];
  assert.equal(empty.textContent, "Aucune demande pour le moment.");
  pending[0].resolve({ asked: ["old"] });
  await first;
  assert.equal(box.nodes[0], empty);
  const last = context.loadRecoveries();
  context.auth.currentUser = {};
  box.replaceChildren();
  pending[3].resolve({ asked: ["private"] });
  await last;
  assert.deepEqual(box.nodes, []);
});

test("leaving enrollment clears the key, QR image, link and code and invalidates pending setup", () => {
  const nodes = {
    "#setup-key": { textContent: "example" },
    "#setup-link": { href: "example", removeAttribute(key) { delete this[key]; } },
    "#setup-qr": { children: [1], replaceChildren() { this.children = []; } },
    "#setup-form": { code: "123456", reset() { this.code = ""; } },
    "#account-security": {}, "#open-twostep": {},
  };
  const context = { $: id => nodes[id], dayText: (en, fr) => fr };
  runInNewContext(source.slice(source.indexOf("let setupSecret"), source.indexOf("function setupLanguage")), context);
  runInNewContext("setupSecret = {}; clearEnrollment(); securityButtons(true);", context);
  assert.equal(runInNewContext("setupSecret", context), null);
  assert.equal(runInNewContext("enrollmentGeneration", context), 1);
  assert.equal(nodes["#setup-key"].textContent, "");
  assert.equal(nodes["#setup-link"].href, undefined);
  assert.equal(nodes["#setup-qr"].children.length, 0);
  assert.equal(nodes["#setup-form"].code, "");
  for (const id of ["#account-security", "#open-twostep"]) {
    assert.equal(nodes[id].disabled, true);
    assert.match(nodes[id].textContent, /activée/);
  }
  assert.match(source, /if \(view !== "twostep"\) clearEnrollment\(\)/);
});
