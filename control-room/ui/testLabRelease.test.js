import test from "node:test";
import assert from "node:assert/strict";
import { releaseDetails, renderTestLabBanners } from "./testLab.js";

const shop = { version: "v2", lastCheck: { version: "v1", ok: false }, lastUpdate: { version: "v3", ok: false } };
const banners = row => renderTestLabBanners({ shops: [row], el: tag => tag });

test("separate installed, attempted and previously checked releases", () => {
  const lines = releaseDetails(shop);
  assert.match(lines[0], /Installed v2/);
  assert.match(lines[1], /v3.*stopped/);
  assert.match(lines[2], /v1.*installed version/);
  assert.deepEqual(banners(shop), []);
});

test("keep failures visible for matching and legacy checks", () => {
  assert.equal(banners({ ...shop, version: "v1" }).length, 1);
  assert.equal(banners({ ...shop, lastCheck: { ok: false } }).length, 1);
  assert.deepEqual(releaseDetails({}), ["Installed version unavailable"]);
});
