// Product kinds (products round two, step 1, 3 December 2026): the shop's list of product kinds is Shopify's Standard
// Product Taxonomy, which Shopify publishes for anyone to use under the MIT licence
// (https://github.com/Shopify/product-taxonomy). This script turns one pinned release into the small file the admin
// loads when an owner picks a product's kind: public/product-kinds/kinds.en.json.
//
//   node scripts/build-product-kinds.mjs                 download the pinned release
//   KINDS_SOURCE=dir node scripts/build-product-kinds.mjs   read categories.en.json(.gz) from a folder instead
//
// The file is committed, so builds and tests never reach the network. Run it again only to move to a newer release
// (change VERSION, run, check the diff: an id that disappears needs its products moved to the new id).
//
// Step 3 (3 December 2026) adds public/product-kinds/google.json from the release's integrations.all_mappings.en.json (Shopify's map to
// Google's product categories): { version, google, map: { kind id: Google category id } }.
//
// Step 2 (3 December 2026) adds public/product-kinds/details/<top kind>.en.json: { version, kinds: { id: [detail
// handles] } (only where a kind differs from its parent), details: { handle: [name, [[value, name], ...]] } }.
//
// Shape: { version, kinds: [[id, name], ...] } in the release's order. A kind's parent is its id without the last
// "-part" ("aa-1-13" is the parent of "aa-1-13-8"), so the file needs no parent column and full names are rebuilt
// from the chain (productKinds.ts `kindPath`).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const VERSION = "2026-11";
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "public", "product-kinds", "kinds.en.json");

async function source(name) {
  const dir = process.env.KINDS_SOURCE;
  if (dir) {
    const plain = join(dir, name);
    if (existsSync(plain)) return readFileSync(plain, "utf8");
    return gunzipSync(readFileSync(`${plain}.gz`)).toString("utf8");
  }
  const url = `https://github.com/Shopify/product-taxonomy/releases/download/v${VERSION}/${name}.gz`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url}: ${res.status}`);
  return gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8");
}

/** The compact list from a release's categories file. Exported for the test. */
export function compactKinds(release) {
  const kinds = [];
  for (const vertical of release.verticals || []) {
    for (const c of vertical.categories || []) {
      const id = String(c.id).split("/").pop();
      const parent = c.parent_id ? String(c.parent_id).split("/").pop() : null;
      const expected = id.includes("-") ? id.slice(0, id.lastIndexOf("-")) : null;
      if (parent !== expected) throw new Error(`Kind ${id} has parent ${parent}, expected ${expected}`);
      kinds.push([id, c.name]);
    }
  }
  return { version: release.version, kinds };
}

/** Shopify's own map to Google's product categories, as { kind id: Google category id }, written only where a kind's
 *  Google category differs from its parent's (the feed walks up). Exported for the test. */
export function compactGoogle(mappings, version) {
  const rule = (mappings.mappings || []).find((m) => m.input_taxonomy === `shopify/${version}` && String(m.output_taxonomy).startsWith("google/"));
  if (!rule) throw new Error(`No Google mapping for shopify/${version}`);
  const full = {};
  for (const r of rule.rules || []) {
    const id = String(r.input?.category?.id || "").split("/").pop();
    const out = r.output?.category?.[0]?.id;
    if (id && out) full[id] = String(out);
  }
  const map = {};
  for (const id of Object.keys(full).sort()) {
    let parent = id.includes("-") ? id.slice(0, id.lastIndexOf("-")) : null;
    while (parent && !full[parent]) parent = parent.includes("-") ? parent.slice(0, parent.lastIndexOf("-")) : null;
    if (!parent || full[parent] !== full[id]) map[id] = full[id];
  }
  return { version, google: rule.output_taxonomy, map };
}

/** One details file per top kind: the details its kinds can have, and which ones each kind has. Exported for the test. */
export function compactDetails(release, attributes) {
  const byHandle = new Map(attributes.attributes.map((a) => [a.handle, a]));
  const files = {};
  for (const vertical of release.verticals || []) {
    const used = new Map();
    const kinds = {};
    const listOf = {};
    for (const c of vertical.categories || []) {
      const id = String(c.id).split("/").pop();
      const handles = (c.attributes || []).map((a) => a.handle).filter((h) => byHandle.has(h));
      listOf[id] = handles;
      const parent = id.includes("-") ? id.slice(0, id.lastIndexOf("-")) : null;
      // A kind with the same details as its parent isn't written: the reader walks up.
      if (!parent || JSON.stringify(listOf[parent]) !== JSON.stringify(handles)) kinds[id] = handles;
      for (const h of handles) used.set(h, byHandle.get(h));
    }
    const details = {};
    for (const [h, a] of [...used].sort(([x], [y]) => x.localeCompare(y))) {
      details[h] = [a.name, (a.values || []).map((v) => [String(v.handle).split("__").pop(), v.name])];
    }
    files[vertical.prefix] = { version: release.version, details, kinds };
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const release = JSON.parse(await source("categories.en.json"));
  if (release.version !== VERSION) throw new Error(`Expected release ${VERSION}, got ${release.version}`);
  const data = compactKinds(release);
  mkdirSync(dirname(out), { recursive: true });
  // One kind per line keeps a move to a newer release a readable diff.
  writeFileSync(out, `{"version":${JSON.stringify(data.version)},"kinds":[\n${data.kinds.map((k) => JSON.stringify(k)).join(",\n")}\n]}\n`);
  console.log(`${data.kinds.length} kinds written to ${out}`);
  // Step 2: the details (Shopify calls them attributes) for each kind, one file per top kind so the editor loads only
  // the part of the list a product is in (Apparel is about 120 KB once compressed).
  const attributes = JSON.parse(await source("attributes.en.json"));
  const files = compactDetails(release, attributes);
  const dir = join(dirname(out), "details");
  mkdirSync(dir, { recursive: true });
  for (const [prefix, file] of Object.entries(files)) {
    const kinds = Object.entries(file.kinds).map(([id, list]) => `${JSON.stringify(id)}:${JSON.stringify(list)}`).join(",\n");
    const details = Object.entries(file.details).map(([h, d]) => `${JSON.stringify(h)}:${JSON.stringify(d)}`).join(",\n");
    writeFileSync(join(dir, `${prefix}.en.json`), `{"version":${JSON.stringify(file.version)},"kinds":{\n${kinds}\n},"details":{\n${details}\n}}\n`);
  }
  console.log(`Details for ${Object.keys(files).length} top kinds written to ${dir}`);
  // Step 3: Google's category for each kind, for the shop's Google feed (scripts/generate-sitemap.mjs).
  const google = compactGoogle(JSON.parse(await source("integrations.all_mappings.en.json")), VERSION);
  writeFileSync(join(dirname(out), "google.json"), `${JSON.stringify(google)}\n`);
  console.log(`${Object.keys(google.map).length} Google categories written`);
}
