import { test } from "node:test";
import assert from "node:assert/strict";
import { closedShopsRoutes, createClosedShops } from "./closedShops.js";
import { holdsList, deleteQuestion } from "./ui/closedShopsUi.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeRegistry } from "../setup/fakes.js";

const NOW = new Date("2026-12-22T12:00:00Z");
const ago = (days) => new Date(NOW.getTime() - days * 86400_000).toISOString();
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: NOW.getTime() / 1000 };
const closing = { stage: "closed", closedAt: ago(100), deleteAfter: ago(10), warned30At: ago(40), warned7At: ago(17) };

async function make() {
  const registry = fakeRegistry();
  const row = { shared: true, pressName: "Moth Press", billing: { access: "closed" }, closing };
  await registry.createShop("moth-press", { shopId: "moth-press", ...row });
  await registry.createShop("not-yet", { shopId: "not-yet", ...row, closing: { ...closing, deleteAfter: ago(-5) } });
  await registry.createShop("test-goods", { shopId: "test-goods", ...row, testShop: true });
  await registry.createShop("back-again", { shopId: "back-again", ...row, billing: { access: "open" } });
  const deleted = [];
  const routes = closedShopsRoutes(createClosedShops({
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN.email }), registry, now: () => NOW,
    closing: { deleteNow: async (id) => deleted.push(id) },
    eraser: { holds: async () => ({ records: 2, files: 0, bytes: 0, backups: 0, addresses: [] }) },
  }));
  const ask = (path, shopId, claims = ADMIN) => routes[path](claims, { body: { shopId } });
  return { ask, deleted };
}

test("only shops past their date are listed and deleted, and only for the platform's owner", async () => {
  const t = await make();
  assert.deepEqual((await t.ask("GET /api/control/closed-shops")).shops.map((s) => s.shopId), ["moth-press"]);
  for (const id of ["not-yet", "test-goods", "back-again"]) {
    await assert.rejects(t.ask("POST /api/control/closed-shops/delete", id), /isn't due/);
  }
  await assert.rejects(t.ask("POST /api/control/closed-shops/delete", "moth-press", { ...ADMIN, email: "owner@example.com" }));
  assert.deepEqual(t.deleted, []);
  await t.ask("POST /api/control/closed-shops/delete", "moth-press");
  assert.deepEqual(t.deleted, ["moth-press"]);
});

test("what a shop holds is said in plain words, and the question says it can't be undone", () => {
  assert.deepEqual(holdsList({ records: 1284, files: 212, bytes: 340_500_000, backups: 8, addresses: ["a.shops.example"] }), ["1,284 records", "212 files (340.5 MB)", "8 backup files, kept 30 more days", "a.shops.example"]);
  assert.match(deleteQuestion("Moth Press"), /can't be brought back/);
});
