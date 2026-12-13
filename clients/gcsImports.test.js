import { test } from "node:test";
import assert from "node:assert/strict";
import { createGcsImports } from "./gcsImports.js";
import { MAX_IMPORT_BYTES } from "../signup/pressRecord.js";

const at = Date.parse("2026-12-12T00:00:00Z");
const path = "press-imports/press-1234/0123456789abcdef.csv";
const options = { contentType: "text/csv", size: 8, expiresAt: new Date(at + 900000) };
function storage(fetch) {
  return createGcsImports({ bucket: "private-imports", serviceAccount: "signer@example.org",
    fetch, token: async () => "fake", now: () => new Date(at) });
}

test("a private upload binds its path, length, type and create-only condition for 15 minutes", async () => {
  const payloads = [];
  const client = storage(async (url, init) => {
    assert.match(url, /:signBlob$/);
    payloads.push(JSON.parse(init.body).payload);
    return Response.json({ signedBlob: Buffer.from("signature").toString("base64") });
  });
  const upload = await client.uploadUrl(path, options);
  assert.equal(upload.method, "PUT");
  assert.deepEqual(upload.headers, { "content-type": "text/csv", "x-goog-if-generation-match": "0" });
  const url = new URL(upload.url);
  assert.equal(url.pathname, "/private-imports/" + path);
  assert.equal(url.searchParams.get("X-Goog-Expires"), "900");
  assert.equal(url.searchParams.get("X-Goog-SignedHeaders"), "content-length;content-type;host;x-goog-if-generation-match");
  await client.uploadUrl(path, { ...options, size: 9 });
  assert.notEqual(payloads[0], payloads[1]);
  await assert.rejects(client.uploadUrl("../bad", options), /path/);
  await assert.rejects(client.uploadUrl(path, { ...options, size: MAX_IMPORT_BYTES + 1 }), /size/);
  await assert.rejects(client.uploadUrl(path, { ...options, expiresAt: new Date(at - 1) }), /expiry/);
  assert.equal(payloads.length, 2);
});

test("metadata, reading and removal stay in private storage and enforce the file limit", async () => {
  const csv = Buffer.from("Été,7\n");
  const client = storage(async (url, init) => {
    assert.equal(init.headers.Authorization, "Bearer fake");
    assert.ok(url.includes(encodeURIComponent(path)));
    if (init.method === "DELETE") return new Response(null, { status: 404 });
    return url.endsWith("alt=media") ? new Response(csv) : Response.json({ size: String(csv.length) });
  });
  assert.deepEqual(await client.stat(path), { size: csv.length });
  assert.deepEqual(await client.read(path), csv);
  await client.remove(path);
  await assert.rejects(client.read("exports/owner.zip"), /path/);
  await assert.rejects(storage(async () => new Response(new Uint8Array(MAX_IMPORT_BYTES + 1))).read(path), /too large/);
  assert.equal(await storage(async () => new Response(null, { status: 404 })).stat(path), null);
  await assert.rejects(storage(async () => new Response(null, { status: 503 })).read(path), /503/);
});
