// The list of features (features.js) in step with what a shop knows how to switch off (apps/shop featureSwitches.ts), and
// every line of it fit to show.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { FEATURES, FEATURE_GROUPS, LISTED_FEATURES, featureOf, flagIdOf } from "./features.js";
import { EDITABLE } from "../services/settings.js";
import { WAYS } from "../shared/ways/ways.js";

const { FEATURE_SWITCHES, START_PARTS, startParts } = createRequire(import.meta.url)("../apps/shop/functions/shared/featureSwitches.js");

test("every feature a shop is told about is one it can switch off, and the other way round", () => {
  assert.deepEqual([...LISTED_FEATURES.map((x) => x.id), "refer"].sort(), Object.keys(FEATURE_SWITCHES).sort());
});

test("a feature a shop only has when told is one it reads that way, and starts off or needs one that does", () => {
  const asked = LISTED_FEATURES.filter((x) => x.asked);
  assert.deepEqual(asked.map((x) => x.id).sort(), Object.keys(FEATURE_SWITCHES).filter((id) => FEATURE_SWITCHES[id].asked).sort());
  assert.deepEqual(asked.filter((x) => x.id === "newstart" || x.needs === "newstart").map((x) => x.id), [...START_PARTS]);
  for (const x of asked) assert.ok(x.starts === "off" || featureOf(x.needs)?.starts === "off", `${x.id} would switch itself on`);
  assert.deepEqual([startParts(undefined), startParts({ on: ["firstweek"] }), startParts({ on: ["newstart", "drawings", "made-up"] })], [[], [], ["newstart", "drawings"]], "not told, or without the main one, is not there");
});

test("Bookings and all six ways to sell have a switch", () => {
  assert.deepEqual(FEATURES.filter((x) => x.how === "desk").map((x) => x.id).sort(), ["bookings", ...WAYS.map((w) => w.id)].sort());
});

test("each has its own id, a name, a line, an icon and what happens when it goes; nothing needs what isn't there", () => {
  assert.equal(new Set(FEATURES.map((x) => x.id)).size, FEATURES.length);
  assert.equal(new Set(FEATURES.map(flagIdOf)).size, FEATURES.length);
  for (const x of FEATURES) {
    for (const key of ["name", "line", "icon", "kept"]) assert.ok(x[key], `${x.id} has no ${key}`);
    assert.ok(x.line.length <= 48, `${x.id}: its line is too long for one row`);
    if (x.needs) assert.ok(featureOf(x.needs), `${x.id} needs ${x.needs}`);
    if (x.how === "own") assert.equal(EDITABLE[x.setting]?.kind, "yesNo", x.setting);
  }
  assert.equal(FEATURE_GROUPS.flatMap((g) => g.features).length, FEATURES.length);
});
