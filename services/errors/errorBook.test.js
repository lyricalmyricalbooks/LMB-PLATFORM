import test from "node:test";
import assert from "node:assert/strict";
import { fakeErrorStore } from "../../control-room/fakes.js";
import { SAVES_PER_MINUTE, createErrorBook, framesOf, routeWords, scrub, shopOfRequest, signatureOf } from "./errorBook.js";

const NOW = new Date("2026-12-28T15:00:00Z");
const book = (store = fakeErrorStore(), now = () => NOW) => ({ store, ...createErrorBook({ store, now }) });
const broke = (words, stack = "at cancel (/app/services/billing/billing.js:210:9)") => Object.assign(new Error(words), { stack: `Error: ${words}\n    ${stack}` });

test("nothing personal and no key is ever kept", () => {
  for (const [given, hidden] of [
    ["No account for kit.kestrel@example.com", "kit.kestrel"], ["Bearer abc.def-123 refused", "abc.def"], [`key ${"sk_"}live_51Habcdefghijklmnop failed`, "51Habc"],
    ["pass eyJhbGciOi.eyJzdWIiOiIx.abc", "eyJhb"], ["call +1 416 555 0199 back", "555"], ["GET /x?token=secret&email=a@b.co", "secret"], ["order 100000482913", "482913"],
    ["AIzaSyD-1234567890abcdefg", "SyD-"],
    ["databases/(default)/documents/memberships/kestrel_kit.kestrel%40example.com answered 502", "kit.kestrel"], ["kit@example.com: not found", "kit@"], ["zoé@éxemple.ca refusé", "zoé"], ["mailto kit@example.com/x", "kit@"],
    ["Request cannot be constructed from https://user:pass123@host.example/x", "pass123"], ["password=hunter22 is wrong", "hunter22"], ['{"client_secret":"abcdefg"}', "abcdefg"], ["GOCSPX-abcDEFghiJKLmno", "abcDEF"], ["1//0gabcdefghijk", "0gabc"],
    ['"Kit Kestrel, 12" is not valid JSON', "Kestrel"], ["Unexpected token K, \"Kit Kestrel\"... is not valid JSON", "Kestrel"], ["No such customer: cus_Q1w2e3r4t5", "Q1w2"], ["8c1f0a52-1d3e-4b6f-9a7c-0123456789ab missing", "1d3e"], ["ship to 123 Spruce Street", "Spruce"], ["M5V 2T6 has no rate", "2T6"], ["abcdEFGHijklMNOPqrstUVWXyzab is wrong", "EFGH"], ["doc 8fK2mQ9xZ1pL4vN7tR3wY6bC", "8fK2"],
  ]) assert.ok(!scrub(given).includes(hidden), `${given} -> ${scrub(given)}`);
  assert.equal(scrub("The bill list didn't answer in time"), "The bill list didn't answer in time");
  assert.equal(scrub("fn@https://shop.example/assets/x.js:1:2"), "fn@https://shop.example/assets/x.js:1:2");
});

test("a code finds its error, and the same thing again is one record that counts", async () => {
  const { record, store } = book();
  const one = await record({ method: "POST", path: "/api/billing/cancel", error: broke("Bill 12 of Kit didn't answer"), code: "0a1b2c3d", shopId: "kestrel" });
  const two = await record({ method: "POST", path: "/api/billing/cancel", error: broke("Bill 99 of Kit didn't answer", "at cancel (/app/services/billing/billing.js:214:9)"), code: "0a1b2c3e", shopId: "moth-press" });
  assert.equal(one, two, "a number or a moved line doesn't make it a new error");
  const row = await store.get(one);
  assert.deepEqual([row.count, row.days, row.shops, row.codes.map((c) => c.code), row.state], [2, { "2026-12-28": 2 }, ["moth-press", "kestrel"], ["0a1b2c3e", "0a1b2c3d"], "open"]);
  assert.deepEqual(row.where, ["services/billing/billing.js:214 (cancel)"]);
  assert.equal((await store.code("0a1b2c3d")).id, one);
  assert.notEqual(await record({ method: "POST", path: "/api/billing/keep", error: broke("Bill 12 of Kit didn't answer") }), one);
});

test("one marked fixed opens again when it comes back", async () => {
  const { record, store } = book();
  const id = await record({ error: broke("x") });
  await store.update(id, (was) => ({ ...was, state: "fixed", fixedAt: "2026-12-20T00:00:00Z", fixedBy: "a@example.com" }));
  await record({ error: broke("x") });
  const row = await store.get(id);
  assert.deepEqual([row.state, row.cameBackAt, row.fixedAt, row.count], ["open", NOW.toISOString(), undefined, 2]);
});

test("a flood is counted, not saved one by one, and a store that hangs or breaks never holds up the answer", async () => {
  let clock = NOW;
  const { record, store } = book(fakeErrorStore(), () => clock);
  for (let i = 0; i < SAVES_PER_MINUTE + 20; i += 1) await record({ error: broke("again") });
  const [row] = [...store.rows.values()];
  assert.equal(row.count, SAVES_PER_MINUTE);
  clock = new Date(NOW.getTime() + 60_000);
  await record({ error: broke("again") });
  assert.equal(store.rows.get(row.id).count, SAVES_PER_MINUTE + 21, "the ones left out are in the next count");
  const hangs = createErrorBook({ store: { update: () => new Promise(() => {}), saveCode: async () => {} }, now: () => NOW, waitMs: 10 });
  assert.equal(await hangs.record({ error: broke("x") }), null);
  const breaks = createErrorBook({ store: { update: async () => { throw new Error("down"); } }, now: () => NOW });
  assert.equal(await breaks.record({ error: broke("x") }), null);
  assert.equal(await breaks.record({ error: null }), null);
});

test("what was being read tells two errors in one place apart, and a very long text is no trouble", async () => {
  const { record } = book();
  const at = "at /app/server/http.js:10:1";
  assert.notEqual(await record({ error: broke("Cannot read properties of undefined (reading 'status')", at) }), await record({ error: broke("Cannot read properties of undefined (reading 'email')", at) }));
  const before = Date.now();
  await record({ path: `/${"a.".repeat(200_000)}`, error: broke("b@".repeat(200_000)) });
  assert.ok(Date.now() - before < 300);
});

test("a save that failed is in the next one's count", async () => {
  const store = fakeErrorStore();
  const real = store.update;
  let down = true;
  store.update = async (...a) => { if (down) throw new Error("down"); return real(...a); };
  const { record } = createErrorBook({ store, now: () => NOW });
  await record({ error: broke("x") });
  down = false;
  assert.equal((await store.get(await record({ error: broke("x") }))).count, 2);
});

test("addresses and lines of code are kept short and general", () => {
  assert.equal(routeWords("GET", "/api/control/shop?shopId=kestrel&email=a@b.co"), "GET /api/control/shop");
  assert.equal(routeWords("GET", "/api/join/8fK2mQ9xZ1pL4vN7tR3wY6bC/"), "GET /api/join/[id]");
  assert.deepEqual(framesOf("Error: x\n    at async Object.run (file:///app/signup/api.js:158:22)\n    at node:internal/process:1:1\n    at /app/node_modules/x/y.js:1:1\n    at /app/server/http.js:9:1"), ["signup/api.js:158 (run)", "server/http.js:9"]);
  assert.deepEqual([shopOfRequest({ body: { shopId: "kestrel" } }), shopOfRequest({ body: { shopId: "a@b.co" } }), shopOfRequest(null)], ["kestrel", null, null]);
  assert.match(signatureOf({ source: "s", route: "r", message: "m", where: [] }), /^[0-9a-f]{24}$/);
});
