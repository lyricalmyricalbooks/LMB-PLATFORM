// The plain words behind the scenes and on the Launch page (ui/runUi.js, ui/launchUi.js), without a page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JOBS } from "../services/jobs/index.js";
import { JOURNEYS, launchChecks } from "./launch.js";
import { LAUNCH_WORDS, journeyName, launchRows, shopIdsFrom } from "./ui/launchUi.js";
import { RUNS } from "../services/release-runner/githubRuns.js";
import { RUN_WORDS, runLine, runTitle } from "./ui/platformRunsUi.js";
import { JOB_NAMES, addressLine, addressSaid, agoWords, backupLine, latencyWords, modelName, renderHelper, savedWords, shareWords, shortVersion } from "./ui/runUi.js";

const NOW = Date.parse("2026-12-22T15:00:00Z");

test("every daily job has a few plain words, and no word is left for a job that's gone", () => {
  assert.deepEqual(Object.keys(JOB_NAMES).sort(), JOBS.map((job) => job.name).sort());
  for (const words of Object.values(JOB_NAMES)) assert.doesNotMatch(words, /\b(press|presses|webhook|sync|cron|sweep|API)\b/);
});

test("every launch check has its own words, in no system terms", () => {
  const keys = ["stripe", "connect-events", "billing-events", "email"].map((id) => ({ id, label: id, ready: false }));
  const checks = launchChecks({ keys, countries: [], reviews: {} }, [{ shopId: "t", pressName: "Test Press", status: "live" }, { shopId: "u", pressName: "Test Goods", status: "live", checkout: { ready: true } }]);
  for (const check of checks) assert.ok(LAUNCH_WORDS[check.id], check.id);
  const row = launchRows(checks, [{ pressName: "Test Press" }, { pressName: "Test Goods", checkout: { ready: true } }]).find((r) => r.id === "test-purchase");
  assert.equal(row.sub, "Still to try on Test Press.");
  assert.equal(launchRows([{ id: "new-one", label: "A new check", action: "Do it.", ready: false }])[0].title, "A new check");
  assert.deepEqual(new Set(JOURNEYS.map(journeyName)).size, 12);
  assert.equal(journeyName({ kind: "books", country: "CA", language: "fr-CA" }), "Bookshop, Canada, French");
});

test("shops are written by name, any case, once each; what matches nothing is said back", () => {
  const shops = [{ shopId: "kestrel", pressName: "Kestrel Books" }, { shopId: "moth-press", pressName: "Moth Press" }];
  assert.deepEqual(shopIdsFrom(" kestrel books, MOTH-PRESS, Kestrel Books, Nobody ,", shops), { ids: ["kestrel", "moth-press"], unknown: ["Nobody"] });
  assert.deepEqual(shopIdsFrom("", shops), { ids: [], unknown: [] });
});

test("a web address says how it is and who can change it", () => {
  assert.equal(addressSaid({ state: "live" }), "It opens.");
  assert.match(addressSaid({ state: "live", expiringSoon: true }), /runs out soon/);
  for (const state of ["securing", "connecting", "waiting_dns", "down"]) assert.doesNotMatch(addressSaid({ state }), /[_()]|DNS/i, state);
  assert.match(addressSaid(null), /no longer uses/);
  assert.equal(addressLine({ counts: { total: 3, down: 1 } }), "1 web address doesn’t open right now.");
  assert.equal(addressLine({ counts: { total: 3, down: 0, expiringSoon: 0, pending: 0 } }), "All 3 open right now.");
});

test("backups, versions and times in a few words", () => {
  assert.equal(backupLine({ counts: { totalLive: 4, failingOrStale: 1 } }), "1 shop has no fresh copy. The rest were copied last night.");
  assert.equal(shortVersion("1.2.146-gabcdef123456"), "1.2.146");
  assert.deepEqual([agoWords("2026-12-22T14:58:00Z", NOW), agoWords("2026-12-22T12:00:00Z", NOW), agoWords("2026-12-21T10:00:00Z", NOW), agoWords(null, NOW)], ["2 minutes ago", "3 hours ago", "yesterday", ""]);
});

test("the helper's figures are said plainly", () => {
  assert.deepEqual([shareWords(0, 10), shareWords(6, 418), shareWords(1, 5000), shareWords(1, 4), shareWords(0, 0)], ["none", "1.4%", "under 0.1%", "25%", "none"]);
  assert.deepEqual(["deepseek-ai/deepseek-v4.1-flash-maas", "gemini-3.1-flash-lite", "x/other"].map(modelName), ["DeepSeek", "Gemini", "other"]);
  assert.deepEqual([latencyWords(0, 0), latencyWords(-10, 2), latencyWords(Number.NaN, 2), latencyWords(840, 2), latencyWords(2400, 2)], ["", "", "", "420 ms", "1.2 s"]);
  assert.deepEqual([savedWords(0), savedWords(-100), savedWords(Number.NaN), savedWords(4500), savedWords(125_000)], ["", "", "", "under $0.01", "$0.13"]);
});

function fakeDom() {
  const makeNode = (tag) => ({
    tag,
    className: "",
    textContent: "",
    dataset: {},
    attrs: {},
    children: [],
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    append(...kids) {
      for (const kid of kids) {
        if (kid === null || kid === undefined || kid === false) continue;
        this.children.push(kid);
      }
    },
    remove() {},
  });
  const el = (tag, { dataset, ...props } = {}, ...kids) => {
    const node = makeNode(tag);
    Object.assign(node, props);
    if (dataset) Object.assign(node.dataset, dataset);
    node.append(...kids);
    return node;
  };
  const walk = (node, out = []) => {
    if (!node || typeof node !== "object") return out;
    out.push(node);
    for (const child of node.children ?? []) walk(child, out);
    return out;
  };
  const textOf = (node) => {
    if (typeof node === "string") return node;
    if (!node || typeof node !== "object") return "";
    return [node.textContent || "", ...(node.children ?? []).map(textOf)].filter(Boolean).join(" ");
  };
  return { makeNode, el, walk, textOf };
}

test("renderHelper shows per-model stats, repeated-text savings, Resting badge, legacy safety, and plain words", () => {
  const DEEPSEEK = "deepseek-ai/deepseek-v4.1-flash-maas";
  const GEMINI = "gemini-3.1-flash-lite";
  const { makeNode, el, walk, textOf } = fakeDom();
  const prevDocument = globalThis.document;
  globalThis.document = { createElementNS: (_ns, tag) => makeNode(tag) };
  try {
    // Healthy view with per-model metrics and savings.
    const healthy = renderHelper({
      el,
      view: {
        calls: 12,
        failed: 1,
        seconds: 2,
        savedMicros: 125_000,
        byModel: {
          [DEEPSEEK]: { calls: 10, failed: 1, micros: 9000, savedMicros: 100_000, totalMs: 4200 },
          [GEMINI]: { calls: 2, failed: 0, micros: 2000, savedMicros: 25_000, totalMs: 2400 },
        },
        circuit: { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 0 },
        models: [
          { model: DEEPSEEK, right: 98, of: 100, on: "2026-12-20", proven: true },
          { model: GEMINI, right: 96, of: 100, on: "2026-12-20", proven: true },
        ],
        open: [],
      },
      onCopy: () => {},
      onDone: () => {},
    });
    const healthyText = textOf(healthy);
    assert.match(healthyText, /Saved \$0\.13 on repeated text/);
    assert.match(healthyText, /DeepSeek/);
    assert.match(healthyText, /10 calls/);
    assert.match(healthyText, /Failed: 9\.1%/);
    assert.match(healthyText, /avg 420 ms/);
    assert.match(healthyText, /saved \$0\.10/);
    assert.match(healthyText, /Gemini/);
    assert.match(healthyText, /2 calls/);
    assert.match(healthyText, /avg 1\.2 s/);
    assert.match(healthyText, /saved \$0\.03/);
    assert.equal(walk(healthy).filter((n) => n.className === "cr-fact-chip").length, 0);

    // Circuit-open view: Resting apricot badge on DeepSeek only.
    const restingTree = renderHelper({
      el,
      view: {
        calls: 3,
        failed: 0,
        seconds: 0,
        savedMicros: 0,
        byModel: {
          [DEEPSEEK]: { calls: 0, failed: 3, micros: 0, savedMicros: 0, totalMs: 0 },
          [GEMINI]: { calls: 3, failed: 0, micros: 3000, savedMicros: 0, totalMs: 1500 },
        },
        circuit: { model: DEEPSEEK, resting: true, restUntil: "2026-12-22T15:02:00Z", failsInARow: 0 },
        models: [
          { model: DEEPSEEK, right: 98, of: 100, on: "2026-12-20", proven: true },
          { model: GEMINI, right: 96, of: 100, on: "2026-12-20", proven: true },
        ],
        open: [{ id: "m1", asked: "<script>alert(1)</script>", said: "bad", want: "good" }],
      },
      onCopy: () => {},
      onDone: () => {},
    });
    const rowsLi = walk(restingTree).filter((n) => n.tag === "li" && n.children.some((c) => c.className === "cr-row-line"));
    const deepseekRow = rowsLi.find((li) => textOf(li).includes("DeepSeek"));
    const geminiRow = rowsLi.find((li) => textOf(li).includes("Gemini"));
    const dsChips = walk(deepseekRow).filter((n) => n.className === "cr-fact-chip");
    assert.equal(dsChips.length, 1);
    assert.equal(dsChips[0].textContent, "Resting");
    assert.equal(dsChips[0].dataset.tint, "apricot");
    assert.match(textOf(deepseekRow), /Resting until /);
    assert.equal(walk(geminiRow).filter((n) => n.className === "cr-fact-chip").length, 0);
    // XSS payload stays plain textContent (never parsed as a script tag).
    assert.equal(walk(restingTree).filter((n) => n.tag === "script").length, 0);
    assert.match(textOf(restingTree), /<script>alert\(1\)<\/script>/);

    // Legacy v1 view (missing byModel, savedMicros, circuit) renders cleanly with zero NaN/Infinity.
    const legacyTree = renderHelper({
      el,
      view: { calls: 0, failed: 0, seconds: 0, models: [{ model: DEEPSEEK, proven: false }] },
      onCopy: () => {},
      onDone: () => {},
    });
    const legacyText = textOf(legacyTree);
    assert.doesNotMatch(legacyText, /NaN|Infinity|undefined/);

    // Plain-words check against plain-words/banned.json on rendered text.
    const { banned } = JSON.parse(readFileSync(new URL("../plain-words/banned.json", import.meta.url), "utf8"));
    for (const rendered of [healthyText, legacyText]) {
      for (const { word, pattern, flags } of banned) {
        assert.doesNotMatch(rendered, new RegExp(pattern, flags), `renderHelper should not contain banned word "${word}"`);
      }
      assert.doesNotMatch(rendered, /\b(token|tokens|cache|cached|circuit|latency|micros)\b/i);
    }
  } finally {
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test("each of Colophon's own runs has its words, says how it went, and never calls an unread one fine", () => {
  assert.deepEqual(Object.keys(RUN_WORDS), Object.keys(RUNS));
  for (const words of Object.values(RUN_WORDS)) assert.doesNotMatch(`${words.name} ${words.sub} ${words.ask}`, /\b(deploy|workflow|repo|main|API)\b/i);
  const at = "2026-12-22T14:00:00Z";
  assert.match(runLine({ known: false, state: "none" }, NOW), /couldn’t be read/);
  assert.match(runLine({ known: true, state: "waiting", request: { at, version: "1.2.3-gabc" } }, NOW), /^Going back to 1\.2\.3.*Asked for /);
  assert.match(runLine({ known: true, state: "running", running: null }, NOW), /^Started /);
  assert.equal(runLine({ known: true, state: "none", last: null }, NOW), "");
  assert.equal(runTitle("Merge pull request #12 from someone/claude/shorter-forms"), "Shorter forms (#12)");
  assert.equal(runTitle("Merge pull request #12: ask once"), "Ask once (#12)");
  assert.deepEqual([runTitle("Make the test shop"), runTitle(null), runTitle("Merge pull request #3")], ["Make the test shop", "No name", "Change (#3)"]);
});
