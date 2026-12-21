import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const context = {};
runInNewContext(source.slice(source.indexOf("function scopedActions"), source.indexOf("function readFavourites")), context);
const shops = ["a", "b"].map(shopId => ({ key: shopId + "/screen/orders", terms: "orders commandes", shop: { shopId } }));
const saved = ["revoked", shops[1].key, shops[0].key];
function results(scope, mode, words = [], available = shops) {
  return context.scopedActions(available, scope, words, mode, [shops[0].key], saved, "b").map(row => row.shop.shopId);
}

test("business filters and action modes respect current shop access", () => {
  assert.deepEqual(results("", "all"), ["b", "a"]);
  assert.deepEqual(results("a", "all"), ["a"]);
  assert.deepEqual(results("", "saved", [], shops.slice(0, 1)), ["a"]);
  assert.deepEqual(results("b", "recent"), []);
  assert.deepEqual(results("", "recent"), ["a"]);
  assert.equal(shops[0].shop.shopId, "a");
});

test("a search can discover new tasks and filter saved tasks by all terms", () => {
  assert.deepEqual(results("b", "recent", ["commandes"]), ["b"]);
  assert.deepEqual(results("a", "saved", ["ord", "commandes"]), ["a"]);
  assert.deepEqual(results("", "saved", ["orders", "studio"]), []);
});

runInNewContext(source.slice(source.indexOf("function queueTasks"), source.indexOf("function queueLanguage")), context);
test("cross-shop summaries separate customer work, stock and shipping and encode links", () => {
  const { tasks, partial } = context.queueTasks({
    bookings: { approvals: { state: "ready", count: 2 } },
    requests: { state: "ready", count: 1, orderId: "a/b" },
    morning: { shipping: { delayed: 1, unshipped: 2 }, stock: { low: 3, out: 0 } },
  });
  assert.equal(partial, false);
  assert.equal(tasks.length, 5);
  assert.equal(tasks[1].path, "/#orders/a%2Fb");
  assert.equal(tasks[4].path, "/#inventory");
});
test("missing and incomplete reports cannot be mistaken for a clear queue", () => {
  assert.equal(context.queueTasks({}).partial, true);
  const summary = context.queueTasks({ requests: { state: "offline", count: 45 },
    morning: { shipping: { limited: true }, stock: { out: 1 } } });
  assert.equal(summary.partial, true);
  assert.equal(summary.tasks.length, 1);
});
