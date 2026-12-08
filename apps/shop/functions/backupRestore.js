// Bring back products, customers or orders from one day's nightly backup, by the shop owner themselves (legal plan
// part 6, choice 6: shops restore their own data). Reads the per-collection copies runJsonBackup wrote
// (backups/<day>/json/<collection>.ndjson.gz) and never deletes anything added since that day.
//
//   products   books (with their private fields): ones that are gone come back; with "replace", changed ones go back
//              to how they were too, but every stock count stays as it is now (stock only moves through sales,
//              refunds and counts, functions/inventory.js)
//   customers  customers and their notes: the same two choices
//   orders     only orders that are gone come back. An order that still exists is never touched, so a payment,
//              refund or shipment recorded since can't be undone by a restore (payment authority stays put)
//
// Before writing, the current copy of every document it will replace is saved to restores/<stamp>/before.ndjson.gz,
// so a restore can itself be undone, and the restore is written to the shop's audit log. A preview (apply: false)
// reads and counts only.
const zlib = require("zlib");
const { decodeValue, encodeValue } = require("./backupJson");

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DOCS = 5000;
const BATCH = 400;
const PARTS = {
  products: { files: [["books", "books"], ["_group_private", "books/"]], replaceable: true },
  customers: { files: [["customers", "customers"], ["customerNotes", "customerNotes"]], replaceable: true },
  orders: { files: [["orders", "orders"]], replaceable: false },
};
const MODES = ["missing", "replace"];

/** One backup file's documents ({ path, data } lines), only those under `prefix`; [] when the day has no such file. */
async function readPart(bucket, day, file, prefix) {
  const ref = bucket.file(`backups/${day}/json/${file}.ndjson.gz`);
  const [exists] = await ref.exists();
  if (!exists) return [];
  const [buf] = await ref.download();
  return zlib.gunzipSync(buf).toString("utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
    .filter((doc) => typeof doc?.path === "string" && doc.path.startsWith(prefix) && doc.path.split("/").length % 2 === 0);
}

/** The restored product with today's stock counts kept: the shop-wide count and each size's or colour's. */
function keepStock(restored, current) {
  if (!current) return restored;
  const out = { ...restored };
  if ("stockLevel" in current) out.stockLevel = current.stockLevel; else delete out.stockLevel;
  if (Array.isArray(out.variants)) {
    const now = new Map((Array.isArray(current.variants) ? current.variants : []).map((v) => [v?.id, v]));
    out.variants = out.variants.map((v) => {
      const cur = now.get(v?.id);
      if (!cur) return v;
      const kept = { ...v };
      for (const key of ["stockLevel", "stock"]) { if (key in cur) kept[key] = cur[key]; else delete kept[key]; }
      return kept;
    });
  }
  return out;
}

/**
 * What a restore would do: { back: [{ path, data }] (gone now), replace: [{ path, data, before }] (changed), same }.
 * `current` maps each path to today's data (encoded like the backup), or null when it is gone. Pure.
 */
function planRestore(docs, current, { part, mode }) {
  const back = [], replace = [];
  let same = 0;
  for (const doc of docs) {
    const now = current.get(doc.path) ?? null;
    if (now === null) { back.push(doc); continue; }
    const wanted = part === "products" && doc.path.split("/").length === 2 ? keepStock(doc.data, now) : doc.data;
    if (JSON.stringify(wanted) === JSON.stringify(now)) { same += 1; continue; }
    if (mode === "replace" && PARTS[part].replaceable) replace.push({ path: doc.path, data: wanted, before: now });
    else same += 1;
  }
  return { back, replace, same };
}

async function restoreFromBackup({ db, bucket, types, day, part, mode = "missing", apply = false, by, now = () => new Date() }) {
  if (!DAY_RE.test(String(day || ""))) return { status: 400, body: { error: "Pick a backup day." } };
  if (!PARTS[part]) return { status: 400, body: { error: "Pick products, customers or orders." } };
  if (!MODES.includes(mode)) return { status: 400, body: { error: "Pick what to bring back." } };
  const [hasManifest] = await bucket.file(`backups/${day}/json/manifest.json`).exists();
  if (!hasManifest) return { status: 404, body: { error: "That day's backup can't be used to bring things back. Pick another day." } };

  const docs = [];
  for (const [file, prefix] of PARTS[part].files) docs.push(...(await readPart(bucket, day, file, prefix)));
  if (docs.length > MAX_DOCS) return { status: 413, body: { error: `That backup holds more than ${MAX_DOCS} of these. Write to us from your account page and we'll bring them back for you.` } };

  const current = new Map();
  for (let i = 0; i < docs.length; i += 100) {
    const refs = docs.slice(i, i + 100).map((doc) => db.doc(doc.path));
    const snaps = refs.length ? await db.getAll(...refs) : [];
    snaps.forEach((snap, j) => current.set(docs[i + j].path, snap.exists ? encodeValue(snap.data()) : null));
  }
  const plan = planRestore(docs, current, { part, mode });
  const counts = { inBackup: docs.length, back: plan.back.length, replace: plan.replace.length, same: plan.same };
  if (!apply) return { status: 200, body: { preview: counts } };
  if (!plan.back.length && !plan.replace.length) return { status: 200, body: { restored: counts } };

  const stamp = now().toISOString();
  const safety = `restores/${stamp.replace(/[:.]/g, "-")}-${part}`;
  if (plan.replace.length) {
    const lines = plan.replace.map(({ path, before }) => JSON.stringify({ path, data: before }));
    await bucket.file(`${safety}/before.ndjson.gz`).save(zlib.gzipSync(Buffer.from(lines.join("\n") + "\n", "utf8")), { resumable: false, contentType: "application/gzip" });
  }
  const writes = [...plan.back, ...plan.replace];
  for (let i = 0; i < writes.length; i += BATCH) {
    const batch = db.batch();
    for (const { path, data } of writes.slice(i, i + BATCH)) batch.set(db.doc(path), decodeValue(data, types));
    await batch.commit();
  }
  const words = { products: ["product", "products"], customers: ["customer record", "customer records"], orders: ["order", "orders"] }[part];
  const n = (k) => `${k} ${words[k === 1 ? 0 : 1]}`;
  await db.collection("audit-log").add({
    type: "restore", createdAt: stamp, by: by || null, day, part, mode, ...counts,
    message: `Brought back ${n(plan.back.length)} from the ${day} backup${plan.replace.length ? `, and put ${n(plan.replace.length)} back to how they were (their copies from before are saved)` : ""}`,
    savedBefore: plan.replace.length ? `${safety}/before.ndjson.gz` : null,
  });
  return { status: 200, body: { restored: counts } };
}

module.exports = { PARTS, MAX_DOCS, keepStock, planRestore, restoreFromBackup };
