import { test } from "node:test";
import assert from "node:assert/strict";
import { createGcsExportStorage } from "./gcsExport.js";

test("createGcsExportStorage uploads objects and generates V4 signed URLs via IAM signBlob", async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers });
    if (url.includes(":signBlob")) {
      return { ok: true, status: 200, json: async () => ({ signedBlob: Buffer.from("sigbytes").toString("base64") }) };
    }
    return { ok: true, status: 200, json: async () => ({ name: "exports/moth-press/out.zip" }) };
  };
  const storage = createGcsExportStorage({
    bucket: "lmb-exports-test",
    serviceAccount: "platform-api@demo-lmb-platform.iam.gserviceaccount.com",
    fetch,
    token: async () => "tok",
    now: () => new Date("2026-12-06T12:00:00Z"),
  });

  await storage.write("exports/moth-press/out.zip", Buffer.from("zip"), { contentType: "application/zip" });
  const url = await storage.signedUrl("exports/moth-press/out.zip", { expiresAt: "2026-12-13T12:00:00Z" });
  assert.match(calls[0].url, /b\/lmb-exports-test\/o\?uploadType=media/);
  assert.match(url, /^https:\/\/storage\.googleapis\.com\/lmb-exports-test\/exports\/moth-press\/out\.zip\?.*X-Goog-Signature=/);
});
