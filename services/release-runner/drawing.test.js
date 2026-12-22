import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DAILY_MINUTES, DRAW_IMAGE, MAX_SHOPS_PER_RUN, PLAYWRIGHT_VERSION, drawBuild, hostedDrawing, startDrawing } from "./drawing.js";
import { keepPackage, packArgs } from "./packages.js";
import { refreshShopPages } from "./pageRefresh.js";

const NOW = Date.parse("2026-12-22T15:00:00Z");
const ago = (minutes) => new Date(NOW - minutes * 60_000).toISOString();
const row = (shopId, version = "1.2.40-gabc1234", extra = {}) => ({ shopId, shared: true, status: "live", projectId: "lmb-test-shop", release: { version }, ...extra });

async function look({ rows, changed = {}, drawn = {}, runs = [], packages = null }) {
  const started = [];
  const result = await startDrawing({
    registry: { listShops: async () => rows }, projectIds: ["lmb-test-shop"], now: () => NOW,
    readMarker: async (r) => { if (changed[r.shopId] === "broken") throw new Error("no"); return changed[r.shopId] ?? null; },
    readLabels: async (r) => (drawn[r.shopId] ? { readTime: drawn[r.shopId] } : null),
    builds: { recent: async () => runs, start: async (b) => started.push(b) },
    packages: { has: async (v) => (packages ? packages.includes(v) : true) },
    build: (b) => b,
  });
  return { ...result, builds: started };
}
const run = (shops, created, finished, status = "SUCCESS") => ({ status, tags: ["shop-pages", ...shops.map((s) => `shop-${s}`)], createTime: ago(created), startTime: ago(created), ...(finished == null ? {} : { finishTime: ago(finished) }) });

test("a shop that changed is drawn on the next look, and one that didn't is left alone", async () => {
  const seen = await look({ rows: [row("a"), row("b")], changed: { a: ago(3), b: ago(90) }, drawn: { a: ago(60), b: ago(60) } });
  assert.deepEqual(seen.builds, [{ version: "1.2.40-gabc1234", shopIds: ["a"] }]);
  assert.deepEqual((await look({ rows: [row("b")], changed: { b: ago(90) }, drawn: { b: ago(60) } })).builds, []);
});

test("an owner still typing is waited for, but a shop that changes all day isn't put off for ever", async () => {
  assert.deepEqual((await look({ rows: [row("a")], changed: { a: ago(1) }, drawn: { a: ago(20) } })).builds, []);
  assert.equal((await look({ rows: [row("a")], changed: { a: ago(1) }, drawn: { a: ago(31) } })).builds.length, 1);
  assert.deepEqual((await look({ rows: [row("a")], changed: { a: ago(3) }, drawn: { a: ago(5) } })).builds, [], "at most once every ten minutes");
});

test("one run at a time, one try per change, and never past the day's minutes", async () => {
  const one = { rows: [row("a")], changed: { a: ago(15) }, drawn: { a: ago(300) } };
  assert.deepEqual((await look({ ...one, runs: [run(["b"], 2, null, "WORKING")] })).builds, []);
  assert.deepEqual((await look({ ...one, runs: [run(["a"], 12, 11, "FAILURE")] })).builds, [], "a failed drawing waits for the schedule");
  assert.equal((await look({ ...one, runs: [run(["a"], 40, 38, "FAILURE")] })).builds.length, 1, "a newer change gets its own try");
  const used = await look({ ...one, runs: [run(["b"], 200, 200 - DAILY_MINUTES)] });
  assert.deepEqual(used.builds, []);
  assert.match(used.summary, /today's drawing time is used/);
  assert.equal((await look({ ...one, runs: [run(["b"], 25 * 60, 24 * 60)] })).builds.length, 1, "yesterday's minutes don't count");
});

test("one version's package per run, longest wait first; a version with no package is left to the schedule", async () => {
  const rows = [row("new", "v2"), row("old", "v1"), row("none", "v0"), row("more", "v1"), row("unreleased", null)];
  const changed = { new: ago(5), old: ago(50), none: ago(90), more: ago(4), unreleased: ago(9) };
  const seen = await look({ rows, changed, packages: ["v1", "v2"] });
  assert.deepEqual(seen.builds, [{ version: "v1", shopIds: ["old", "more"] }]);
  const many = Array.from({ length: MAX_SHOPS_PER_RUN + 3 }, (_, i) => row(`s${i}`));
  assert.equal((await look({ rows: many, changed: Object.fromEntries(many.map((r) => [r.shopId, ago(9)])) })).started.length, MAX_SHOPS_PER_RUN);
});

test("a shop that can't be read doesn't hold up the others", async () => {
  const seen = await look({ rows: [row("a"), row("bad")], changed: { a: ago(5), bad: "broken" } });
  assert.deepEqual(seen.started, ["a"]);
  assert.match(seen.summary, /1 couldn't be read/);
});

test("the run opens the version's package in Playwright's image, as the drawing account, naming its shops", () => {
  const build = drawBuild({ project: "p", account: "platform-pages@p.iam.gserviceaccount.com", version: "1.2.40-gabc1234", shopIds: ["a", "b"], env: { SHARED_SHOPS_PROJECT: "live-shops", STRIPE_KEY: "never" } });
  assert.deepEqual(build.source.storageSource, { bucket: "p-shop-builds", object: "1.2.40-gabc1234.tar.gz" });
  assert.equal(build.serviceAccount, "projects/p/serviceAccounts/platform-pages@p.iam.gserviceaccount.com");
  assert.ok(build.steps.every((s) => s.name === DRAW_IMAGE));
  assert.deepEqual(build.steps.at(-1).args, ["services/release-runner/run-page-refresh.js", "--package", "--shops=a,b"]);
  assert.deepEqual(build.steps.at(-1).env, ["SHARED_SHOPS_PROJECT=live-shops"], "only the shops' project names");
  assert.deepEqual(build.tags, ["shop-pages", "shop-a", "shop-b"]);
  assert.throws(() => drawBuild({ project: "p", account: "x", version: "../../x", shopIds: ["a"] }));
  assert.throws(() => drawBuild({ project: "p", account: "x", version: "v1", shopIds: ["a;rm"] }));
  assert.match(readFileSync(new URL("../../.github/workflows/shop-pages.yml", import.meta.url), "utf8"), new RegExp(`playwright@${PLAYWRIGHT_VERSION.replaceAll(".", "\\.")}\\b`), "the same browser as the schedule");
});

test("the hosted run asks Google for its runs and package, and starts one", async () => {
  const calls = [];
  const fetch = async (url, { method = "GET", body } = {}) => {
    calls.push(`${method} ${url}`);
    if (body) calls.body = JSON.parse(body);
    return new Response(JSON.stringify(url.includes("storage") ? { name: "x" } : {}), { status: 200 });
  };
  const drawing = hostedDrawing({
    env: {}, fetch, token: async () => "t", project: "p", region: "r", now: () => NOW,
    registry: { listShops: async () => [row("a")] },
    storesOf: () => ({ shopDb: () => ({ get: async () => ({ pagesChangedAt: ago(5) }) }) }),
    siteFiles: { labels: async (project, folder, name) => { calls.push(`${project}/${folder}${name}`); return { readTime: ago(99) }; } },
  });
  assert.deepEqual((await drawing.run()).started, ["a"]);
  assert.deepEqual([...calls], [
    "lmb-test-shop/shops/a/site/storefront-data.json",
    'GET https://cloudbuild.googleapis.com/v1/projects/p/locations/r/builds?pageSize=100&filter=tags%3D%22shop-pages%22',
    "GET https://storage.googleapis.com/storage/v1/b/p-shop-builds/o/1.2.40-gabc1234.tar.gz?fields=name",
    "POST https://cloudbuild.googleapis.com/v1/projects/p/locations/r/builds",
  ]);
  assert.equal(calls.body.tags[1], "shop-a");
});

test("a packaged run draws only the shops it was given that run its version", async () => {
  const drawn = [];
  await refreshShopPages({
    registry: { listShops: async () => [row("a"), row("b"), row("c", "v9")] }, projectIds: ["lmb-test-shop"],
    only: (r) => r.release.version !== "v9" && ["a", "c"].includes(r.shopId),
    readMarker: async () => ago(1), readLabels: async () => null, publishShop: async (r) => drawn.push(r.shopId),
  });
  assert.deepEqual(drawn, ["a"]);
});

test("a release keeps its package and clears those no shop runs; a failure never stops it", async () => {
  const ran = [];
  const args = {
    version: "v3", dir: "/b/v3", workDir: "/b", project: "p", exists: () => true,
    run: async (command, a) => ran.push([command, ...a].join(" ")),
    list: async () => ["v1.tar.gz", "v2.tar.gz", "v3.tar.gz", "note.txt"], registry: { listShops: async () => [row("a", "v2"), row("b", null)] },
  };
  const file = join("/b", "v3.tar.gz"); // Windows writes it with its own slashes
  assert.equal(await keepPackage(args), true);
  assert.equal(ran[0], `tar ${packArgs("/b/v3", file).join(" ")}`);
  assert.deepEqual(ran.slice(1), [`gcloud storage cp ${file} gs://p-shop-builds/v3.tar.gz --quiet`, "gcloud storage rm gs://p-shop-builds/v1.tar.gz --quiet"]);
  assert.equal(await keepPackage({ ...args, run: async () => { throw new Error("no bucket"); } }), false);
  assert.equal(await keepPackage({ ...args, exists: () => false }), false);
});
