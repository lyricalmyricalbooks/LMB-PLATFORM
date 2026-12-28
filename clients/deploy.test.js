import { test } from "node:test";
import { join } from "node:path";
import assert from "node:assert/strict";
import { bothAppsIn, deployClient, functionsFingerprint, functionsRegionIn, rulesStamp, siteOf, stampedRules } from "./deploy.js";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { scriptedFetch, token } from "./fake-fetch.js";

const P = "lmb-test-shop";
// The build folder is joined the way the system does it (backslashes on Windows).
const B = (path) => join("/builds", path);
const RULES = "https://firebaserules.googleapis.com/v1";
const FN = `https://cloudfunctions.googleapis.com/v2/projects/${P}/locations/-/functions`;
const notFound = { status: 404, json: { error: { code: 404, status: "NOT_FOUND", message: "not found" } } };

function setup(script, { profile = "window.__SHOP_PROFILE__={}", sleep = async () => {} } = {}) {
  const fetch = scriptedFetch(script);
  const runs = [];
  const configs = [];
  const written = new Map();
  const folders = [];
  const locks = [];
  const deploy = deployClient({
    withBuildLock: async (dir, work) => { locks.push(dir); return work(); }, sleep,
    fetch, token, buildDir: (version) => `/builds/${version}`,
    ownerEmailOf: async () => "owner@example.com",
    profileScriptOf: async () => profile,
    copyDir: async (from, to) => void folders.push(["copy", from, to]),
    removeDir: async (path) => void folders.push(["remove", path]),
    run: async (command, args, { cwd, env }) => void (command === "node" ? configs.push({ args, cwd, env }) : runs.push({ command, args, cwd })),
    writeText: async (path, text) => void written.set(path, text),
    readText: async (path) => written.get(path) ?? "// lmb-release: {\"version\":\"0.9.0\",\"apps\":[\"shop\"]}\nrules_version = '2';\n",
  });
  return { fetch, deploy, runs, configs, written, folders, locks };
}

test("the live rules' release and apps are read from the stamp in the ruleset", async () => {
  const { fetch, deploy } = setup([
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore`, json: { name: "x", rulesetName: `projects/${P}/rulesets/r1` } },
    { method: "GET", url: `${RULES}/projects/${P}/rulesets/r1`, json: { source: { files: [{ name: "firestore.rules", content: `${rulesStamp({ version: "1.2.3", apps: ["shop", "stockroom"] })}\nrules_version = '2';` }] } } },
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore`, ...notFound },
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore/stockroom`, ...notFound },
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore`, ...notFound },
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore/stockroom`, json: { name: "s", rulesetName: `projects/${P}/rulesets/rs1` } },
    { method: "GET", url: `${RULES}/projects/${P}/rulesets/rs1`, json: { source: { files: [{ name: "firestore.rules", content: `${rulesStamp({ version: "1.2.4", apps: ["stockroom"] })}\nrules_version = '2';` }] } } },
    { method: "GET", url: `${RULES}/projects/${P}/releases/cloud.firestore`, json: { rulesetName: `projects/${P}/rulesets/r2` } },
    { method: "GET", url: `${RULES}/projects/${P}/rulesets/r2`, json: { source: { files: [{ name: "firestore.rules", content: "rules_version = '2';" }] } } },
  ]);
  assert.deepEqual(await deploy.deployed(P, "rules"), { version: "1.2.3", apps: ["shop", "stockroom"] });
  assert.equal(await deploy.deployed(P, "rules"), null);
  assert.deepEqual(await deploy.deployed(P, "rules"), { version: "1.2.4", apps: ["stockroom"] }, "stockroom-only shops read from the stockroom database release");
  assert.deepEqual(await deploy.deployed(P, "rules"), { version: "unknown", apps: [] }, "rules with no stamp stop the step for a person");
  fetch.done();
});

test("the live server code's release and region come from its functions; mixed ones are shown as mixed", async () => {
  const fn = (region, version) => ({ name: `projects/${P}/locations/${region}/functions/f`, serviceConfig: { environmentVariables: { SHOP_RELEASE_VERSION: version } } });
  const { fetch, deploy } = setup([
    { method: "GET", url: FN, json: {} },
    { method: "GET", url: FN, json: { functions: [fn("northamerica-northeast1", "1.2.3")], nextPageToken: "n" } },
    { method: "GET", url: `${FN}?pageToken=n`, json: { functions: [fn("northamerica-northeast1", "1.2.3")] } },
    { method: "GET", url: FN, json: { functions: [fn("us-central1", "1.2.2"), fn("northamerica-northeast1", "1.2.3")] } },
  ]);
  assert.equal(await deploy.deployed(P, "functions"), null);
  assert.deepEqual(await deploy.deployed(P, "functions"), { version: "1.2.3", region: "northamerica-northeast1" });
  assert.deepEqual(await deploy.deployed(P, "functions"), { version: "1.2.2+1.2.3", region: "us-central1+northamerica-northeast1" });
  fetch.done();
});

test("the live pages' release comes from the latest Hosting release message", async () => {
  const H = "https://firebasehosting.googleapis.com/v1beta1/sites";
  const { fetch, deploy } = setup([
    { method: "GET", url: `${H}/${P}/releases?pageSize=1`, json: { releases: [{ message: "lmb-release 1.2.3" }] } },
    { method: "GET", url: `${H}/${P}-stockroom/releases?pageSize=1`, ...notFound },
    { method: "GET", url: `${H}/${P}/releases?pageSize=1`, json: {} },
  ]);
  assert.deepEqual(await deploy.deployed(P, "pages:shop"), { version: "1.2.3", url: `https://${P}.web.app` });
  assert.equal(await deploy.deployed(P, "pages:stockroom"), null);
  assert.equal(await deploy.deployed(P, "pages:shop"), null);
  await assert.rejects(deploy.deployed(P, "pages:other"), /unknown deploy part/);
  fetch.done();
});

// The shared system's front door sends each shop's addresses to the functions (apps/shop/scripts/deployConfig.mjs); the
// build's own profile is the template's, so the region comes from the profile this deploy is for.
test("each app's deploy config gets the functions' region from the profile being deployed", async () => {
  const { deploy, configs } = setup([], { profile: 'window.__SHOP_PROFILE__={"functionsRegion":"northamerica-northeast1","apps":{"shop":true,"stockroom":true}};' });
  await deploy.rules(P, { version: "1.2.3", apps: ["shop", "stockroom"] });
  assert.deepEqual(configs.map((c) => c.env), [0, 1].map(() => ({ SHOP_OWNER_EMAIL: "owner@example.com", SHOP_FUNCTIONS_REGION: "northamerica-northeast1" })));
  assert.equal(functionsRegionIn('window.__SHOP_PROFILE__={"functionsRegion":"nowhere"}'), "");
  assert.equal(functionsRegionIn("not a profile"), "");
});

test("rules deploy each plan app's rules from the release's build folder, with the owner filled in and the release stamped", async () => {
  const { deploy, runs, configs, written } = setup([]);
  await deploy.rules(P, { version: "1.2.3", apps: ["shop", "stockroom"] });
  const stamped = `${rulesStamp({ version: "1.2.3", apps: ["shop", "stockroom"] })}\nrules_version = '2';\n`;
  assert.equal(written.get(B("1.2.3/apps/shop/.deploy/firestore.rules")), stamped, "the old stamp is replaced, not stacked");
  assert.equal(written.get(B("1.2.3/apps/stockroom/.deploy/firestore.rules")), stamped);
  assert.equal(written.get(B("1.2.3/apps/stockroom/public/shop-profile.js")), "window.__SHOP_PROFILE__={}", "the stockroom's deployConfig reads its database and bucket from the shop's profile");
  assert.equal(stampedRules("rules_version = '2';", "// lmb-release: {}"), "// lmb-release: {}\nrules_version = '2';");
  assert.deepEqual(configs, ["shop", "stockroom"].map((app) => ({ args: ["scripts/deployConfig.mjs", "--project", P], cwd: B(`1.2.3/apps/${app}`), env: { SHOP_OWNER_EMAIL: "owner@example.com" } })));
  assert.deepEqual(runs, [
    { command: "firebase", args: ["deploy", "--only", "firestore,storage", "--project", P, "--config", "firebase.deploy.json", "--non-interactive", "--force"], cwd: B("1.2.3/apps/shop") },
    { command: "firebase", args: ["deploy", "--only", "firestore,database,storage", "--project", P, "--config", "firebase.deploy.json", "--non-interactive", "--force"], cwd: B("1.2.3/apps/stockroom") },
  ]);
});

test("data changes run from the release's build of the shop, for that shop", async () => {
  const { deploy, configs } = setup([]);
  await deploy.migrate(P, { version: "1.2.3" });
  assert.deepEqual(configs, [{ args: ["functions/migrations/run.js", "--project", P, "--release", "1.2.3"], cwd: B("1.2.3/apps/shop"), env: undefined }]);
});

test("server code is deployed with its env file and the release stamped in, its region checked and unused secret versions pruned", async () => {
  const fn = (region) => ({ functions: [{ name: `projects/${P}/locations/${region}/functions/f`, serviceConfig: { environmentVariables: { SHOP_RELEASE_VERSION: "1.2.3" } } }] });
  const { deploy, runs, written } = setup([{ method: "GET", url: FN, json: fn("northamerica-northeast1") }, { method: "GET", url: FN, json: fn("us-central1") }]);
  await deploy.functions(P, { version: "1.2.3", region: "northamerica-northeast1", envFile: 'SHOP_OWNER_EMAIL="owner@example.com"\n' });
  assert.equal(written.get(B(`1.2.3/apps/shop/functions/.env.${P}`)), 'SHOP_OWNER_EMAIL="owner@example.com"\nSHOP_RELEASE_VERSION="1.2.3"\n');
  assert.deepEqual(runs[0].args.slice(0, 5), ["deploy", "--only", "functions", "--project", P]);
  assert.deepEqual(runs[1], { command: "firebase", args: ["functions:secrets:prune", "--project", P, "--non-interactive", "--force"], cwd: B("1.2.3/apps/shop") });
  await assert.rejects(deploy.functions(P, { version: "1.2.3", region: "northamerica-northeast1", envFile: "" }), /went to us-central1/);
});

test("a failed secret prune never stops a release", async () => {
  const fn = { functions: [{ name: `projects/${P}/locations/northamerica-northeast1/functions/f`, serviceConfig: { environmentVariables: { SHOP_RELEASE_VERSION: "1.2.3" } } }] };
  const fetch = scriptedFetch([{ method: "GET", url: FN, json: fn }]);
  const ran = [];
  const deploy = deployClient({
    withBuildLock: async (dir, work) => work(), sleep: async () => {}, fetch, token, buildDir: (version) => `/builds/${version}`,
    ownerEmailOf: async () => "owner@example.com", profileScriptOf: async () => "window.__SHOP_PROFILE__={}",
    run: async (command, args) => { ran.push(args[0]); if (args[0] === "functions:secrets:prune") throw new Error("prune refused"); },
    writeText: async () => {},
  });
  await deploy.functions(P, { version: "1.2.3", region: "northamerica-northeast1", envFile: "" });
  assert.ok(ran.includes("functions:secrets:prune"));
});

test("pages: the stockroom gets its own site once; the deploy is stamped with the release", async () => {
  const S = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites`;
  const { fetch, deploy, runs, written } = setup([
    { method: "GET", url: `${S}/${P}-stockroom`, ...notFound },
    { method: "POST", url: `${S}?siteId=${P}-stockroom`, body: {}, json: { name: `projects/${P}/sites/${P}-stockroom` } },
    { method: "GET", url: `${S}/${P}-stockroom`, json: { name: "x" } },
  ]);
  assert.deepEqual(await deploy.pages(P, { version: "1.2.3", app: "stockroom" }), { url: `https://${P}-stockroom.web.app` });
  await deploy.pages(P, { version: "1.2.3", app: "stockroom" });
  assert.deepEqual(await deploy.pages(P, { version: "1.2.3", app: "shop" }), { url: `https://${P}.web.app` });
  assert.equal(written.get(B("1.2.3/apps/shop/dist/shop-profile.js")), "window.__SHOP_PROFILE__={}");
  assert.equal(written.get(B("1.2.3/apps/stockroom/dist/shop-profile.js")), "window.__SHOP_PROFILE__={}");
  assert.deepEqual(runs.map((r) => [r.cwd, r.args.at(6)]), [[B("1.2.3/apps/stockroom"), "lmb-release 1.2.3"], [B("1.2.3/apps/stockroom"), "lmb-release 1.2.3"], [B("1.2.3/apps/shop"), "lmb-release 1.2.3"]]);
  assert.equal(siteOf(P, "shop"), P);
  fetch.done();
});

test("a shop with no saved profile or owner is never deployed", async () => {
  const runs = [];
  const base = { fetch: scriptedFetch([]), token, buildDir: () => "/b", run: async (c, a) => void runs.push(a), writeText: async () => {}, readText: async () => "", withBuildLock: async (_dir, work) => work() };
  await assert.rejects(deployClient({ ...base, ownerEmailOf: async () => "owner@example.com", profileScriptOf: async () => null }).pages(P, { version: "1", app: "shop" }), /no saved shop profile/);
  await assert.rejects(deployClient({ ...base, profileScriptOf: async () => "x" }).rules(P, { version: "1", apps: ["shop"] }), /needs ownerEmailOf/);
  assert.deepEqual(runs, []);
});

const both = (apps) => `// Written by the platform. Do not edit by hand.\nwindow.__SHOP_PROFILE__ = ${JSON.stringify({ version: 1, apps }, null, 2)};\n`;

test("a profile with both apps is the combined admin's; anything else, or anything unreadable, is not", () => {
  assert.equal(bothAppsIn(both({ shop: true, stockroom: true })), true);
  assert.equal(bothAppsIn(both({ shop: true, stockroom: false })), false);
  assert.equal(bothAppsIn(both({ shop: false, stockroom: true })), false);
  assert.equal(bothAppsIn("window.__SHOP_PROFILE__={}"), false);
  assert.equal(bothAppsIn("window.__SHOP_PROFILE__ = {not json"), false);
  assert.equal(bothAppsIn(null), false);
});

test("pages: the last build's files go out again beside the new ones, and a failure there never stops a release", async () => {
  const { deploy, configs, runs } = setup([]);
  await deploy.pages(P, { version: "1.2.3", app: "shop" });
  assert.deepEqual(configs[0], { args: ["scripts/carry-previous-assets.mjs"], cwd: B("1.2.3/apps/shop"), env: { SITE_URL: `https://${P}.web.app` } });
  assert.equal(runs.length, 1);

  const sent = [];
  const failing = deployClient({
    fetch: scriptedFetch([]), token, buildDir: (version) => `/builds/${version}`, withBuildLock: async (_dir, work) => work(),
    ownerEmailOf: async () => "owner@example.com", profileScriptOf: async () => "window.__SHOP_PROFILE__={}",
    copyDir: async () => {}, removeDir: async () => {}, writeText: async () => {}, readText: async () => "",
    run: async (command, args) => { if (args[0].includes("carry")) throw new Error("no network"); sent.push(command); },
  });
  await failing.pages(P, { version: "1.2.3", app: "shop" });
  assert.deepEqual(sent, ["node", "firebase"]);
});

test("pages: a shop with both apps serves a copy of the stockroom at /stockroom/, with its own profile", async () => {
  const profile = both({ shop: true, stockroom: true });
  const { deploy, written, folders } = setup([], { profile });
  await deploy.pages(P, { version: "1.2.3", app: "shop" });
  assert.deepEqual(folders, [["copy", B("1.2.3/apps/stockroom/dist"), B("1.2.3/apps/shop/dist/stockroom")]]);
  assert.equal(written.get(B("1.2.3/apps/shop/dist/stockroom/shop-profile.js")), profile);
  assert.equal(written.get(B("1.2.3/apps/shop/dist/shop-profile.js")), profile);
});

test("pages: a shop-only shop never carries another shop's stockroom copy from the shared build", async () => {
  const { deploy, folders } = setup([], { profile: both({ shop: true, stockroom: false }) });
  await deploy.pages(P, { version: "1.2.3", app: "shop" });
  assert.deepEqual(folders, [["remove", B("1.2.3/apps/shop/dist/stockroom")]]);
});

test("pages: the stockroom's own site is deployed as before, with no copy made", async () => {
  const S = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites`;
  const { deploy, folders } = setup([{ method: "GET", url: `${S}/${P}-stockroom`, json: { name: "x" } }], { profile: both({ shop: true, stockroom: true }) });
  await deploy.pages(P, { version: "1.2.3", app: "stockroom" });
  assert.deepEqual(folders, []);
});

test("every deploy holds the release build folder, so two shops never mix their files in it; reading what is live does not", async () => {
  const { deploy, locks, fetch } = setup([
    { method: "GET", url: `https://firebasehosting.googleapis.com/v1beta1/sites/${P}/releases?pageSize=1`, json: {} },
  ]);
  await deploy.pages(P, { version: "1.2.3", app: "shop" });
  await deploy.migrate(P, { version: "1.2.3" });
  await deploy.deployed(P, "pages:shop");
  assert.deepEqual(locks, ["/builds/1.2.3", "/builds/1.2.3"]);
  fetch.done();
});

test("a site is copied to another site of the project with the same release message, and read back by its name", async () => {
  const H = "https://firebasehosting.googleapis.com/v1beta1";
  const { fetch, deploy } = setup([
    { method: "GET", url: `${H}/sites/${P}/releases?pageSize=1`, json: { releases: [{ message: "lmb-release 1.2.3", version: { name: `sites/${P}/versions/v1` } }] } },
    { method: "GET", url: `${H}/projects/${P}/sites/lmb-test-goods`, ...notFound },
    { method: "POST", url: `${H}/projects/${P}/sites?siteId=lmb-test-goods`, json: {} },
    { method: "POST", url: `${H}/sites/lmb-test-goods/versions:clone`, json: { name: `projects/${P}/operations/op1`, done: false } },
    { method: "GET", url: `${H}/projects/${P}/operations/op1`, json: { name: `projects/${P}/operations/op1`, done: true, response: { name: "sites/lmb-test-goods/versions/v9" } } },
    { method: "POST", url: `${H}/sites/lmb-test-goods/releases?versionName=sites%2Flmb-test-goods%2Fversions%2Fv9`, json: {} },
    { method: "GET", url: `${H}/sites/lmb-test-goods/releases?pageSize=1`, json: { releases: [{ message: "lmb-release 1.2.3" }] } },
  ], { sleep: async () => {} });
  assert.deepEqual(await deploy.copySite(P, { site: "lmb-test-goods", version: "1.2.3" }), { url: "https://lmb-test-goods.web.app" });
  assert.deepEqual(await deploy.deployed(P, "site:lmb-test-goods"), { version: "1.2.3", url: "https://lmb-test-goods.web.app" });
  fetch.done();
});

test("a copy refuses the project's own site, and a source on another version", async () => {
  const H = "https://firebasehosting.googleapis.com/v1beta1";
  const { deploy } = setup([
    { method: "GET", url: `${H}/sites/${P}/releases?pageSize=1`, json: { releases: [{ message: "lmb-release 1.2.2", version: { name: `sites/${P}/versions/v1` } }] } },
  ]);
  await assert.rejects(deploy.copySite(P, { site: P, version: "1.2.3" }), /isn't another Hosting site/);
  await assert.rejects(deploy.copySite(P, { site: "lmb-test-goods", version: "1.2.3" }), /is on 1\.2\.2, not 1\.2\.3/);
});

test("functionsFingerprint is deterministic, ignores dev and generated project files, and reacts to code, config, region, and env changes", async () => {
  const appDir = await mkdtemp(join(tmpdir(), "fn-hash-"));
  try {
    await mkdir(join(appDir, "functions", "sub"), { recursive: true });
    await mkdir(join(appDir, "functions", "node_modules", "pkg"), { recursive: true });
    await mkdir(join(appDir, "functions", ".git"), { recursive: true });
    await writeFile(join(appDir, "firebase.json"), JSON.stringify({ functions: [{ source: "functions", runtime: "nodejs22" }] }));
    await writeFile(join(appDir, "functions", "index.js"), "export const a = 1;\n");
    await writeFile(join(appDir, "functions", "package-lock.json"), "{\"lockfileVersion\":3}\n");
    await writeFile(join(appDir, "functions", "sub", "helper.js"), "export const b = 2;\n");

    const settings = join(appDir, "functions", ".env");
    await writeFile(settings, "IGNORED_ROUTES=/old\n");
    const before = await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" });
    await writeFile(settings, "IGNORED_ROUTES=/new\n");
    const base = await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" });
    assert.notEqual(base, before);
    assert.match(base, /^[0-9a-f]{64}$/);
    assert.equal(await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" }), base);

    // Ignored files/directories do not change the hash.
    await writeFile(join(appDir, "functions", `.env.${P}`), "X=2\n");
    await writeFile(join(appDir, "functions", "debug.log"), "hi\n");
    await writeFile(join(appDir, "functions", "index.test.js"), "test\n");
    await writeFile(join(appDir, "functions", "index.test.ts"), "test\n");
    await writeFile(join(appDir, "functions", "shop.fakes.mjs"), "fake\n");
    await writeFile(join(appDir, "functions", "README.md"), "doc\n");
    await writeFile(join(appDir, "functions", "node_modules", "pkg", "index.js"), "dep\n");
    await writeFile(join(appDir, "functions", ".git", "HEAD"), "ref\n");
    assert.equal(await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" }), base);

    // Relevant inputs all change the hash.
    assert.notEqual(await functionsFingerprint({ appDir, region: "us-central1", envFile: "A=1\n" }), base);
    assert.notEqual(await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=2\n" }), base);
    await writeFile(join(appDir, "functions", "sub", "helper.js"), "export const b = 3;\n");
    const afterCode = await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" });
    assert.notEqual(afterCode, base);
    await writeFile(join(appDir, "functions", "package-lock.json"), "{\"lockfileVersion\":3,\"x\":1}\n");
    const afterLock = await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" });
    assert.notEqual(afterLock, afterCode);
    await writeFile(join(appDir, "firebase.json"), JSON.stringify({ functions: [{ source: "functions", runtime: "nodejs20" }] }));
    assert.notEqual(await functionsFingerprint({ appDir, region: "northamerica-northeast1", envFile: "A=1\n" }), afterLock);
  } finally {
    await rm(appDir, { recursive: true, force: true });
  }
});

test("deployedFunctions returns hash only when every function shares one non-empty hash, and deploy.functions writes SHOP_FUNCTIONS_HASH when given", async () => {
  const fn = (version, hash) => ({
    name: `projects/${P}/locations/northamerica-northeast1/functions/f`,
    serviceConfig: { environmentVariables: { SHOP_RELEASE_VERSION: version, ...(hash === undefined ? {} : { SHOP_FUNCTIONS_HASH: hash }) } },
  });
  const { fetch, deploy, written } = setup([
    { method: "GET", url: FN, json: { functions: [fn("1.2.3", "abc"), fn("1.2.3", "abc")] } },
    { method: "GET", url: FN, json: { functions: [fn("1.2.3", "abc"), fn("1.2.3", "def")] } },
    { method: "GET", url: FN, json: { functions: [fn("1.2.3", "abc"), fn("1.2.3")] } },
    { method: "GET", url: FN, json: { functions: [fn("1.2.3", "abc")] } },
  ]);
  assert.deepEqual(await deploy.deployed(P, "functions"), { version: "1.2.3", region: "northamerica-northeast1", hash: "abc" });
  assert.deepEqual(await deploy.deployed(P, "functions"), { version: "1.2.3", region: "northamerica-northeast1" });
  assert.deepEqual(await deploy.deployed(P, "functions"), { version: "1.2.3", region: "northamerica-northeast1" });
  await deploy.functions(P, { version: "1.2.3", region: "northamerica-northeast1", envFile: 'A="1"\n', functionsHash: "abc" });
  assert.equal(written.get(B(`1.2.3/apps/shop/functions/.env.${P}`)), 'A="1"\nSHOP_RELEASE_VERSION="1.2.3"\nSHOP_FUNCTIONS_HASH="abc"\n');
  fetch.done();
});
