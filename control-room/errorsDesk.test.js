import test from "node:test";
import assert from "node:assert/strict";
import { createErrorBook } from "../services/errors/errorBook.js";
import { AREAS, areaOf, forClaude, whoWords } from "./ui/errorsPage.js";
import { createErrorsDesk, errorsRoutes, shopErrorsReader } from "./errorsDesk.js";
import { fakeActivity, fakeErrorStore } from "./fakes.js";
import { findResults } from "./palette.js";

const NOW = new Date("2026-12-28T15:00:00Z");
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: NOW.getTime() / 1000 - 60 };
const ROWS = [{ shopId: "kestrel", pressName: "Kestrel Books", status: "live" }, { shopId: "moth-press", pressName: "Moth Press", status: "live" }, { shopId: "gone", pressName: "Gone", status: "live", closure: {} }];
const broke = (words) => Object.assign(new Error(words), { stack: `Error: ${words}\n    at cancel (/app/services/billing/billing.js:210:9)` });

function desk({ readShop = async () => [], now = () => NOW } = {}) {
  const store = fakeErrorStore();
  const activity = fakeActivity();
  return { store, activity, book: createErrorBook({ store, now }), made: createErrorsDesk({ admins: ["admin@example.com"], store, registry: { listShops: async () => ROWS }, readShop, activity, now }) };
}

test("only an owner sees errors, looks up a code or marks one fixed", async () => {
  const { made } = desk();
  for (const call of Object.values(errorsRoutes(made))) await assert.rejects(async () => call({ ...ADMIN, email: "someone@example.com" }, { body: { code: "0a1b2c3d" } }), { status: 403 });
});

test("a code someone was shown says what happened, when and to which shop; a wrong one says so", async () => {
  const { made, book } = desk();
  await book.record({ method: "POST", path: "/api/shop-billing/keep", error: broke("No answer"), code: "0a1b2c3d", shopId: "kestrel" });
  const hit = await made.find(ADMIN, { code: " 0A1B2C3D " });
  assert.deepEqual([hit.item.message, hit.shop.name, hit.at], ["No answer", "Kestrel Books", NOW.toISOString()]);
  await assert.rejects(made.find(ADMIN, { code: "ffffffff" }), { status: 404 });
  for (const code of ["x", "../../a", null]) await assert.rejects(made.find(ADMIN, { code }), { status: 400 });
});

test("marking one fixed is written down once, and it opens again by itself", async () => {
  const { made, book, activity } = desk();
  const id = await book.record({ error: broke("No answer") });
  assert.equal((await made.setState(ADMIN, { id, fixed: true })).item.fixed, true);
  await made.setState(ADMIN, { id, fixed: true });
  assert.deepEqual([...activity.rows.values()].map((e) => [e.by, e.what]), [["admin@example.com", "error-fixed"]]);
  assert.deepEqual(await made.needs(), []);
  await book.record({ error: broke("No answer") });
  const [item] = (await made.view(ADMIN)).items;
  assert.deepEqual([item.fixed, Boolean(item.cameBackAt), item.today], [false, true, 2]);
  assert.deepEqual((await made.needs()).map((n) => [n.count, n.back]), [[1, 1]], "one that came back is on Today at once");
  await assert.rejects(made.setState(ADMIN, { id: "platformErrors/x", fixed: true }), { status: 400 });
  await assert.rejects(made.setState(ADMIN, { id: "a".repeat(24), fixed: true }), { status: 404 });
});

test("Today hears only of what several people met today, and never breaks", async () => {
  const { made, book } = desk();
  await book.record({ error: broke("once") });
  assert.deepEqual(await made.needs(), []);
  for (let i = 0; i < 3; i += 1) await book.record({ error: broke("often") });
  assert.deepEqual((await made.needs()).map((n) => [n.count, n.hits]), [[1, 3]]);
  assert.deepEqual(await createErrorsDesk({ admins: [], store: { list: async () => { throw new Error("down"); } }, registry: {} }).needs(), []);
});

test("the same thing in two shops is one line; a shop that can't be read is named; closed shops aren't read", async () => {
  const asked = [];
  const { made } = desk({ readShop: async (shopId) => {
    asked.push(shopId);
    if (shopId === "moth-press") throw new Error("no");
    return [{ app: "website", rows: [{ message: "No picture 12 for kit@example.com", lastPath: "/", count: 3, lastSeenAt: "2026-12-28T10:00:00Z" }, { message: "No picture 14 for kit@example.com", lastPath: "/about", lastSeenAt: "2026-12-28T11:00:00Z" }, { message: "" }] }, { app: "stockroom", rows: [{ message: "Printer", ts: NOW.getTime(), tab: "Orders" }] }];
  } });
  const found = await made.inShops(ADMIN);
  assert.deepEqual(asked.sort(), ["kestrel", "moth-press"]);
  assert.deepEqual([found.unread, found.looked, found.items.length], [["Moth Press"], 1, 2]);
  assert.deepEqual([found.items[0].count, found.items[0].places, found.items[0].lastAt], [4, ["/", "/about"], "2026-12-28T11:00:00.000Z"]);
  assert.doesNotMatch(JSON.stringify(found), /kit@/);
});

test("a shop with no stockroom is still read, and one with neither is said", async () => {
  const db = (rows) => () => ({ query: async () => { if (!rows) throw new Error("none"); return rows.map((data) => ({ data })); } });
  assert.deepEqual(await shopErrorsReader({ shopDb: db([{ message: "x" }]), stockroomDb: db(null) })("kestrel", NOW), [{ app: "website", rows: [{ message: "x" }] }]);
  await assert.rejects(shopErrorsReader({ shopDb: db(null), stockroomDb: db(null) })("kestrel", NOW));
});

test("the words: where it broke, who met it, what to paste, and the find bar", () => {
  assert.equal(areaOf("POST /api/shop-billing/keep"), "A shop’s plan and bills");
  assert.equal(areaOf("GET /anything"), "Colophon’s website");
  for (const [, words] of AREAS) assert.doesNotMatch(words, /\b(API|server|route|endpoint)\b/i);
  assert.equal(whoWords({ shops: [{ name: "A" }, { name: "B" }, { name: "C" }] }), "A and 2 more shops");
  const text = forClaude({ message: "No answer", route: "POST /api/x", count: 2, lastAt: "2026-12-28", where: ["signup/api.js:1"], codes: [{ code: "0a1b2c3d" }], cameBackAt: "x" });
  for (const part of ["No answer", "POST /api/x", "signup/api.js:1", "0a1b2c3d", "came back"]) assert.ok(text.includes(part), part);
  assert.equal(findResults("0A1B2C3D")[0].go, "errors/code-0a1b2c3d");
  assert.notEqual(findResults("kestrel")[0]?.go, "errors/code-kestrel");
});
