import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeRegistry } from "../setup/fakes.js";
import { fromValue, loadStatus, renderStatus, pageLanguage, fixedIn } from "./page.js";
import { STATUS_DOC, publishStatus } from "./publish.js";
import { statusSummary, statusWords } from "./summary.js";

const NOW = "2026-10-28T12:00:00.000Z";
const now = () => new Date(NOW);
const ok = { ok: true };
const bad = { ok: false, detail: "the checkout answered 500" };
const shop = (shopId, checks, extra = {}) => ({ shopId, status: "live", pressName: `Secret ${shopId}`, health: { checkedAt: "2026-10-28T11:58:00.000Z", ok: true, checks }, ...extra });

test("the summary counts shops per part and names none", () => {
  const rows = [
    shop("press-alpha", { pages: ok, checkout: bad, webhook: ok, backup: ok }),
    shop("press-bravo", { pages: ok, checkout: ok, backup: ok }),
    shop("press-charlie", { pages: ok, checkout: ok, backup: ok }),
    shop("press-new", { pages: bad }, { status: "creating" }),
    { shopId: "press-unchecked", status: "live" },
  ];
  const summary = statusSummary(rows, { now });
  assert.equal(summary.overall, "some");
  assert.equal(summary.checkedAt, "2026-10-28T11:58:00.000Z");
  assert.deepEqual(summary.parts.map((p) => [p.id, p.state, p.affected, p.total]), [
    ["pages", "working", 0, 3], ["checkout", "some", 1, 3], ["errors", "none", 0, 0], ["webhook", "working", 0, 1], ["backup", "working", 0, 3],
  ]);
  assert.doesNotMatch(JSON.stringify(summary), /press-|Secret/, "no shop id or press name leaves the platform");
});

test("half or more shops in trouble is a problem across shops", () => {
  const summary = statusSummary([shop("a", { pages: bad }), shop("b", { pages: ok })], { now });
  assert.equal(summary.overall, "most");
  assert.equal(statusWords(summary, { now }).headline, "We're having a problem across shops.");
});

test("the page's words: all working, checks not started, and checks gone quiet", () => {
  const working = statusSummary([shop("a", { pages: ok, checkout: ok })], { now });
  const words = statusWords(working, { now });
  assert.equal(words.headline, "Everything is working.");
  assert.deepEqual(words.parts.map((p) => p.words), ["Working", "Working"], "parts no shop uses are left out");
  assert.equal(statusWords(null).headline, "Status checks haven't started yet.");
  const later = () => new Date("2026-10-28T13:00:00.000Z");
  assert.match(statusWords(working, { now: later }).headline, /can't confirm the current status/);
  const trouble = statusWords(statusSummary([shop("a", { checkout: bad }), shop("b", { checkout: ok }), shop("c", { checkout: ok })], { now }), { now });
  assert.equal(trouble.parts[0].words, "Trouble for 1 of 3 shops");

  const staleMasked = statusSummary([
    shop("old", { pages: ok }, { health: { checkedAt: "2026-10-28T10:00:00.000Z", ok: true, checks: { pages: ok } } }),
    shop("fresh", { pages: ok }, { health: { checkedAt: "2026-10-28T11:59:00.000Z", ok: true, checks: { pages: ok } } }),
  ], { now, platformChecks: { platformApi: { ok: true }, email: { ok: true } } });
  assert.equal(staleMasked.checkedAt, "2026-10-28T10:00:00.000Z", "uses oldest check timestamp");
  assert.ok(staleMasked.parts.some((p) => p.id === "platformApi" && p.state === "working"));
});

test("publishing saves the summary to the one public document", async () => {
  const registry = fakeRegistry();
  await registry.createShop("press-alpha", shop("press-alpha", { pages: ok }));
  const writes = [];
  const summary = await publishStatus({ registry, platform: { set: async (path, data) => void writes.push([path, data]) }, now });
  assert.deepEqual(writes, [[STATUS_DOC, summary]]);
  assert.equal(STATUS_DOC, "publicStatus/current");
});

test("the page reads the document over Firestore's address and draws it, escaping what it shows", async () => {
  const summary = statusSummary([shop("a", { pages: ok, checkout: bad }), shop("b", { pages: ok, checkout: ok }), shop("c", { pages: ok, checkout: ok })], { now });
  const toValue = (v) => (v === null ? { nullValue: null } : typeof v === "number" ? { integerValue: String(v) } : typeof v === "string" ? { stringValue: v }
    : Array.isArray(v) ? { arrayValue: { values: v.map(toValue) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } });
  const urls = [];
  const fetch = async (url) => { urls.push(url); return { status: 200, ok: true, json: async () => ({ fields: toValue(summary).mapValue.fields }) }; };
  const loaded = await loadStatus({ projectId: "lmb-platform-prod", fetch });
  assert.deepEqual(loaded, summary);
  assert.deepEqual(urls, ["https://firestore.googleapis.com/v1/projects/lmb-platform-prod/databases/(default)/documents/publicStatus/current"]);
  assert.equal(await loadStatus({ projectId: "p", fetch: async () => ({ status: 404 }) }), null);
  await assert.rejects(loadStatus({ projectId: "p", fetch: async () => ({ status: 500, ok: false }) }), /status 500/);

  const html = renderStatus(loaded, { now, locale: "en-CA" });
  assert.match(html, /tone-warn/);
  assert.match(html, /Checkout<\/span><strong[^>]*>Trouble for 1 of 3 shops/);
  assert.match(renderStatus(null, { error: new Error("x") }), /couldn't load the status/);
  const sneaky = { ...loaded, parts: [{ ...loaded.parts[0], name: "<img src=x>" }] };
  assert.doesNotMatch(renderStatus(sneaky, { now }), /<img/);
  assert.equal(fromValue({ booleanValue: true }), true);
});

test("the page never names a rival and loads only its own modules", () => {
  const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  for (const rival of ["big cartel", "bigcartel", "shopify", "squarespace", "etsy", "wix", "woocommerce"]) assert.ok(!page.toLowerCase().includes(rival));
  const scripts = [...page.matchAll(/import .* from "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scripts, ["./config.js", "./page.js"]);
});

test("problems: open ones above the headline, fixed ones in the last 90 days below, with the team's own words only", async () => {
  const { publicIncidents } = await import("../control-room/incidents.js");
  const { fixedIn } = await import("./page.js");
  const items = [
    { id: "a", title: "Checkout slow", area: "Checkout", state: "identified", openedAt: "2026-10-28T11:00:00.000Z", openedBy: "admin@example.com", timeline: [{ note: "Incident opened." }, { note: "A card company is slow." }, { note: "Marked identified." }] },
    { id: "b", title: "Emails late", area: "Email", state: "resolved", openedAt: "2026-10-20T10:00:00.000Z", resolvedAt: "2026-10-20T12:05:00.000Z", timeline: [{ note: "Incident opened." }, { note: "Every email went out by noon." }] },
    { id: "c", title: "Old one", state: "resolved", openedAt: "2026-06-01T10:00:00.000Z", resolvedAt: "2026-06-01T11:00:00.000Z", timeline: [] },
    { id: "d", title: "Quiet fix", state: "resolved", openedAt: "2026-10-27T10:00:00.000Z", resolvedAt: "2026-10-27T10:20:00.000Z", timeline: [{ note: "Marked resolved." }] },
  ];
  const shown = publicIncidents(items, { now });
  assert.deepEqual(shown.active, [{ title: "Checkout slow", area: "Checkout", state: "identified", openedAt: "2026-10-28T11:00:00.000Z", note: "A card company is slow." }]);
  assert.deepEqual(shown.past.map((i) => [i.title, i.writeUp]), [["Quiet fix", ""], ["Emails late", "Every email went out by noon."]]);
  assert.doesNotMatch(JSON.stringify(shown), /admin@example\.com/);
  assert.deepEqual(publicIncidents(null, { now }), { active: [], past: [] });

  assert.equal(fixedIn("2026-10-20T10:00:00Z", "2026-10-20T10:40:00Z"), "Fixed in 40 minutes");
  assert.equal(fixedIn("2026-10-20T10:00:00Z", "2026-10-20T12:05:00Z"), "Fixed in 2 hours 5 minutes");
  assert.equal(fixedIn("2026-10-20T10:00:00Z", "2026-10-20T11:00:00Z"), "Fixed in 1 hour");
  assert.equal(fixedIn("2026-10-20T10:00:00Z", "2026-10-23T10:00:00Z"), "Fixed in 3 days");

  const summary = { ...statusSummary([], { now }), checkedAt: NOW, incidents: shown };
  const html = renderStatus(summary, { now, locale: "en-CA" });
  assert.ok(html.indexOf("Checkout slow") < html.indexOf("class=\"headline"), "open problems come first");
  assert.match(html, /Past problems/);
  assert.match(html, /tone-warn">(?:<span class="cp-mark".*?<\/svg><\/span>)?<span>Shops are up\. We&#39;re fixing one problem\./, "an open problem never sits under Everything is working");
  assert.match(html, /Fixed in 2 hours 5 minutes/);
  assert.match(renderStatus({ ...summary, incidents: { active: [], past: [] } }, { now }), /No problems in the last 90 days/);
  assert.doesNotMatch(renderStatus({ ...summary, incidents: undefined }, { now }), /Past problems/, "an older summary shows no empty list");
  assert.match(renderStatus({ ...summary, incidents: { active: [{ title: "<b>x</b>", area: "A", openedAt: NOW, note: "" }], past: [] } }, { now }), /&lt;b&gt;x/);

  const writes = [];
  const state = { get: async (key) => (key === "controlIncidents" ? { items } : null) };
  const { republishStatus } = await import("./publish.js");
  const out = await republishStatus({ registry: fakeRegistry(), platform: { set: async (path, data) => void writes.push([path, data]) }, state, now });
  assert.equal(writes[0][0], STATUS_DOC);
  assert.equal(out.incidents.active[0].title, "Checkout slow");
});

test("the page reads in French when the address asks", () => {
  assert.equal(pageLanguage("?lang=fr"), "fr");
  const summary = { checkedAt: NOW, overall: "some", parts: [{ id: "checkout", name: "Checkout", state: "some", affected: 1, total: 3 }], incidents: { active: [], past: [] } };
  const html = renderStatus(summary, { now: () => new Date(NOW), lang: "fr" });
  assert.match(html, /Certaines boutiques ont des ennuis/);
  assert.match(html, /Caisse<\/span><strong[^>]*>Ennuis pour 1 boutique sur 3/);
  assert.match(html, /Aucun problème depuis 90 jours/);
  assert.equal(fixedIn("2026-12-22T00:00:00Z", "2026-12-22T02:05:00Z", "fr"), "Réglé en 2 heures 5 minutes");
  assert.match(renderStatus(null, { error: new Error("x"), lang: "fr" }), /Impossible de charger/);
});
