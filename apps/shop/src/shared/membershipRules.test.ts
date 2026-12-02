// Memberships (M1): the plan rules and a member's state, on the shop's copy and the server's.
import { describe, expect, test } from "vitest";
import { createRequire } from "module";
import * as shop from "./membershipRules";

const server = createRequire(import.meta.url)("../../functions/shared/membershipRules.js") as typeof shop;
const { cleanPlan, giftPriceMinor, GIFT_MONTHS, cleanGift, GIFT_MESSAGES, giftEnd } = shop;

describe.each([["shop", shop], ["server", server]])("memberships rules (%s copy)", (_name, m) => {
  test("a plan needs a name, monthly or yearly, a price in range and a trial up to 60 days", () => {
    expect(m.cleanPlan({ name: "  Friends  of the press ", interval: "month", priceMinor: 1500, perks: ["10% off", " ", "Early tickets"], trialDays: "" })).toEqual({
      plan: { name: "Friends of the press", description: "", perks: ["10% off", "Early tickets"], interval: "month", priceMinor: 1500, trialDays: 0, hidden: false, memberPercent: 0 },
    });
    expect(m.cleanPlan({ interval: "month", priceMinor: 1500 })).toMatchObject({ field: "name" });
    expect(m.cleanPlan({ name: "A", interval: "week", priceMinor: 1500 })).toMatchObject({ field: "interval" });
    expect(m.cleanPlan({ name: "A", interval: "year", priceMinor: 199 })).toMatchObject({ field: "price" });
    expect(m.cleanPlan({ name: "A", interval: "year", priceMinor: 15.5 })).toMatchObject({ field: "price" });
    expect(m.cleanPlan({ name: "A", interval: "year", priceMinor: 500001 })).toMatchObject({ field: "price" });
    expect(m.cleanPlan({ name: "A", interval: "year", priceMinor: 5000, trialDays: 61 })).toMatchObject({ field: "trial" });
    expect(m.cleanPlan({ name: "A", interval: "year", priceMinor: 5000, trialDays: 14, hidden: true })).toMatchObject({ plan: { trialDays: 14, hidden: true } });
  });

  test("a member price takes a whole percent from 0 to 50 off, to the cent", () => {
    expect(m.cleanPlan({ name: "A", interval: "month", priceMinor: 1500, memberPercent: 10 })).toMatchObject({ plan: { memberPercent: 10 } });
    expect(m.cleanPlan({ name: "A", interval: "month", priceMinor: 1500, memberPercent: "" })).toMatchObject({ plan: { memberPercent: 0 } });
    for (const bad of [51, -1, 12.5, "lots"]) expect(m.cleanPlan({ name: "A", interval: "month", priceMinor: 1500, memberPercent: bad })).toMatchObject({ field: "percent" });
    expect(m.memberUnitPrice(25, 10)).toBe(22.5);
    expect(m.memberUnitPrice(19.99, 15)).toBe(16.99);
    expect(m.memberUnitPrice(0.05, 50)).toBe(0.03);
    expect(m.memberUnitPrice(25, 0)).toBe(25);
    expect(m.memberUnitPrice(25, 80)).toBe(12.5);
  });

  test("a plan can ship a box: up to ten products and a cut-off day (M3)", () => {
    const base = { name: "Book club", interval: "month", priceMinor: 2500 };
    expect(m.cleanPlan(base)).not.toHaveProperty("plan.box");
    const ok = m.cleanPlan({ ...base, box: { items: [{ bookId: "b1" }, { bookId: "b2", variantId: "pb", quantity: 2 }, { bookId: "b1", quantity: 1 }, { bookId: "../x" }], cutoffDay: 15 } });
    expect(ok).toMatchObject({ plan: { box: { items: [{ bookId: "b1", quantity: 2 }, { bookId: "b2", variantId: "pb", quantity: 2 }], cutoffDay: 15 } } });
    expect(m.cleanPlan({ ...base, box: { items: [], cutoffDay: 15 } })).toMatchObject({ field: "box", problem: m.PLAN_MESSAGES.boxItems });
    expect(m.cleanPlan({ ...base, box: { items: [{ bookId: "b1" }], cutoffDay: 29 } })).toMatchObject({ field: "box", problem: m.PLAN_MESSAGES.cutoff });
    expect(m.cleanPlan({ ...base, box: { items: [{ bookId: "b1", quantity: 11 }], cutoffDay: 1 } })).toMatchObject({ field: "box" });
  });

  test("a box goes to a full Canadian or US address, in its month on the shop's clock, to paid members", () => {
    const addr = { name: " Ada  Reader ", line1: "12 Ink Lane", city: "Toronto", state: "on", postal_code: "m6g 3h1", country: "ca" };
    expect(m.cleanBoxAddress(addr)).toEqual({ name: "Ada Reader", line1: "12 Ink Lane", line2: "", city: "Toronto", state: "ON", postalCode: "M6G 3H1", country: "CA" });
    expect(m.cleanBoxAddress({ ...addr, country: "FR" })).toBeNull();
    expect(m.cleanBoxAddress({ ...addr, line1: "" })).toBeNull();
    const t = Date.parse("2026-12-01T03:00:00Z");
    expect(m.boxMonth(t, "America/Toronto")).toBe("2026-11");
    expect(m.shopDayOfMonth(t, "America/Toronto")).toBe(30);
    expect(m.boxMonth(t, "UTC")).toBe("2026-12");
    expect(["trial", "active", "ending", "pastDue", "ended", "pending"].map((x) => m.getsBox(x as any))).toEqual([false, true, true, false, false, false]);
  });

  test("only downloads can be Free for members", () => {
    expect(m.memberFreeProduct({ memberFree: true, digital: true })).toBe(true);
    expect(m.memberFreeProduct({ memberFree: true, format: "PDF" })).toBe(true);
    expect(m.memberFreeProduct({ memberFree: true, format: "Paperback" })).toBe(false);
    expect(m.memberFreeProduct({ digital: true })).toBe(false);
    expect(m.memberFreeProduct({ memberFree: true, digital: true }, { id: "print" })).toBe(false);
    expect(m.memberFreeProduct({ memberFree: true }, { id: "pdf", digital: true })).toBe(true);
  });

  test("a member's state follows the provider, and perks last while a payment is retried or the end is ahead", () => {
    expect(m.memberState("trialing")).toBe("trial");
    expect(m.memberState("active")).toBe("active");
    expect(m.memberState("active", true)).toBe("ending");
    expect(m.memberState("trialing", true)).toBe("ending");
    expect(m.memberState("past_due")).toBe("pastDue");
    expect(m.memberState("incomplete")).toBe("pending");
    expect(m.memberState("canceled")).toBe("ended");
    expect(m.memberState("incomplete_expired")).toBe("ended");
    expect(["trial", "active", "ending", "pastDue"].every((s) => m.hasPerks(s as never))).toBe(true);
    expect(m.hasPerks("ended")).toBe(false);
    expect(m.hasPerks("pending")).toBe(false);
    expect(m.mayJoin(["ended", "pending"])).toBe(true);
    expect(m.mayJoin(["ended", "ending"])).toBe(false);
  });

  test("prices read in plain words", () => {
    expect(m.planPriceWords(1500, "month")).toBe("$15.00 a month");
    expect(m.planPriceWords(15000, "year", "USD")).toBe("US$150.00 a year");
    expect(m.planPriceWords(1500, "month", "CAD", "fr-CA").replace(/\s/g, " ")).toBe("15,00 $ par mois");
  });
});

describe.each([["shop", shop], ["server", server]])("box orders, M3b (%s copy)", (_name, m) => {
  const { paidByCutoff, inStockWarning, shopHour, boxShortfall } = m;
  const zone = "America/Toronto";
  test("paid by the cut-off", () => {
    expect(paidByCutoff({ startedAt: "2026-10-02T15:00:00Z" }, "2026-11", 15, zone)).toBe(true);
    expect(paidByCutoff({ startedAt: "2026-11-10T15:00:00Z" }, "2026-11", 15, zone)).toBe(true);
    expect(paidByCutoff({ startedAt: "2026-11-20T15:00:00Z" }, "2026-11", 15, zone)).toBe(false);
    // A trial that turned into a paid membership after the cut-off waits for next month.
    expect(paidByCutoff({ startedAt: "2026-11-01T15:00:00Z", trialEnd: "2026-11-16T15:00:00Z" }, "2026-11", 15, zone)).toBe(false);
    expect(paidByCutoff({ startedAt: "2026-12-01T15:00:00Z" }, "2026-11", 15, zone)).toBe(false);
  });
  test("the warning days", () => {
    expect(inStockWarning(12, 15)).toBe(true);
    expect(inStockWarning(14, 15)).toBe(true);
    expect(inStockWarning(15, 15)).toBe(false);
    expect(inStockWarning(11, 15)).toBe(false);
  });
  test("the shop's hour", () => {
    expect(shopHour(Date.parse("2026-11-18T13:30:00Z"), zone)).toBe(8);
  });
  test("what the boxes are short of", () => {
    const books: Record<string, shop.BoxStockBook> = {
      a: { title: "Salt Hours", trackInventory: true, stockLevel: 5 },
      b: { title: "Night Songs", trackInventory: true, variants: [{ id: "v2", name: "Hardcover", stockLevel: 3 }] },
      c: { title: "Tote", trackInventory: false, stockLevel: 0 },
      d: { title: "Zine", trackInventory: true, allowBackorder: true, stockLevel: 0 },
    };
    const short = boxShortfall([{ bookId: "a", quantity: 1 }, { bookId: "b", variantId: "v2", quantity: 2 }, { bookId: "c", quantity: 1 }, { bookId: "d", quantity: 1 }, { bookId: "gone", quantity: 1 }], 4, (id) => books[id] || null);
    expect(short).toEqual([
      { bookId: "b", variantId: "v2", title: "Night Songs, Hardcover", need: 8, have: 3 },
      { bookId: "gone", variantId: "", title: "A product that was removed", need: 4, have: 0 },
    ]);
    expect(boxShortfall([{ bookId: "a", quantity: 1 }], 0, (id) => books[id] || null)).toEqual([]);
  });
});

describe("gift memberships (M5)", () => {
  test("a plan allows gifts only when asked and never with a box", () => {
    const base = { name: "Friends", interval: "month", priceMinor: 1500 };
    expect((cleanPlan({ ...base, gifts: true }) as { plan: { gifts?: boolean } }).plan.gifts).toBe(true);
    expect((cleanPlan(base) as { plan: { gifts?: boolean } }).plan.gifts).toBeUndefined();
    const boxed = cleanPlan({ ...base, gifts: true, box: { items: [{ bookId: "b1", quantity: 1 }], cutoffDay: 5 } }) as { plan: { gifts?: boolean; box?: unknown } };
    if (boxed.plan) expect(boxed.plan.gifts).toBeUndefined();
  });
  test("the price is months of the plan; a yearly plan by twelfths; anything else is nothing", () => {
    expect(giftPriceMinor({ interval: "month", priceMinor: 1500 }, 3)).toBe(4500);
    expect(giftPriceMinor({ interval: "year", priceMinor: 15000 }, 6)).toBe(7500);
    expect(giftPriceMinor({ interval: "year", priceMinor: 9999 }, 3)).toBe(2500);
    expect(giftPriceMinor({ interval: "month", priceMinor: 1500 }, 4)).toBe(0);
    expect(GIFT_MONTHS).toEqual([3, 6, 12]);
  });
  test("cleanGift: months, a real email that isn't the buyer's, a short message", () => {
    expect(cleanGift({ months: 6, email: " Ada@Example.com ", name: "  Ada  Lovelace ", message: "Hi\r\nthere\u0007" }, "ben@example.com")).toEqual({ gift: { months: 6, to: { email: "ada@example.com", name: "Ada Lovelace" }, message: "Hi\nthere" } });
    expect(cleanGift({ months: 2, email: "a@b.co" })).toMatchObject({ field: "months" });
    expect(cleanGift({ months: 3, email: "a@b" })).toMatchObject({ field: "email" });
    expect(cleanGift({ months: 3, email: "ben@example.com" }, "BEN@example.com")).toMatchObject({ field: "email", problem: GIFT_MESSAGES.self });
    expect((cleanGift({ months: 3, email: "a@b.co", message: "x".repeat(900) }) as { gift: { message: string } }).gift.message).toHaveLength(300);
  });
  test("giftEnd keeps the day of the month, or the month's last day", () => {
    expect(giftEnd("2026-11-18T13:00:00.000Z", 3)).toBe("2027-02-18T13:00:00.000Z");
    expect(giftEnd("2026-11-30T10:00:00.000Z", 3)).toBe("2027-02-28T10:00:00.000Z");
    expect(giftEnd("2027-08-31T00:00:00.000Z", 12)).toBe("2028-08-31T00:00:00.000Z");
    expect(giftEnd("nope", 3)).toBe("");
  });
});

describe("booking perks (plan 5, phase 5)", () => {
  test("cleanPlan validates bookingPercent, includedVisits, and includedServiceIds", async () => {
    const { cleanPlan, memberBookingBenefit } = await import("./membershipRules");
    const res = cleanPlan({
      name: "Studio Member",
      interval: "month",
      priceMinor: 9900,
      bookingPercent: 15,
      includedVisits: 2,
      includedServiceIds: ["cut", "blow"],
    });
    expect("plan" in res && res.plan).toMatchObject({ bookingPercent: 15, includedVisits: 2, includedServiceIds: ["cut", "blow"] });
    const bad = cleanPlan({ name: "Bad", interval: "month", priceMinor: 1000, includedVisits: 40 });
    expect("problem" in bad).toBe(true);

    if ("plan" in res) {
      expect(memberBookingBenefit(res.plan, "cut", 1)).toEqual({
        planName: "Studio Member",
        includedLeft: 1,
        discountPercent: 15,
        eligibleForIncluded: true,
      });
      expect(memberBookingBenefit(res.plan, "other", 0)).toEqual({
        planName: "Studio Member",
        includedLeft: 0,
        discountPercent: 15,
        eligibleForIncluded: false,
      });
    }
  });
});
