import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_START_WORDS, newStartSubject, START_NUDGE_FIRST_DAY, START_NUDGE_LAST_DAY, START_NUDGE_WORDS, START_STAGES, nextStartStage, nudgeDayOf, nudgeSubject, stagesLeft, startNudgeDue } from "./startNudges.js";

const step = (...ids) => ids.reduce((doc, id) => ({ ...doc, [id]: id === "welcome" ? { at: "t", firstRun: true } : { at: "t" } }), { plan: "both" });
const started = step("welcome");

test("the steps are the cards a shop can't open without, in Home's order", () => {
  assert.deepEqual(START_STAGES.map((s) => s.id), ["look", "bring", "services", "payments", "hours", "final"]);
  assert.equal(nextStartStage({ plan: "both" }), "look");
  assert.equal(nextStartStage(started, { platformCards: false }), "bring");
  assert.equal(nextStartStage(step("welcome", "bring"), {}), "final");
  assert.deepEqual(stagesLeft(started, { platformCards: true }), ["bring", "payments", "final"]);
});

test("what the shop really has counts, wherever it was done; a page put off doesn't", () => {
  const added = { ...started, progress: { steps: ["add-books", "payments"], done: ["add-books"], at: "t" } };
  assert.deepEqual(stagesLeft(added, { platformCards: true }), ["payments", "final"]);
  assert.deepEqual(stagesLeft({ ...started, bring: { at: "t", skipped: true }, payments: { at: "t", skipped: true } }, { platformCards: true }), ["bring", "payments", "final"]);
});

test("an older shop that chose its look before the run existed hears nothing; one part-way through the old order does", () => {
  assert.equal(nextStartStage({ plan: "both", welcome: { at: "t" } }), null);
  assert.equal(nextStartStage({ plan: "both", details: { at: "t" } }), "look");
});

test("a services shop adds its services and its hours", () => {
  const salon = { publishes: "hair", welcome: { at: "t", firstRun: true } };
  assert.deepEqual(stagesLeft(salon), ["services", "hours", "final"]);
  assert.deepEqual(stagesLeft({ ...salon, progress: { steps: [], done: ["add-services", "hours"] } }), ["final"]);
  assert.deepEqual(stagesLeft({ ...salon, sellsProducts: true }), ["bring", "final"]);
});

test("Get paid is a step only for a shop whose cards go through the platform", () => {
  const doc = step("welcome", "bring");
  assert.equal(nextStartStage(doc, { platformCards: false }), "final");
  assert.equal(nextStartStage(doc, { platformCards: true }), "payments");
});

test("a stockroom-only plan and an open shop have nothing to nudge", () => {
  assert.equal(nextStartStage({ ...started, finalCheck: { at: "t", opened: true }, bring: { at: "t" } }), null);
  assert.equal(nextStartStage({ ...started, plan: "stockroom" }), null);
  assert.equal(nextStartStage(started, { open: true }), null);
});

test("nudges may go out any day from day 1 to day 10, and never on the welcome's day or in billing's last days", () => {
  assert.equal(START_NUDGE_FIRST_DAY, 1);
  assert.equal(START_NUDGE_LAST_DAY, 10);
  assert.equal(nudgeDayOf(0), null);
  assert.equal(nudgeDayOf(1), 1);
  assert.equal(nudgeDayOf(6), 6);
  assert.equal(nudgeDayOf(10), 10);
  assert.equal(nudgeDayOf(11), null);
  assert.equal(nudgeDayOf(null), null);
});

test("each stage is nudged at most once, and the next stage gets its own nudge, with how many steps are left", () => {
  const record = { startNudges: { bring: { day: 1, at: "t" } } };
  assert.deepEqual(startNudgeDue({ day: 2, doc: started, record }), { nudge: null, why: "already-sent" });
  const next = step("welcome", "bring");
  assert.deepEqual(startNudgeDue({ day: 2, doc: next, record }), { nudge: { day: 2, stage: "final", left: 1 }, why: "due" });
});

test("one nudge a day at most: a press that finishes a stage after today's nudge hears about the next one tomorrow", () => {
  const record = { startNudges: { bring: { day: 3, at: "t" } } };
  const next = step("welcome", "bring");
  assert.deepEqual(startNudgeDue({ day: 3, doc: next, record }), { nudge: null, why: "already-sent" });
  assert.equal(startNudgeDue({ day: 4, doc: next, record }).nudge.stage, "final");
});

test("the subject says how close the press is, and the one next step", () => {
  assert.equal(nudgeSubject("Add your first book", 1), "One step from open: add your first book");
  assert.equal(nudgeSubject("Add your first book", 3), "3 steps from open. Next: add your first book");
});

test("tips off, days outside the window, and a finished run send nothing", () => {
  assert.equal(startNudgeDue({ day: 2, doc: started, record: { off: true } }).why, "tips-off");
  assert.equal(startNudgeDue({ day: 0, doc: started }).why, "not-a-nudge-day");
  assert.equal(startNudgeDue({ day: 12, doc: started }).why, "not-a-nudge-day");
  assert.equal(startNudgeDue({ day: 2, doc: { ...step("welcome", "bring"), finalCheck: { at: "t", opened: true } } }).why, "nothing-to-nudge");
});

test("every stage of the run has its nudge in plain words, naming no rival or technical term", () => {
  for (const { id } of START_STAGES) {
    const words = START_NUDGE_WORDS[id];
    assert.ok(words, `${id} has nudge words`);
    assert.ok(words.subject && words.action && words.hash, `${id} has a subject, a button and a link target`);
    assert.equal(words.paragraphs.length, 2, `${id} has two short paragraphs`);
  }
  assert.deepEqual(Object.keys(START_NUDGE_WORDS).sort(), START_STAGES.map((s) => s.id).sort());
  const text = JSON.stringify(START_NUDGE_WORDS).toLowerCase();
  for (const bad of ["shopify", "big cartel", "squarespace", "etsy", "wix", "woocommerce", "firebase", "api", "webhook", "dns", "deploy", "secret", "resend"]) {
    assert.ok(!new RegExp(`\\b${bad}\\b`).test(text), bad);
  }
});

test("the new start's nudges open the page itself, say how many things are left, and never ask while Stripe is looking", () => {
  assert.deepEqual(Object.keys(NEW_START_WORDS), Object.keys(START_NUDGE_WORDS));
  for (const [stage, words] of Object.entries(NEW_START_WORDS)) assert.match(words.hash, stage === "final" ? /^overview$/ : /^overview\/start\/[a-z]+$/);
  assert.equal(newStartSubject("Add a product", "bring", 3), "Two things left before you can open: add a product");
  assert.equal(newStartSubject("Get paid", "payments", 2), "One thing left before you can open: get paid");
  assert.equal(newStartSubject("Open your shop", "final", 1), "Your shop is ready to open");
  const checking = stagesLeft(started, { platformCards: true, checking: true });
  assert.deepEqual(checking, ["bring"]);
  assert.equal(newStartSubject("Add a product", "bring", checking.length, true), "One thing left before you can open: add a product", "while Stripe is checking there is no last step to leave out");
  assert.deepEqual(stagesLeft(step("welcome", "bring"), { platformCards: true, checking: true }), []);
});
