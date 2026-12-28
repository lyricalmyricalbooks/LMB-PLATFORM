// The working-out behind Redesign five's pages (README.md), without a page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mightLeave, orderDrop } from "./ui/leavingUi.js";
import { biggestStop, inLine, renderMaking, setupLine } from "./ui/joiningUi.js";
import { SETTING_WARNINGS } from "./ui/shopRecordUi.js";

test("a shop on several lists shows once, the ones still paying first", () => {
  const list = mightLeave({
    atRisk: [{ shopId: "a", pressName: "Anchor", monthlyCents: 700, reasons: [] }],
    trouble: [{ shopId: "b", pressName: "Birch", status: "incomplete", closesAt: "2027-02-01", daysLeft: 40 }, { shopId: "a", pressName: "Anchor", status: "past_due" }],
    saveList: [{ shopId: "c", pressName: "Cedar", why: "cancelled", endsAt: "2027-01-01", daysLeft: 9 }],
  });
  assert.deepEqual(list.map((s) => s.shopId), ["a", "c", "b"]);
  assert.equal(list[0].pay.status, "past_due");
  assert.equal(list[1].daysLeft, 9);
  assert.deepEqual(mightLeave({}), []);
});

test("a fall in orders reads as two figures", () => {
  assert.deepEqual(orderDrop("no orders in the last 4 weeks (5 the 4 before)"), { weeks: 4, before: 5, recent: 0 });
  assert.deepEqual(orderDrop("orders down from 12 to 3 over 4 weeks"), { weeks: 4, before: 12, recent: 3 });
  assert.equal(orderDrop("no one signed in for 40 days"), null);
});

test("where most new shops stop", () => {
  const stages = [{ id: "signedUp", count: 6 }, { id: "reachedHome", count: 3 }, { id: "firstProduct", count: 3 }, { id: "firstOrder", count: 1 }];
  assert.deepEqual(biggestStop({ stages, stopped: [{ shopId: "x", stage: "signedUp" }, { shopId: "y", stage: "firstProduct" }] }), { stage: "signedUp", n: 3, shops: [{ shopId: "x", stage: "signedUp" }] });
  assert.equal(biggestStop({ stages: [{ id: "signedUp", count: 2 }, { id: "firstOrder", count: 2 }] }), null, "everyone got through");
});

test("the waitlist is longest wait first, with people already invited last", () => {
  assert.deepEqual(inLine([{ id: 1, joinedAt: "2026-03" }, { id: 2, joinedAt: "2026-01", invited: true }, { id: 3, joinedAt: "2026-02" }]).map((p) => p.id), [3, 1, 2]);
  assert.equal(setupLine({}), "Nobody is setting up a shop right now.");
  assert.equal(setupLine({ inSetup: 2, signedUpThisWeek: 1 }), "2 setting up. 1 signed up this week.");
});

test("every setting a shop's record can warn about has plain words", () => {
  const warned = [...readFileSync(new URL("./region.js", import.meta.url), "utf8").matchAll(/warnings\.push\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(warned.length > 10);
  for (const words of warned) assert.ok(SETTING_WARNINGS.some(([start]) => words.startsWith(start)), words);
});

test("a sign-up whose free trial hasn't started says so in plain words, with no Try again", () => {
  const node = (tag, props = {}, ...kids) => ({ tag, ...props, dataset: {}, style: { setProperty() {} }, classList: { add() {} }, setAttribute() {}, addEventListener() {}, kids: kids.flat().filter(Boolean), append(...more) { this.kids.push(...more); } });
  const button = (words) => node("button", { textContent: words });
  const text = (n) => (typeof n === "string" ? n : `${n?.textContent ?? ""} ${(n?.kids ?? []).map(text).join(" ")}`);
  const shown = (status, more = {}) => text(renderMaking({ el: node, button, when: () => "today", onRetry() {}, shops: [{ shopId: "moth", pressName: "Moth Press", ownerEmail: "owner@example.com", createdAt: "2026-12-28", status, ...more }] }));
  for (const [status, label] of [["starting", "Trial not started"], ["in-line", "Waiting for its day"], ["later", "Country not open yet"]]) {
    assert.ok(shown(status).includes(label), `${status}: ${shown(status)}`);
    assert.doesNotMatch(shown(status), /Try again/, status);
  }
  assert.match(shown("failed"), /Stopped[\s\S]*Try again|Try again[\s\S]*Stopped/);
  for (const [status, label] of [["needs-help", "Needs your help"], ["abandoned", "Given up"], ["waiting", "Waiting"]]) assert.ok(shown(status).includes(label), `${status}: ${shown(status)}`);
  assert.ok(shown("waiting", { canRetry: true }).includes("Hit a snag"), "one that stopped and waits for a press doesn't read as one that goes on by itself");
});
