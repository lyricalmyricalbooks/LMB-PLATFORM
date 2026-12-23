import { beforeEach, describe, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({ api: { rows: [] as any[], calls: [] as unknown[][], answers: {} as Record<string, any> } }));
vi.mock("../api", () => ({ adminApi: {} }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: {} }));
vi.mock("../messagesApi", () => ({ messagesData: {} }));
vi.mock("../Customers", () => ({ emailHash: async () => "" }));
vi.mock("../bookingsApi", () => ({
  bookingsAdmin: async (op: string, body: unknown = {}) => { api.calls.push([op, body]); return api.answers[op] || {}; },
  readBookingsBetween: async (from: string, to: string) => structuredClone(api.rows.filter((b) => b.start >= from && b.start < to)),
  checkInBooking: async (body: unknown) => { api.calls.push(["checkIn", body]); return { ok: true }; },
}));

import { createRequire } from "node:module";
import { canUndo, FINISHERS } from "./finish";

const START = "2026-12-29T15:00:00.000Z", which = { id: "b", start: START, was: "confirmed" };
const check = async (run: string, args: any): Promise<any> => FINISHERS[run].check(args);
beforeEach(() => {
  api.calls = []; api.answers = {};
  api.rows = [{ id: "b", start: START, status: "confirmed", serviceId: "cut", priceMinor: 6000, minutes: 45, note: "", customer: { name: "Ada", email: "ada@example.com" } }];
});

describe("what a card finishes on the calendar", () => {
  it("has a finisher for every job of bookings and the ways to sell", () => {
    const load = createRequire(import.meta.url), { readFileSync } = load("node:fs");
    for (const file of ["bookingMoves", "events", "rentals", "giving", "memberships"]) {
      const source = readFileSync(load.resolve(`../../../../functions/shopDo/${file}.js`), "utf8"), runs = [...source.matchAll(/(?:finish: \{ run: |= step\()"([a-zA-Z]+)"/g)].map((m: any) => m[1]);
      expect(runs.length, file).toBeGreaterThan(3);
      for (const run of runs) expect(FINISHERS[run], run).toBeTruthy();
    }
  });
  it("says who only in the browser, moves it, and moves it back to the same person", async () => {
    const args = { ...which, to: "2026-12-30T15:00:00.000Z", staffId: "riya", wasStaff: "sam", tell: true };
    expect((await check("moveVisit", args)).rows).toEqual([["Who", "Ada, ada@example.com"], ["They", "Get an email about it"], ["You can", "Undo it"]]);
    await FINISHERS.moveVisit.run(args); await FINISHERS.moveVisit.undo!(args);
    expect(api.calls).toEqual([["move", { id: "b", start: args.to, staffId: "riya", notify: true }], ["move", { id: "b", start: START, staffId: "sam", notify: true }]]);
  });
  it("won't act on a booking that moved, was cancelled, or was paid since", async () => {
    const cancel = { ...which, refundMinor: 0, paidMinor: 0, later: false, tell: false };
    expect((await check("cancelVisit", cancel)).yes).toBe("Cancel it");
    expect((await check("cancelVisit", { ...cancel, paidMinor: 6000 })).stop).toContain("changed");
    api.rows[0].status = "cancelled";
    expect((await check("cancelVisit", cancel)).stop).toContain("changed");
    api.rows = [];
    expect((await check("markVisit", { ...which, as: "paid", on: true })).stop).toContain("changed");
    expect(canUndo({ run: "cancelVisit", args: cancel })).toBe(false);
  });
  it("tells the owner what else a cancel did", async () => {
    api.answers.cancel = { laterCancelled: 3, laterSkipped: 1 };
    const said = await FINISHERS.cancelVisit.run({ ...which, refundMinor: 2000, later: true, tell: true });
    expect(said).toMatch(/20\.00 is on its way back/); expect(said).toContain("3 later visits are cancelled too"); expect(said).toContain("1 later ones were already paid");
  });
  it("changes only what is still as it was shown", async () => {
    const args = { ...which, patch: { priceMinor: 5000 }, before: { priceMinor: 6000 } };
    expect((await check("changeVisit", args)).yes).toBe("Change it");
    api.rows[0].priceMinor = 7000;
    expect((await check("changeVisit", args)).stop).toContain("changed");
  });
  it("texts nobody at night, twice in a row, or when nobody agreed", async () => {
    const args = { group: "all", serviceId: "", text: "10% off" };
    api.answers.promoAudience = { available: true, price: "2 cents", count: 14, open: true, nextAt: null };
    expect((await check("promoText", args)).yes).toBe("Text 14 people");
    for (const [over, words] of [[{ open: false }, "during the day"], [{ count: 0 }, "said yes"], [{ available: false }, "set up"], [{ nextAt: "2999-01-01T00:00:00.000Z" }, "not long ago"]] as const) {
      api.answers.promoAudience = { available: true, price: "", count: 14, open: true, nextAt: null, ...over };
      expect((await check("promoText", args)).stop).toContain(words);
    }
  });
  it("undoes a planned shift by the id it made it with", async () => {
    const shift = { email: "sam@example.org", name: "Sam", staffId: "sam", day: "2026-12-28", start: "09:00", end: "17:00", note: "" };
    await FINISHERS.addShift.run({ shift }); await FINISHERS.addShift.undo!({ shift });
    const [[, saved], [, gone]] = api.calls as any;
    expect(saved.shift.id).toMatch(/^[A-Za-z0-9_-]{1,64}$/); expect(gone).toEqual({ id: saved.shift.id });
  });
});
