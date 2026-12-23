import { test } from "node:test";
import assert from "node:assert/strict";
import { chitChatsState, createConnectionStates, mailchimpState } from "./states.js";

test("a shop with nothing connected reads off", async () => {
  const none = { get: async () => null };
  assert.deepEqual(await createConnectionStates({ chitchats: none, mailchimp: none }).statesFor("moth-press"), {
    chitchats: { state: "off", counts: "orders" }, mailchimp: { state: "off", counts: "readers" },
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

test("Mailchimp reads its stage, how many readers went over and where to", () => {
  assert.equal(mailchimpState({ stage: "mailchimp" }).state, "off");
  assert.equal(mailchimpState({ stage: "choose", lists: [] }).state, "choose");
  const row = { stage: "connected", listId: "l1", listName: "Shop readers", added: 214, lastSyncAt: "2026-12-23T01:00:00Z" };
  assert.deepEqual(mailchimpState(row), { state: "working", counts: "readers", count: 214, lastAt: "2026-12-23T01:00:00Z", choice: { id: "l1", name: "Shop readers" } });
  assert.equal(mailchimpState({ ...row, lastProblem: { words: "Mailchimp said no." } }).state, "fix");
});

test("each shop reads only its own row", async () => {
  const asked = [];
  const store = { get: async (id) => { asked.push(id); return null; } };
  await createConnectionStates({ chitchats: store, mailchimp: store }).statesFor("fern-goods");
  assert.deepEqual(asked, ["fern-goods", "fern-goods"]);
});
