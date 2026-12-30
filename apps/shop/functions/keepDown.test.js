import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { createKeepDown } = require("./keepDown");
const { goesOnSale, takenDownOf } = require("./shared/takenDown");

const now = () => new Date("2026-12-30T12:00:00Z");
async function saved(db, id) { const ref = db.collection("books").doc(id); const snap = await ref.get(); return { id, ref, data: () => snap.data() }; }

test("a product Colophon took down is archived again when a server path publishes it", async () => {
  const db = makeDb({ "platform/takenDown": { items: { knife: { at: "2026-12-29", why: "No" } } }, "books/knife": { title: "Knife", status: "published" }, "books/mug": { title: "Mug", status: "published" } });
  const keepDown = createKeepDown({ db, now });
  expect(await keepDown({ status: "archived" }, await saved(db, "knife"))).toBe(true);
  expect(db.store.get("books/knife")).toMatchObject({ title: "Knife", status: "archived" });
  expect(await keepDown({ status: "draft" }, await saved(db, "mug"))).toBe(false);
  expect(db.store.get("books/mug").status).toBe("published");
});

test("nothing is read for a save that puts nothing on sale, and a shop with no list is left alone", async () => {
  const db = makeDb({ "books/mug": { title: "Mug", status: "published" } });
  expect(await createKeepDown({ db: { collection: () => { throw new Error("read"); } }, now })({ status: "published" }, await saved(db, "mug"))).toBe(false);
  expect(await createKeepDown({ db, now })(null, await saved(db, "mug"))).toBe(false);
});

test("only a product with its own line on the list counts", () => {
  expect(takenDownOf("a", { items: { a: { at: "2026-12-30", why: "w" } } })).toEqual({ at: "2026-12-30", why: "w" });
  expect(takenDownOf("constructor", { items: {} })).toBe(null);
  expect(takenDownOf(undefined, { items: { a: {} } })).toBe(null);
  // Products saved before statuses existed have none and show as published.
  expect(goesOnSale({ status: "draft" }, {})).toBe(true);
  expect(goesOnSale({}, { status: "published" })).toBe(false);
});
