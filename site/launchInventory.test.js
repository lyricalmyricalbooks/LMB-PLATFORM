import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory } from "./launchInventory.js";

test("launch inventory includes the live paths and every required market journey", () => {
  const result = inventory();
  assert.equal(new Set(result.journeys.map(row => JSON.stringify(row))).size, 12);
  for (const path of ["signup/signInAssist.js", "control-room/openingRescue.js", "services/health/stuckSignups.js", "waitlist/estimate.js"]) {
    assert.equal(result.modules.find(row => row.path === path)?.reachable, true, path);
  }
  for (const path of ["join/index.html", "/fr/bookshops/index.html", "/fr/retail/index.html", "/fr/services/index.html"]) {
    assert.ok(result.pages.find(row => row.path === path)?.language, path);
  }
});
