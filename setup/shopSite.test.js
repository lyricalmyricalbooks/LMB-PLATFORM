import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { BUILD_SCRIPTS, buildAndPublish, buildShopSite, publishShopSite, publishedProfile, siteFolder } from "./shopSite.js";
import { googleClients } from "../clients/google.js";
import { parseProfileScript } from "../apps/shop/scripts/shopProfile.mjs";

const EXAMPLE = JSON.parse(readFileSync(new URL("../profile/examples/test-shop.json", import.meta.url), "utf8"));
const PROFILE = (id) => ({ ...structuredClone(EXAMPLE), shopId: id, siteUrl: `https://${id}.example` });
const SHOP = (id, extra = {}) => ({ id, tenant: `${id}-abc123`, status: "open", record: { profile: PROFILE(id) }, ...extra });

async function builtApp() {
  const dist = await mkdtemp(join(tmpdir(), "dist-"));
  await writeFile(join(dist, "index.html"), "<html>blank app</html>");
  await mkdir(join(dist, "assets"));
  await writeFile(join(dist, "assets", "app.js"), "app");
  return dist;
}

/** Stands in for the three build scripts: writes what they write, for the shop the profile names. */
function fakeScripts({ books = ["night-buses"], fail } = {}) {
  const runs = [];
  const run = async (script, { env }) => {
    const name = basename(script);
    runs.push({ name, env });
    if (name === fail) throw new Error(`${name} stopped with code 1.`);
    const dir = env.SHOP_BUILD_DIR;
    const profile = parseProfileScript(await readFile(env.SHOP_PROFILE_FILE, "utf8"));
    const write = async (file, text) => { await mkdir(dirname(join(dir, file)), { recursive: true }); await writeFile(join(dir, file), text); };
    if (name === "generate-sitemap.mjs") {
      const locs = ["/", ...books.map((b) => `/books/${b}`), "/account"].map((p) => `<url><loc>${profile.siteUrl}${p}</loc></url>`).join("");
      await write("prerender-routes.xml", `<urlset>${locs}</urlset>`);
      await write("sitemap.xml", `<urlset>${profile.shopId}</urlset>`);
      await write("robots.txt", "User-agent: *");
      await write("llms.txt", profile.shopId);
    }
    if (name === "build-storefront-data.mjs") await write("storefront-data.json", JSON.stringify({ shop: profile.shopId }));
    if (name === "prerender-storefront.mjs") {
      await write("index.html", `<html>${profile.shopId} home</html>`);
      for (const b of books) await write(`books/${b}.html`, `<html>${profile.shopId} ${b}</html>`);
    }
  };
  return { run, runs };
}

function fakeBucket(initial = {}) {
  const objects = new Map(Object.entries(initial));
  return {
    objects,
    async list(_p, folder) { return [...objects.keys()].filter((k) => k.startsWith(folder)); },
    async upload(_p, folder, name, body, type) { objects.set(folder + name, { body: String(body), type }); },
    async remove(_p, folder, name) { assert.ok(name.startsWith(folder)); objects.delete(name); },
    async label(_p, folder, name, labels) { objects.set(folder + name, { ...objects.get(folder + name), labels }); },
  };
}

test("the catalogue file carries its snapshot time as a label, so the page refresh needn't fetch it", async () => {
  const dist = await builtApp();
  const bucket = fakeBucket();
  const scripts = fakeScripts();
  const run = async (script, options) => {
    await scripts.run(script, options);
    if (basename(script) === "build-storefront-data.mjs") await writeFile(join(options.env.SHOP_BUILD_DIR, "storefront-data.json"), JSON.stringify({ v: 1, readTime: "2026-11-17T01:02:03.456789Z" }));
  };
  await buildAndPublish({ shop: SHOP("press-a"), siteFiles: bucket, projectId: "lmb-test-shop", distDir: dist, run, version: "1.2.3" });
  assert.deepEqual(bucket.objects.get("shops/press-a/site/storefront-data.json").labels, { readTime: "2026-11-17T01:02:03.456789Z", version: "1.2.3" });
  // A file with no snapshot time (or a bucket client without labels) is published as before, with no label.
  const plain = fakeBucket();
  await buildAndPublish({ shop: SHOP("press-a"), siteFiles: plain, projectId: "lmb-test-shop", distDir: dist, run: fakeScripts().run });
  assert.equal(plain.objects.get("shops/press-a/site/storefront-data.json").labels, undefined);
});

test("the profile the pages read is the shop's own, with its sign-in list", () => {
  assert.deepEqual(publishedProfile(SHOP("press-a")), { ...PROFILE("press-a"), tenant: "press-a-abc123" });
  assert.throws(() => publishedProfile({ id: "press-a", record: { profile: PROFILE("press-b") } }), /no profile for its own id/);
  assert.throws(() => publishedProfile({ id: "press-a", record: {} }), /no profile/);
});

test("builds one shop's files from its own profile, in its own folder, and keeps only what the front door serves", async () => {
  const dist = await builtApp();
  const { run, runs } = fakeScripts();
  const { workDir, files } = await buildShopSite({ shop: SHOP("press-a"), distDir: dist, run, env: { SITE_URL: "https://wrong.example", SITE_BASE: "/x", PATH: "/bin" } });
  assert.deepEqual(runs.map((r) => r.name), [...BUILD_SCRIPTS]);
  for (const { env } of runs) {
    assert.equal(env.SHOP_BUILD_DIR, workDir);
    assert.equal(env.SITE_URL, undefined);
    assert.equal(env.SITE_BASE, undefined);
    assert.equal(env.PATH, "/bin");
  }
  const profile = parseProfileScript(await readFile(join(workDir, "shop-profile.js"), "utf8"));
  assert.equal(profile.tenant, "press-a-abc123");
  // The account page is not a page the front door snapshots; the app's own files are not the shop's.
  assert.deepEqual(files.sort(), ["books/night-buses.html", "index.html", "llms.txt", "robots.txt", "sitemap.xml", "storefront-data.json"]);
  // The built app is left as it was.
  assert.equal(await readFile(join(dist, "index.html"), "utf8"), "<html>blank app</html>");
});

test("publishes into the shop's folder only, and takes down pages this run didn't draw", async () => {
  const dist = await builtApp();
  const bucket = fakeBucket({
    "shops/press-a/site/books/taken-down.html": { body: "old" },
    "shops/press-b/site/index.html": { body: "B home" },
  });
  const first = await buildAndPublish({ shop: SHOP("press-a"), siteFiles: bucket, projectId: "lmb-test-shop", distDir: dist, run: fakeScripts().run });
  assert.deepEqual(first.removed, ["books/taken-down.html"]);
  assert.equal(bucket.objects.get("shops/press-a/site/index.html").body, "<html>press-a home</html>");
  assert.match(bucket.objects.get("shops/press-a/site/index.html").type, /text\/html/);
  assert.match(bucket.objects.get("shops/press-a/site/sitemap.xml").type, /xml/);
  assert.equal(bucket.objects.get("shops/press-b/site/index.html").body, "B home");

  // Run again: the same files, nothing removed.
  const again = await buildAndPublish({ shop: SHOP("press-a"), siteFiles: bucket, projectId: "lmb-test-shop", distDir: dist, run: fakeScripts().run });
  assert.deepEqual(again, { uploaded: first.uploaded, removed: [] });
});

test("a build that fails publishes nothing, so the last good files stay", async () => {
  const dist = await builtApp();
  const bucket = fakeBucket({ "shops/press-a/site/index.html": { body: "last good" } });
  for (const fail of BUILD_SCRIPTS) {
    await assert.rejects(buildAndPublish({ shop: SHOP("press-a"), siteFiles: bucket, projectId: "lmb-test-shop", distDir: dist, run: fakeScripts({ fail }).run }), /stopped/);
  }
  assert.deepEqual([...bucket.objects.keys()], ["shops/press-a/site/index.html"]);
  await assert.rejects(publishShopSite({ siteFiles: bucket, projectId: "p", shopId: "press-a", workDir: dist, files: ["sitemap.xml"] }), /no home page/);
  await assert.rejects(buildShopSite({ shop: SHOP("press-a"), distDir: join(dist, "missing"), run: fakeScripts().run }), /no built app/);
});

test("the bucket client reads and writes only inside a shop's site folder", async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method });
    if (String(url).includes("/defaultBucket")) return new Response(JSON.stringify({ bucket: { name: "projects/p/buckets/lmb-test-shop.appspot.com" } }));
    if (init.method === "GET") return new Response(JSON.stringify({ items: [{ name: "shops/press-a/site/index.html" }] }));
    return new Response("{}");
  };
  const { siteFiles } = googleClients({ fetch, token: async () => "t" });
  assert.equal(siteFolder("press-a"), "shops/press-a/site/");
  assert.deepEqual(await siteFiles.list("p", "shops/press-a/site/"), ["shops/press-a/site/index.html"]);
  await siteFiles.upload("p", "shops/press-a/site/", "books/x.html", "<html>", "text/html");
  assert.match(calls.at(-1).url, /name=shops%2Fpress-a%2Fsite%2Fbooks%2Fx\.html/);
  await siteFiles.remove("p", "shops/press-a/site/", "shops/press-a/site/books/x.html");
  assert.match(calls.at(-1).url, /\/o\/shops%2Fpress-a%2Fsite%2Fbooks%2Fx\.html$/);
  await siteFiles.label("p", "shops/press-a/site/", "storefront-data.json", { readTime: "2026-11-17T01:02:03Z" });
  assert.equal(calls.at(-1).method, "PATCH");
  assert.match(calls.at(-1).url, /\/o\/shops%2Fpress-a%2Fsite%2Fstorefront-data\.json\?fields=metadata$/);
  assert.deepEqual(await siteFiles.labels("p", "shops/press-a/site/", "storefront-data.json"), {});
  await assert.rejects(siteFiles.labels("p", "shops/press-b/", "x"), /isn't a/);
  for (const [folder, name] of [["shops/press-a/", "x"], ["shops/press-a/site/../", "x"], ["shops/Press/site/", "x"], ["shops/press-a/site/", "../b/site/x"], ["shops/press-a/site/", "a//b"], ["shops/press-a/site/", ""]]) {
    await assert.rejects(siteFiles.upload("p", folder, name, "", "text/plain"), /isn't a/);
  }
  await assert.rejects(siteFiles.list("p", ""), /isn't a shop's site folder/);
});

test("IndexNow's key file is published and the list of pages comes back to the caller", async () => {
  const dist = await builtApp();
  const key = "ab".repeat(16);
  const scripts = fakeScripts();
  const run = async (script, options) => {
    await scripts.run(script, options);
    if (basename(script) !== "generate-sitemap.mjs") return;
    await writeFile(join(options.env.SHOP_BUILD_DIR, `${key}.txt`), key);
    await writeFile(join(options.env.SHOP_BUILD_DIR, ".indexnow.json"), JSON.stringify({ key, urls: [] }));
    await writeFile(join(options.env.SHOP_BUILD_DIR, ".pictures.json"), JSON.stringify({ sign: "00" }));
  };
  const bucket = fakeBucket();
  const result = await buildAndPublish({ shop: SHOP("press-a"), siteFiles: bucket, projectId: "lmb-test-shop", distDir: dist, run });
  assert.deepEqual(result.indexNow, { key, urls: [] });
  assert.equal(bucket.objects.get(`shops/press-a/site/${key}.txt`).body, key);
  assert.equal(bucket.objects.has("shops/press-a/site/.indexnow.json"), false);
  assert.deepEqual(result.pictures, { sign: "00" }, "the home page's pictures come back to whoever published");
  assert.equal(bucket.objects.has("shops/press-a/site/.pictures.json"), false);
});

test("siteFiles caches the bucket lookup per project and retries after failure", async () => {
  let bucketCalls = 0;
  let failBucket = true;
  const fetch = async (url, init) => {
    const s = String(url);
    if (s.includes("/defaultBucket")) {
      bucketCalls += 1;
      if (failBucket) {
        failBucket = false;
        return new Response(JSON.stringify({ error: { message: "temporary" } }), { status: 500 });
      }
      return new Response(JSON.stringify({ bucket: { name: "projects/p/buckets/lmb-test-shop.appspot.com" } }));
    }
    if (init.method === "GET") return new Response(JSON.stringify({ items: [{ name: "shops/press-a/site/index.html" }] }));
    return new Response("{}");
  };
  const { siteFiles } = googleClients({ fetch, token: async () => "t" });
  await assert.rejects(siteFiles.list("p", "shops/press-a/site/"), /temporary/);
  assert.equal(bucketCalls, 1);

  await Promise.all([
    siteFiles.list("p", "shops/press-a/site/"),
    siteFiles.upload("p", "shops/press-a/site/", "index.html", "<html>", "text/html"),
    siteFiles.upload("p", "shops/press-a/site/", "robots.txt", "ok", "text/plain"),
    siteFiles.label("p", "shops/press-a/site/", "storefront-data.json", { readTime: "2026-11-17T01:02:03Z" }),
    siteFiles.labels("p", "shops/press-a/site/", "storefront-data.json"),
    siteFiles.remove("p", "shops/press-a/site/", "shops/press-a/site/old.html"),
  ]);
  assert.equal(bucketCalls, 2);
});

test("publishShopSite uploads and removes files concurrently and waits for uploads before removing stale ones", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "publish-conc-"));
  const files = ["index.html", ...Array.from({ length: 10 }, (_, i) => `books/b${i}.html`)];
  await mkdir(join(workDir, "books"));
  for (const name of files) await writeFile(join(workDir, name), name);

  let inFlight = 0;
  let maxInFlight = 0;
  let uploadsDone = 0;
  let listedAfterUploads = false;
  const uploaded = [];
  const removed = [];
  const stale = ["shops/press-a/site/books/old-1.html", "shops/press-a/site/books/old-2.html"];
  const siteFiles = {
    async upload(_p, folder, name) {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 15));
      uploaded.push(folder + name);
      uploadsDone += 1;
      inFlight -= 1;
    },
    async list() {
      listedAfterUploads = uploadsDone === files.length;
      return [...uploaded, ...stale];
    },
    async remove(_p, _folder, name) {
      removed.push(name);
    },
  };
  const result = await publishShopSite({ siteFiles, projectId: "p", shopId: "press-a", workDir, files });
  assert.equal(result.uploaded, files.length);
  assert.deepEqual(result.removed, ["books/old-1.html", "books/old-2.html"]);
  assert.equal(listedAfterUploads, true);
  assert.ok(maxInFlight > 1 && maxInFlight <= 8, `expected 2..8 concurrent uploads, saw ${maxInFlight}`);
  assert.deepEqual(removed.sort(), stale.sort());
});

test("a failed upload drains the first batch and never starts the next file", async (t) => {
  const workDir = await mkdtemp(join(tmpdir(), "failed-upload-"));
  t.after(() => rm(workDir, { recursive: true, force: true }));
  const files = ["index.html", ...Array.from({ length: 8 }, (_, i) => i + ".html")];
  for (const name of files) await writeFile(join(workDir, name), name);
  let started = 0;
  let finished = 0;
  const siteFiles = {
    async upload() {
      if (++started === 1) throw new Error("upload failed");
      await new Promise((resolve) => setImmediate(resolve));
      finished++;
    },
  };
  await assert.rejects(publishShopSite({ siteFiles, projectId: "p", shopId: "press-a", workDir, files }), /upload failed/);
  assert.equal(started, 8);
  assert.equal(finished, 7);
});
