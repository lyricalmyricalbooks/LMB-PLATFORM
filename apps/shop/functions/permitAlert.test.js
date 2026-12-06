import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { watchesPermits, newPermitStates, permitSection, permitWatchSince, isWatchDay } = require("./permitAlert");

const NOW = Date.parse("2026-12-07T13:00:00Z"); // a Monday
const sale = (state, subtotal, createdAt = "2026-06-01T12:00:00Z") => ({ paymentStatus: "paid", createdAt, subtotal, discount: 0, customer: { address: { country: "US", state } } });
const website = { taxes: { setup: { country: "US", registered: true, homeState: "TX", permits: [{ code: "TX" }] } } };

describe("the sales tax permit part of the 8am email", () => {
  it("watches American shops only", () => {
    expect(watchesPermits(website, "CA")).toBe(true);
    expect(watchesPermits({}, "US")).toBe(true);
    expect(watchesPermits({}, "CA")).toBe(false);
    expect(watchesPermits({ taxes: { setup: { country: "CA", registered: true } } }, "US")).toBe(false);
  });

  it("tells about a state once a year, by sales or by orders, never a state with a permit or no sales tax", () => {
    const orders = [sale("WA", 120_000), sale("TX", 900_000), sale("OR", 900_000), ...Array.from({ length: 205 }, () => sale("GA", 10)),
      { ...sale("FL", 500_000), isTest: true }, sale("Florida", 50_000, { toDate: () => new Date("2026-03-01T12:00:00Z") })];
    const first = newPermitStates(orders, website, NOW, {});
    expect(first.fresh.map((l) => l.code).sort()).toEqual(["GA", "WA"]);
    expect(first.marks).toEqual({ GA: "2026", WA: "2026" });
    expect(newPermitStates(orders, website, NOW, first.marks)).toEqual({ fresh: [], marks: null });
    expect(newPermitStates(orders, website, NOW, { WA: "2025" }).fresh.map((l) => l.code).sort()).toEqual(["GA", "WA"]);
  });

  it("words each state in the measure that passed", () => {
    const { fresh } = newPermitStates(Array.from({ length: 205 }, () => sale("GA", 10)), website, NOW, {});
    const html = permitSection(fresh, { money: (c) => `$${c / 100}`, link: (p) => `https://shop.example${p}`, escapeHtml: String });
    expect(html).toContain("Georgia: 205 of 200 orders shipped there in a year");
    expect(html).toContain("https://shop.example/admin#settings/taxes");
    expect(permitSection([], { money: String, link: String, escapeHtml: String })).toBe("");
  });

  it("reads from the start of last year, on Mondays in the shop's time zone", () => {
    expect(permitWatchSince(NOW)).toBe("2025-01-01T00:00:00.000Z");
    expect(isWatchDay(NOW, "America/Toronto")).toBe(true);
    expect(isWatchDay(Date.parse("2026-12-07T03:00:00Z"), "America/Toronto")).toBe(false); // still Sunday evening there
  });
});
