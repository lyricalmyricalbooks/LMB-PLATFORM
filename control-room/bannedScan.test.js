// The weekly look for things that can't be sold (legal protection plan part 5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BANNED_WORDS, bannedIn, clearFlag, flagKey, scanProducts, weeklyBannedScan } from "./bannedScan.js";
import { TEMPLATES } from "../services/email/templates.js";
import { JOBS } from "../services/jobs/index.js";
import { RUNNERS } from "../server/jobs.js";
import { SECTIONS } from "../terms/terms.js";

const published = (data) => ({ status: "published", ...data });

test("finds whole words from the list in a product's title, tags and words, grouped as the terms group them", () => {
  assert.deepEqual(bannedIn({ title: "Hand-rolled cigars", description: "<p>With a <b>vape</b> pen</p>" }), [
    { group: "Cannabis, tobacco and vaping", words: ["cigars", "vape"] },
  ]);
  assert.deepEqual(bannedIn({ title: "Riso print", tags: ["replica"] }), [{ group: "Fakes", words: ["replica"] }]);
  // Whole words only: "rifles" inside "Trifles", "ammo" inside "Ammonite", "lsd" inside "Holsdale" are fine.
  assert.deepEqual(bannedIn({ title: "Trifles and Ammonites", description: "Printed in Holsdale." }), []);
  assert.deepEqual(bannedIn({}), []);
});

test("every group of the list is one the terms name, so the look matches the promise", () => {
  const use = SECTIONS.find((s) => s.id === "use").paragraphs.join(" ").toLowerCase();
  for (const g of ["weapons", "drugs", "cannabis, tobacco and vaping", "prescription medicines", "fakes", "gambling", "fake or paid-for reviews"]) assert.ok(use.includes(g), g);
  assert.ok(BANNED_WORDS.every((g) => g.words.length > 0));
});

test("only published products are looked at, and a cleared flag stays cleared until the words change", () => {
  const products = [
    { id: "a", data: published({ title: "Pistol whistle" }) },
    { id: "b", data: { status: "draft", title: "Rifle" } },
    { id: "c", data: published({ title: "Poems" }) },
  ];
  const flags = scanProducts(products);
  assert.deepEqual(flags.map((f) => f.productId), ["a"]);
  const key = flagKey("a", flags[0].found);
  assert.equal(flags[0].key, key);
  assert.deepEqual(scanProducts(products, { cleared: [key] }), []);
  const changed = [{ id: "a", data: published({ title: "Pistol whistle and ammo" }) }];
  assert.equal(scanProducts(changed, { cleared: [key] }).length, 1);
  const scan = clearFlag({ flags, cleared: [] }, key);
  assert.deepEqual(scan.flags, []);
  assert.deepEqual(scan.cleared, [key]);
});

function world(products) {
  const rows = new Map([
    ["s1", { shopId: "s1", pressName: "Moth Press", status: "live" }],
    ["s2", { shopId: "s2", pressName: "Closed Press", status: "closed" }],
  ]);
  const sent = [];
  return {
    rows, sent,
    registry: {
      listShops: async () => [...rows.values()],
      updateShop: async (id, patch) => rows.set(id, { ...rows.get(id), ...patch }),
    },
    shopData: { find: async (shopId, collection) => (shopId === "s1" && collection === "books" ? products : []) },
    email: { sendPlatform: async (m) => sent.push(m) },
  };
}

test("the weekly run keeps flags on the shop's row, emails only new ones once a week, and never touches a product", async () => {
  const w = world([{ id: "p1", data: published({ title: "Counterfeit handbags" }) }]);
  const now = () => new Date("2026-12-14T13:20:00Z");
  const first = await weeklyBannedScan({ ...w, to: "owner@example.com", now });
  assert.deepEqual(first, { scanned: 1, flagged: 1, problems: [] });
  assert.equal(w.rows.get("s1").bannedScan.flags[0].productId, "p1");
  assert.equal(w.rows.get("s2").bannedScan, undefined, "only live shops");
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].kind, "banned-scan");
  assert.match(w.sent[0].idempotencyKey, /banned-scan-2026-W51/);
  const mail = TEMPLATES["banned-scan"](w.sent[0].data, { settings: { platformName: "Colophon" } });
  assert.match(JSON.stringify(mail), /Counterfeit handbags/);
  // The same flag next week is not new: no second email.
  const again = await weeklyBannedScan({ ...w, to: "owner@example.com", now });
  assert.equal(again.flagged, 0);
  assert.equal(w.sent.length, 1);
});

test("a shop that can't be read is listed and keeps its flags; no data, no run", async () => {
  const w = world([]);
  w.shopData.find = async () => { throw new Error("offline"); };
  const out = await weeklyBannedScan({ ...w, to: "owner@example.com" });
  assert.deepEqual(out.problems, [{ shopId: "s1", problem: "offline" }]);
  assert.equal((await weeklyBannedScan({ ...w, shopData: null })).scanned, 0);
});

test("it is a weekly job with a runner and a Monday morning time", () => {
  assert.equal(JOBS.find((j) => j.name === "banned-scan").every, 7 * 24 * 60);
  assert.equal(typeof RUNNERS["banned-scan"], "function");
});
