import { test } from "node:test";
import assert from "node:assert/strict";
import { chitChatsState, createConnectionStates } from "./states.js";

test("a shop with nothing connected reads off", async () => {
  const none = { get: async () => null };
  assert.deepEqual(await createConnectionStates({ chitchats: none }).statesFor("moth-press"), {
    chitchats: { state: "off", counts: "orders" },
  });
});

test("Chit Chats reads working, or needing the owner once it refused the details, and never shows a key", () => {
  const row = { shopId: "moth-press", clientId: "12345", sealed: "v1.secret", tokenFingerprint: "abc" };
  assert.deepEqual(chitChatsState(row), { state: "working", counts: "orders", account: "Client 12345" });
  const fix = chitChatsState({ ...row, lastProblem: { words: "Chit Chats didn't accept your access token." } });
  assert.equal(fix.state, "fix");
  assert.match(fix.problem, /access token/);
  assert.doesNotMatch(JSON.stringify(fix), /secret|abc/);
});

test("each shop reads only its own row", async () => {
  const asked = [];
  const store = { get: async (id) => { asked.push(id); return null; } };
  await createConnectionStates({ chitchats: store }).statesFor("fern-goods");
  assert.deepEqual(asked, ["fern-goods"]);
});
