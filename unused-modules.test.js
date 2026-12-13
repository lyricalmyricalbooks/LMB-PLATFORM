import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory } from "./site/launchInventory.js";

// These are review exceptions, never evidence of feature availability.
// New callers and deletions must retire the corresponding exception.
import { readFileSync } from "node:fs";
const kept = JSON.parse(readFileSync("site/platformExceptions.json", "utf8"));

test("every platform module has an entry path or a current review exception", () => {
  const disconnected = inventory().modules.filter(row => !row.reachable).map(row => row.path);
  assert.deepEqual(disconnected, Object.keys(kept).sort());
});
