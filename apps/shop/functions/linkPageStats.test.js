// The link page's counts (linkPageStats.js): what is counted, what is refused, and what the owner's page is told.
import { describe, expect, test, vi } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { linkPageStats, linkSales } = require("./linkPageStats");

const NOW = Date.parse("2026-12-25T18:00:00Z");
function desk({ saved, data = {}, allowed = true, admin = true } = {}) {
  const writes = [];
  const db = { collection: (name) => ({
    doc: (id) => ({ get: async () => ({ data: () => (name === "settings" ? (saved ? { linkPage: saved } : {}) : undefined) }), set: async (value) => { writes.push([`${name}/${id}`, value]); } }),
    where: (field, op, from) => ({ limit: () => ({ get: async () => ({ docs: (data[name] || []).filter((d) => d[field] >= from).map((d) => ({ data: () => d })) }) }) }),
  }) };
  const it = linkPageStats({ db, requireAdmin: async () => admin, hitLimit: async () => allowed, LIMITS: {}, zone: () => "America/Los_Angeles", increment: (n) => `+${n}`, now: () => NOW, log: { error: vi.fn() } });
  const ask = async (how, body, agent = "Mozilla/5.0 (iPhone) Instagram 300") => {
    let out; const res = { set() {}, status: () => ({ json: (v) => { out = v; } }) };
    await it[how]({ body, headers: { "user-agent": agent } }, res);
    return out;
  };
  return { writes, ask };
}
const page = { on: true, cards: [{ id: "services-1", kind: "services" }] };

describe("counting", () => {
  test("a visit, by where it came from", async () => {
    const d = desk({ saved: page });
    expect(await d.ask("handlePublic", { action: "linkPageHit", kind: "visit", place: "l.instagram.com" })).toEqual({ ok: true, counted: true });
    expect(d.writes).toEqual([["linkPageStats/2026-12-25", { day: "2026-12-25", visits: "+1", places: { instagram: "+1" } }]]);
  });
  test("a tap only on a card that is on the page", async () => {
    const d = desk({ saved: page });
    expect((await d.ask("handlePublic", { action: "linkPageHit", kind: "tap", card: "services-1" })).counted).toBe(true);
    expect((await d.ask("handlePublic", { action: "linkPageHit", kind: "tap", card: "made-up" })).counted).toBe(false);
    expect(d.writes).toHaveLength(1);
  });
  test("never a robot, a busy connection or nonsense", async () => {
    const d = desk({ saved: page });
    expect((await d.ask("handlePublic", { action: "linkPageHit", kind: "visit" }, "facebookexternalhit/1.1")).counted).toBe(false);
    expect((await d.ask("handlePublic", { action: "linkPageHit", kind: "sale" })).counted).toBe(false);
    expect((await desk({ allowed: false }).ask("handlePublic", { action: "linkPageHit", kind: "visit" })).counted).toBe(false);
    expect(d.writes).toEqual([]);
  });
});

describe("what it brought", () => {
  const tap = { card: "services-1", place: "instagram" };
  test("real bookings and tickets, by card and place", () => {
    const s = linkSales([
      { status: "confirmed", priceMinor: 6500, linkTap: tap }, { status: "cancelled", priceMinor: 6500, linkTap: tap }, { status: "requested", priceMinor: 6500, linkTap: tap },
      { status: "held", priceMinor: 6500, linkTap: tap }, { status: "confirmed", cardMode: "test", priceMinor: 6500, linkTap: tap }, { status: "confirmed", priceMinor: 6500, linkTap: { card: "<b>" } },
    ], [{ status: "paid", chargedMinor: 4000, refundedMinor: 1000, linkTap: { card: "events-1", place: "tiktok" } }, { status: "paid", mode: "test", chargedMinor: 4000, linkTap: tap }, { status: "refunded", chargedMinor: 4000, linkTap: tap }]);
    expect(s).toEqual({ count: 2, soldMinor: 9500, cards: { "services-1": { count: 1, soldMinor: 6500 }, "events-1": { count: 1, soldMinor: 3000 } }, places: { instagram: { count: 1, soldMinor: 6500 }, tiktok: { count: 1, soldMinor: 3000 } } });
  });
  test("four weeks, by the shop's own day, for the owner only", async () => {
    const data = { linkPageStats: [{ day: "2026-11-27", visits: 5 }, { day: "2026-11-28", visits: 2 }], bookings: [{ status: "confirmed", priceMinor: 100, linkTap: tap, linkAt: "2026-11-28T07:59:00.000Z" }, { status: "confirmed", priceMinor: 700, linkTap: tap, linkAt: "2026-11-28T08:01:00.000Z" }] };
    const got = await desk({ data }).ask("handleAdmin", {});
    expect(got.first).toBe("2026-11-28");
    expect(got.days).toEqual([{ day: "2026-11-28", visits: 2, taps: 0, cards: {}, places: {} }]);
    expect(got.sales.soldMinor).toBe(700);
    expect(await desk({ data, admin: false }).ask("handleAdmin", {})).toBeUndefined();
  });
});
