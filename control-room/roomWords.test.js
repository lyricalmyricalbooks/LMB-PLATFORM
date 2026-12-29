// The words the Inbox, the Ask panel, the find bar and What shops get say (ui/inboxUi.js, askUi.js, offerUi.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { askBefore, askIdeas } from "./ui/askUi.js";
import { aboutShop, sinceWords, waitedWords, waitingLine } from "./ui/inboxUi.js";
import { appsLine, changeWords, namesLine, searchLine, starterLine, startersLine, startersToSave, withoutGoogle } from "./ui/offerUi.js";
import { findResults } from "./palette.js";
import { orderNumber } from "./shopSearch.js";

const NOW = new Date(2026, 11, 22, 15, 0);
const ago = (minutes) => new Date(NOW - minutes * 60_000).toISOString();

test("how long someone has waited, in words", () => {
  assert.equal(waitedWords(ago(0), NOW), "Just now");
  assert.equal(waitedWords(ago(1), NOW), "1 minute");
  assert.equal(waitedWords(ago(200), NOW), "3 hours");
  assert.equal(waitedWords(ago(60 * 26), NOW), "Yesterday");
  assert.equal(waitedWords(ago(60 * 24 * 4), NOW), "4 days");
  assert.equal(waitedWords(null, NOW), "");
  assert.equal(sinceWords(ago(200), NOW), "3 hours ago");
  assert.equal(sinceWords(ago(60 * 26), NOW), "yesterday");
  assert.equal(waitingLine(0), "Nobody is waiting for you");
  assert.equal(waitingLine(1), "1 person is waiting for you");
});

test("the shop beside a conversation: totals only", () => {
  const words = [aboutShop({ status: "live", plan: "both", createdAt: ago(60 * 24 * 30), sales: { thisWeek: { orders: 1, cents: 900 } } }, NOW)].flat().join(" ");
  assert.match(words, /1 order this week/);
});

test("Ask offers a question about the shop you're on, and carries the last three answers along", () => {
  assert.match(askIdeas("Moth Press")[0], /Moth Press/);
  assert.ok(askIdeas().every((q) => !q.includes("undefined")));
  const turn = (question) => ({ question, answer: { words: "Yes.", shops: [{ name: "Moth Press", line: "2 orders" }], after: null } });
  const before = askBefore([turn("a"), { question: "lost", problem: "no" }, turn("b"), turn("c"), turn("d")]);
  assert.deepEqual(before.map((t) => t.question), ["b", "c", "d"]);
  assert.equal(before[0].words, "Yes. Moth Press: 2 orders");
});

test("the find bar tells an order number from a name, and sends a question to Ask", () => {
  assert.equal(orderNumber("order #7f3a19c2"), "7F3A19C2");
  assert.equal(orderNumber("lantern"), "");
  assert.equal(orderNumber("1044"), "");
  const [first] = findResults("which shops are doing best?", { shops: [] });
  assert.equal(first.kind, "ask");
  assert.equal(first.question, "which shops are doing best?");
  assert.notEqual(findResults("moth", { shops: [{ shopId: "moth", pressName: "Moth Press" }] })[0].kind, "ask");
});

test("a starter's line, the page's line and what is saved", () => {
  const starters = [
    { id: "a", state: "shown", fresh: true, styles: [{ id: "x", own: true, shown: true }, { id: "y", shown: false }] },
    { id: "b", state: "hidden", styles: [] }, { id: "c", state: "waiting", styles: [] },
  ];
  assert.equal(starterLine(starters[0], 0), "No shops yet");
  assert.equal(starterLine(starters[1], 2), "Hidden, 2 shops");
  assert.equal(starterLine(starters[2], 0), "New, waiting for your yes");
  assert.equal(starterLine(starters[0], null), "");
  assert.equal(startersLine(starters), "Shops pick from 1 starter website. A new one waits for your yes");
  assert.deepEqual(startersToSave(starters), [
    { id: "a", shown: true, fresh: true, hiddenStyles: ["y"] }, { id: "b", shown: false, fresh: false, hiddenStyles: [] },
    { id: "c", shown: false, fresh: false, waiting: true, hiddenStyles: [] },
  ]);
  assert.equal(startersToSave(starters, "c")[2].waiting, undefined);
});

test("the other pages' lines", () => {
  assert.equal(namesLine(["A"]), "A");
  assert.equal(namesLine(["A", "B", "C"]), "A, B and C");
  assert.equal(namesLine(["A", "B", "C", "D"]), "A, B and 2 more");
  assert.equal(appsLine(1, 2), "1 app waits for your yes. 2 apps aren’t getting their alerts");
  assert.equal(appsLine(0, 0), "No app is waiting for you");
  assert.equal(changeWords({ from: "products", to: "both", website: "website followed" }), "From products to products and services, website followed");
  const shop = (pressName, searchConsole, more = {}) => ({ pressName, searchConsole, problems: [], ...more });
  assert.deepEqual(withoutGoogle([
    shop("Colophon", null, { own: true }), shop("Linked", { connected: true, clicks: 0, shown: 0 }), shop("Waiting for tonight", { connected: true }),
    shop("Test", { connected: true, reconnect: true }, { testShop: true }), shop("Never", { connected: false }), shop("Unread"), shop("Ended", { connected: true, reconnect: true }), shop("Silent", { connected: true, error: "Google answered 500" }),
  ]).map(({ shop: s, state }) => [s.pressName, state[1]]), [["Ended", "Needs connecting again"], ["Silent", "No answer"], ["Never", "Never connected"], ["Unread", "Never connected"], ["Test", "Needs connecting again"]]);
  assert.equal(searchLine({ at: null, shops: [] }), "The first check runs tonight");
  assert.equal(searchLine({ at: "t", shops: [{ problems: [{ level: "warning" }] }] }), "Google can find every live website");
  assert.equal(searchLine({ at: "t", shops: [{ problems: [{ level: "error" }] }, { problems: [{ level: "error" }] }] }), "Google can’t show 2 shops’ websites");
});
