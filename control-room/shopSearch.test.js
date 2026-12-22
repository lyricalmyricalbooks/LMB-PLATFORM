import { test } from "node:test";
import assert from "node:assert/strict";
import { routeId, shopRoute } from "./shopSearch.js";

test("a bookmarked shop waits for the admin list and follows the current address", () => {
  const shops = [{ shopId: "a" }, { shopId: "b" }];
  assert.deepEqual(shopRoute("#shop/a", "admin", [], false), { waiting: true });
  assert.equal(shopRoute("#shop/%62", "admin", shops, true).shop, shops[1]);
  assert.equal(shopRoute("#shops", "admin", shops, true), null);
  assert.deepEqual(shopRoute("#shop/gone", "admin", shops, true), { shopId: "gone", shop: null });
});
test("restricted and malformed routes never select a record", () => {
  for (const role of ["backup", null]) assert.equal(shopRoute("#shop/a", role, [{ shopId: "a" }], true), null);
  assert.equal(routeId("#shop/%E0%A4"), "");
  assert.equal(shopRoute("#shop/%", "admin", [], true), null);
});
