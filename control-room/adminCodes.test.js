// The authenticator code comes off the control room's own people, and nobody else (adminCodes.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { takeOffAdminCodes } from "./adminCodes.js";
import { onStart } from "../server/main.js";

const ENV = { PLATFORM_ADMIN_EMAILS: "Admin@example.com, second@example.com", PLATFORM_BACKUP_PERSON: "backup@example.com" };

test("every listed person is done once, on the platform's own list, and one failure doesn't stop the rest", async () => {
  const asked = [], logged = [];
  const identity = { removeSecondSteps: async (...args) => {
    asked.push(args);
    if (args[1] === "second@example.com") throw new Error("busy");
    return { found: true, removed: 1 };
  } };
  assert.equal(await takeOffAdminCodes({ env: ENV, identity, projectId: "lmb-test-shop", log: (line) => logged.push(line) }), 2);
  assert.deepEqual(asked, [["lmb-test-shop", "admin@example.com"], ["lmb-test-shop", "second@example.com"], ["lmb-test-shop", "backup@example.com"]]);
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged[0], /@/, "no address in the log");
});

test("the web door does it at its start, the jobs server doesn't, and Google being down stops neither", async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push([String(url), JSON.parse(init.body)]);
    const body = String(url).endsWith(":lookup") ? { users: [{ localId: "u1", email: "admin@example.com", mfaInfo: [{ mfaEnrollmentId: "a" }] }] } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  const start = { env: { PLATFORM_ADMIN_EMAILS: "admin@example.com" }, projectId: "lmb-test-shop", token: async () => "t", log: () => {} };
  assert.equal(await onStart({ ...start, role: "api", fetch }), 1);
  assert.match(calls[1][0], /lmb-test-shop\/accounts:update$/);
  assert.deepEqual(calls[1][1], { localId: "u1", mfa: {} });
  assert.equal(await onStart({ ...start, role: "jobs", fetch }), 0);
  assert.equal(calls.length, 2);
  assert.equal(await onStart({ ...start, role: "api", fetch: async () => { throw new Error("down"); } }), 0);
});
