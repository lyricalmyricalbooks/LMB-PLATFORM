import { test } from "node:test";
import assert from "node:assert/strict";
import { withAlertFallback } from "./alertSink.js";

test("withAlertFallback forwards to webhook when email fails or daily cap is near", async () => {
  const posted = [];
  const fakeFetch = async (url, init) => {
    posted.push({ url, body: JSON.parse(init.body) });
    return { ok: true, status: 200 };
  };

  const failingNotify = { sendPlatform: async () => { throw new Error("Gmail 429"); } };
  const wrapped1 = withAlertFallback(failingNotify, { webhookUrl: "https://hooks.example/alert", fetch: fakeFetch });
  const r1 = await wrapped1.sendPlatform({ kind: "health-alert", shopId: "moth-press", data: { pressName: "Moth Press", check: "checkout", state: "failing", detail: "500" } });
  assert.equal(r1.via, "webhook");
  assert.equal(posted.length, 1);
  assert.match(posted[0].body.reason, /email_failed: Gmail 429/);

  let emailCalled = false;
  const okNotify = { sendPlatform: async () => { emailCalled = true; return { id: "m1" }; } };
  const wrapped2 = withAlertFallback(okNotify, { webhookUrl: "https://hooks.example/alert", fetch: fakeFetch, sentCountToday: async () => 1850 });
  const r2 = await wrapped2.sendPlatform({ kind: "health-alert", shopId: "moth-press", data: { pressName: "Moth Press", check: "pages", state: "failing" } });
  assert.equal(emailCalled, false);
  assert.equal(r2.via, "webhook");
  assert.equal(posted[1].body.reason, "daily_email_cap_near");
});
