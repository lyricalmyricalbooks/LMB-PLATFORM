// Restore rehearsal: proves a shop's nightly document copy (functions/backupJson.js) really brings the shop back,
// against the real database engine (the Firestore emulator). It makes a practice shop and a neighbour, takes a backup,
// breaks the practice shop, brings it back both ways (the owner's own "bring back" in the Stockroom, and the platform's
// scripts/restore-json-backup.mjs after a total loss), and checks every document. It never reaches a real project:
// it stops unless the emulator address is set, and uses a made-up "demo-" project.
// CI runs it on every pull request (job shop-rules). Locally, with Java 21:
//   npm ci --prefix apps/shop/functions
//   npx -y firebase-tools@15.32.1 emulators:exec --only firestore --project demo-rehearsal "node apps/shop/scripts/restore-rehearsal.mjs"
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("Run this inside the Firestore emulator (see the top of this file). It never runs against a real project.");
  process.exit(1);
}
const PROJECT = "demo-rehearsal";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const admin = require("./adminSdk.js")(require("firebase-admin"));
const { runJsonBackup, encodeValue } = require("./backupJson.js");
const { restoreFromBackup } = require("./backupRestore.js");
const { runInShop, scopedAdmin } = require("./shopScope.js");

admin.initializeApp({ projectId: PROJECT });
const root = admin.firestore();
const scoped = scopedAdmin(admin);
const { Timestamp, GeoPoint, FieldPath } = admin.firestore;

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) { failures++; if (detail !== undefined) console.log("     ", JSON.stringify(detail).slice(0, 600)); }
}

// The backup's Storage bucket, held in memory: exactly the calls backupJson.js and backupRestore.js make.
const files = new Map();
const bucket = {
  file: (name) => ({
    save: async (body) => { files.set(name, Buffer.from(body)); },
    exists: async () => [files.has(name)],
    download: async () => [files.get(name)],
  }),
};

/** Every document in one shop's folder: { "books/a": data }, encoded so dates and places compare exactly. */
async function snapshot(shop) {
  const out = {};
  const walk = async (docRef) => {
    for (const col of await docRef.listCollections()) {
      for (const ref of await col.listDocuments()) {
        const snap = await ref.get();
        if (snap.exists) out[ref.path.slice(`shops/${shop}/`.length)] = runInShop({ id: shop }, () => encodeValue(snap.data()));
        await walk(ref);
      }
    }
  };
  await walk(root.doc(`shops/${shop}`));
  return out;
}
const differences = (want, got) => [...new Set([...Object.keys(want), ...Object.keys(got)])].filter((p) => !isDeepStrictEqual(want[p], got[p]));

async function seed(shop) {
  const at = (path) => root.doc(`shops/${shop}/${path}`);
  const when = new Timestamp(1_760_000_000, 123_000_000);
  const batch = root.batch();
  batch.set(at("books/atlas"), { title: "Atlas", retailPrice: 28.5, stockLevel: 12, status: "published", createdAt: when });
  batch.set(at("books/atlas/private/admin"), { costPrice: 9.25, shelfLocation: "B2" });
  batch.set(at("books/shirt"), { title: "Shirt", retailPrice: 30, status: "published", variants: [{ id: "s", stockLevel: 4 }, { id: "m", stockLevel: 7 }] });
  batch.set(at("customers/ada"), { email: "ada@example.com", name: "Ada", where: new GeoPoint(43.66, -79.43) });
  batch.set(at("customerNotes/ada"), { note: "Likes signed copies" });
  batch.set(at("orders/o1"), { status: "paid", total: 28.5, items: [{ bookId: "atlas", qty: 1 }], createdAt: when, book: at("books/atlas") });
  batch.set(at("orders/o2"), { status: "paid", total: 30, createdAt: when });
  batch.set(at("pages/about"), { status: "published", title: "About", body: "Hello", nested: { list: [1, "two", null, { deep: true }] } });
  batch.set(at("settings/store"), { name: "Practice Press", currency: "CAD" });
  // More than one page of a backup read (400), so paging is exercised.
  for (let i = 0; i < 450; i++) batch.set(at(`analytics/d${String(i).padStart(3, "0")}`), { visits: i });
  await batch.commit();
  await root.doc(`shops/${shop}`).set({ ownerEmail: "owner@example.com" });
}

await seed("practice");
await seed("neighbour");
const before = await snapshot("practice");
const neighbour = await snapshot("neighbour");
const day = "2026-01-15";

const inPractice = (fn) => runInShop({ id: "practice" }, () => fn(scoped.firestore()));
const manifest = await inPractice((db) => runJsonBackup({ db, bucket, folder: `backups/${day}/json`, idField: FieldPath.documentId() }));
check("backup is complete", manifest.complete, manifest.collections.filter((c) => !c.complete));
check("backup holds every document of the shop", manifest.documents === Object.keys(before).length, { copied: manifest.documents, inShop: Object.keys(before).length });

// ---- 1. Ordinary mistakes, fixed by the owner: Stockroom › Backups › Bring back ----
const at = (p) => root.doc(`shops/practice/${p}`);
await at("books/atlas").delete();
await at("books/atlas/private/admin").delete();
await at("books/shirt").update({ title: "Shirt (wrong)", variants: [{ id: "s", stockLevel: 1 }, { id: "m", stockLevel: 2 }] });
await at("customers/ada").delete();
await at("customerNotes/ada").delete();
await at("orders/o1").delete();
await at("orders/o2").update({ status: "refunded" });

const bringBack = (part, mode, apply) => inPractice((db) => restoreFromBackup({
  db, bucket, types: { Timestamp, GeoPoint, ref: (p) => db.doc(p) }, day, part, mode, apply, by: "owner@example.com",
}));

const preview = await bringBack("products", "replace", false);
check("preview counts what will come back and change", preview.body.preview?.back === 2 && preview.body.preview?.replace === 1, preview.body);
check("preview writes nothing", !(await at("books/atlas").get()).exists);
for (const [part, mode] of [["products", "replace"], ["customers", "missing"], ["orders", "missing"]]) {
  const res = await bringBack(part, mode, true);
  check(`bring back ${part}`, res.status === 200 && !!res.body.restored, res);
}
const after = await snapshot("practice");
for (const p of ["books/atlas", "books/atlas/private/admin", "customers/ada", "customerNotes/ada", "orders/o1"]) {
  check(`${p} is back exactly as it was`, isDeepStrictEqual(after[p], before[p]), { want: before[p], got: after[p] });
}
check("a link to another record still points inside the shop", (await at("orders/o1").get()).data()?.book?.path === "shops/practice/books/atlas");
check("the changed product is put back", after["books/shirt"]?.title === "Shirt", after["books/shirt"]);
check("today's stock counts are kept", after["books/shirt"]?.variants?.map((v) => v.stockLevel).join() === "1,2", after["books/shirt"]?.variants);
check("an order that still exists is never touched", after["orders/o2"]?.status === "refunded", after["orders/o2"]);
check("each restore is written to the shop's history", Object.keys(after).filter((p) => p.startsWith("audit-log/")).length === 3);
check("the replaced copy is saved first", [...files.keys()].some((n) => n.startsWith("restores/") && n.endsWith("before.ndjson.gz")));

// ---- 2. Total loss, fixed by the platform: scripts/restore-json-backup.mjs ----
const folder = mkdtempSync(path.join(tmpdir(), "restore-rehearsal-"));
for (const [name, body] of files) {
  if (name.startsWith(`backups/${day}/json/`)) writeFileSync(path.join(folder, path.basename(name)), body);
}
const script = fileURLToPath(new URL("restore-json-backup.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script, ...args, "--shop", "practice", "--project", PROJECT], { encoding: "utf8", env: process.env, timeout: 120_000 });
const emptyShop = async () => { for (const col of await root.doc("shops/practice").listCollections()) await root.recursiveDelete(col); };

for (const [label, source] of [["the day's folder", folder], ["the one downloaded file", path.join(folder, "backup.json")]]) {
  await emptyShop();
  const dry = run(source);
  check(`from ${label}: the dry run writes nothing`, dry.status === 0 && Object.keys(await snapshot("practice")).length === 0, dry.stderr || dry.stdout);
  const real = run(source, "--apply");
  check(`from ${label}: the restore runs`, real.status === 0, real.stderr || real.stdout);
  const diff = differences(before, await snapshot("practice"));
  check(`from ${label}: every document is back exactly`, diff.length === 0, diff.slice(0, 10));
}
rmSync(folder, { recursive: true, force: true });
check("the neighbouring shop was never touched", differences(neighbour, await snapshot("neighbour")).length === 0);

console.log(failures ? `\n${failures} check(s) failed.` : "\nRestore rehearsal passed.");
process.exit(failures ? 1 : 0);
