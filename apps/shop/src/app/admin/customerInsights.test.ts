import { describe, expect, it } from "vitest";
import { buildCustomers, consentOf, copiesOf, customerCountries, customerStats, customersToCsv, parseTags, segmentOf, withInPerson } from "./customerInsights";

const NOW = new Date("2026-09-29").getTime();
const o = (email: string, total: number, date: string, extra: any = {}) => ({
  paymentStatus: "paid", total, createdAt: date, customer: { email, name: "N" }, ...extra,
});

describe("customerInsights", () => {
  it("groups by case-insensitive email and skips unpaid/test orders", () => {
    const rows = buildCustomers([
      o("A@x.com", 20, "2026-09-01"), o("a@x.com", 30, "2026-09-20"),
      o("b@x.com", 10, "2026-09-01", { paymentStatus: "unpaid" }),
      o("c@x.com", 10, "2026-09-01", { isTest: true }),
    ], NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ orderCount: 2, totalSpent: 50, avgOrder: 25, segment: "returning" });
  });
  it("segments", () => {
    expect(segmentOf(1, 300, 1)).toBe("vip");
    expect(segmentOf(1, 20, 200)).toBe("at-risk");
    expect(segmentOf(1, 20, 5)).toBe("new");
  });
  it("lapsed VIPs are flagged, not hidden under VIP", () => {
    expect(segmentOf(1, 300, 400)).toBe("vip-lapsed");
    expect(segmentOf(6, 50, 10)).toBe("vip");
  });
  it("takes refunds off lifetime value and keeps fully refunded customers at 0", () => {
    const rows = buildCustomers([
      o("a@x.com", 100, "2026-09-01", { refundedAmountMinor: 2500, expectedAmountMinor: 10000 }),
      o("r@x.com", 40, "2026-09-01", { paymentStatus: "refunded" }),
    ], NOW);
    const a = rows.find((r) => r.key === "a@x.com")!;
    const r = rows.find((x) => x.key === "r@x.com")!;
    expect(a.totalSpent).toBe(75);
    expect(r).toMatchObject({ orderCount: 0, totalSpent: 0 });
    expect(r.orders).toHaveLength(1);
    expect(customerStats(rows)).toMatchObject({ total: 1 });
  });
  it("counts copies, consent and tags", () => {
    expect(copiesOf({ items: [{ quantity: 2 }, { quantity: 3 }] })).toBe(5);
    expect(consentOf("A@x.com", new Set(["a@x.com"]), new Set(), "h")).toBe("subscribed");
    expect(consentOf("a@x.com", new Set(["a@x.com"]), new Set(["h"]), "h")).toBe("opted-out");
    expect(parseTags(" wholesale, Wholesale ,, author ")).toEqual(["wholesale", "author"]);
    const rows = buildCustomers([o("a@x.com", 10, "2026-09-01")], NOW);
    const csv = customersToCsv(rows, () => "subscribed", () => ["=x"]);
    expect(csv).toContain("Consented to marketing");
    expect(csv).toContain(`"Yes"`);
    expect(csv).toContain(`"'=x"`);
  });
  it("stats and csv formula-escaping", () => {
    const rows = buildCustomers([o("a@x.com", 10, "2026-09-01"), o("a@x.com", 10, "2026-09-02"), o("b@x.com", 20, "2026-09-02", { customer: { email: "b@x.com", name: "=cmd" } })], NOW);
    expect(customerStats(rows)).toMatchObject({ total: 2, repeat: 1, repeatRate: 0.5, avgLtv: 20 });
    expect(customersToCsv(rows)).toContain(`"'=cmd"`);
  });
  it("spend is net of partial refunds and countries are listed", () => {
    const rows = buildCustomers([
      o("a@x.com", 100, "2026-09-01", { refundedAmountMinor: 2500, expectedAmountMinor: 10000, shippingAddress: { country: "Canada" } }),
      o("b@x.com", 10, "2026-09-01", { shippingAddress: { country: "Canada" } }),
    ], NOW);
    expect(rows.find((r) => r.key === "a@x.com")!.totalSpent).toBe(75);
    expect(customerCountries(rows)).toEqual([{ country: "Canada", count: 2 }]);
  });
});

describe("customers brought over who haven't ordered here yet (plan 23.10)", () => {
  it("are listed from their notes, once, and count in no figure", async () => {
    const { withMovedCustomers, MOVED_MARK, SEGMENT_LABELS } = await import("./customerInsights");
    const buyers = buildCustomers([{ id: "o1", paymentStatus: "paid", total: 20, createdAt: "2026-10-01T00:00:00Z", customer: { email: "Ada@example.com", name: "Ada" } }]);
    const rows = withMovedCustomers(buyers, [
      { email: "ada@example.com", name: "Ada M", note: `${MOVED_MARK} on 2026-11-01.` },
      { email: "Ben@example.com", name: "Ben", place: "Montréal, QC", note: `${MOVED_MARK} on 2026-11-01: Ben` },
      { email: "ben@example.com", note: `${MOVED_MARK}` },
      { email: "cy@example.com", note: "Met at the fair" },
      { note: MOVED_MARK },
    ]);
    expect(rows.map((c) => [c.key, c.segment])).toEqual([["ada@example.com", "new"], ["ben@example.com", "moved"]]);
    expect(rows[1]).toMatchObject({ name: "Ben", city: "Montréal, QC", orderCount: 0, totalSpent: 0, orders: [] });
    expect(customerStats(rows).total).toBe(1);
    expect(SEGMENT_LABELS.moved).toBe("Not ordered here yet");
  });
});

describe("customers' bookings (Bookings beta)", () => {
  const bk = (id: string, email: string, start: string, extra: Record<string, unknown> = {}) => ({
    id, serviceId: "visit", serviceName: "Studio visit", minutes: 60, start, end: new Date(Date.parse(start) + 3600_000).toISOString(),
    status: "confirmed", payment: "free", priceMinor: 0, currency: "CAD", paid: false, customer: { name: id, email }, ...extra,
  }) as any;
  it("puts bookings on the buyer by email, any case, and adds people who only booked", async () => {
    const { withBookings, SEGMENT_LABELS } = await import("./customerInsights");
    const buyers = buildCustomers([{ id: "o1", paymentStatus: "paid", total: 20, createdAt: "2026-10-01T00:00:00Z", customer: { email: "Ada@example.com", name: "Ada" } }]);
    const rows = withBookings(buyers, [
      bk("a1", "ADA@example.com", "2026-11-01T15:00:00Z"),
      bk("a2", "ada@example.com", "2026-11-20T15:00:00Z"),
      bk("b1", "ben@example.com", "2026-11-02T15:00:00Z", { customer: { name: "Ben Old", email: "ben@example.com" } }),
      bk("b2", " Ben@example.com", "2026-11-09T15:00:00Z", { customer: { name: "Ben New", email: " Ben@example.com" } }),
      bk("x", "", "2026-11-09T15:00:00Z"),
    ]);
    expect(rows.map((c) => [c.key, c.segment, c.bookings?.map((b) => b.id)])).toEqual([
      ["ada@example.com", "new", ["a2", "a1"]], ["ben@example.com", "booked", ["b2", "b1"]],
    ]);
    expect(rows[1]).toMatchObject({ name: "Ben New", email: "Ben@example.com", orderCount: 0, totalSpent: 0 });
    expect(customerStats(rows).total).toBe(1);
    expect(withBookings(buyers, [])).toBe(buyers);
    expect(SEGMENT_LABELS.booked).toBe("Booked, no order yet");
  });
  it("says how many bookings and the next one, or else the last", async () => {
    const { bookingsLine } = await import("./customerInsights");
    const day = (iso: string) => iso.slice(0, 10);
    const now = Date.parse("2026-11-16T12:00:00Z");
    expect(bookingsLine(undefined, now, day)).toBe("");
    expect(bookingsLine([bk("c", "a@x.com", "2026-11-20T15:00:00Z", { status: "cancelled" })], now, day)).toBe("");
    expect(bookingsLine([bk("p", "a@x.com", "2026-11-01T15:00:00Z"), bk("n", "a@x.com", "2026-11-25T15:00:00Z"), bk("n2", "a@x.com", "2026-11-18T15:00:00Z")], now, day)).toBe("3 bookings · next 2026-11-18");
    expect(bookingsLine([bk("p", "a@x.com", "2026-11-01T15:00:00Z")], now, day)).toBe("1 booking · last 2026-11-01");
  });
});

describe("a client's card (services plan, phase 5)", () => {
  const now = Date.parse("2026-11-16T12:00:00Z");
  const bk = (id: string, start: string, extra: Record<string, unknown> = {}) => ({
    id, serviceId: "cut", serviceName: "Cut", minutes: 60, start, end: new Date(Date.parse(start) + 3600_000).toISOString(),
    status: "confirmed", payment: "card", priceMinor: 6000, currency: "CAD", paid: true, customer: { name: "Ada", email: "ada@example.com" }, ...extra,
  }) as any;
  const pack = (id: string, extra: Record<string, unknown> = {}) => ({
    id, last4: "AB12", serviceId: "cut", serviceName: "Cut", name: "Ada", email: "Ada@Example.com", visits: 5, left: 3, status: "active",
    priceMinor: 25000, currency: "CAD", expiresOn: null, paidAt: "2026-10-01", refundMinor: 0, uses: [], ...extra,
  }) as any;
  it("counts visits, no-shows and what the shop kept, and finds the card, answers and packs", async () => {
    const { clientCard } = await import("./customerInsights");
    const card = clientCard([
      bk("old", "2026-09-01T15:00:00Z", { card: { customer: "c", paymentMethod: "pm", brand: "visa", last4: "4242" } }),
      bk("colour", "2026-10-20T15:00:00Z", { serviceId: "colour", serviceName: "Colour", staffId: "ana", answers: [{ label: "Allergies", answer: "None" }, { label: "Notes", answer: " " }], customer: { name: "Ada", email: "ada@example.com", phone: "416 555 0100" } }),
      bk("missed", "2026-11-01T15:00:00Z", { noShow: true, payment: "free", priceMinor: 0, paid: false, fee: { amountMinor: 2500, at: "x" } }),
      bk("gone", "2026-11-05T15:00:00Z", { status: "cancelled", refund: { amountMinor: 6000, at: "x" } }),
      bk("held", "2026-11-06T15:00:00Z", { status: "held", paid: false }),
      bk("soon", "2026-11-20T15:00:00Z", { tip: { amountMinor: 900, at: "x" } }),
    ], [pack("p1"), pack("p2", { left: 0, status: "used" }), pack("p3", { email: "ben@example.com" })], "ada@example.com", now);
    expect(card).toMatchObject({
      visits: 2, noShows: 1, cancelled: 1, lastVisit: "2026-10-20T15:00:00Z", phone: "416 555 0100", currency: "CAD",
      card: { brand: "visa", last4: "4242" }, again: { serviceId: "colour", staffId: "ana" },
      answers: { serviceName: "Colour", list: [{ label: "Allergies", answer: "None" }] },
      packs: [{ id: "p1", serviceName: "Cut", left: 3, visits: 5, expiresOn: null }],
    });
    // 6000 × 3 kept (old, colour, soon) + the 25.00 missed fee; the cancelled one was refunded and the tip never counts.
    expect(card.spentMinor).toBe(6000 * 3 + 2500);
    expect(card.next?.id).toBe("soon");
  });
  it("books again from the next booking when there is no past visit, and is empty without bookings", async () => {
    const { clientCard } = await import("./customerInsights");
    expect(clientCard([bk("soon", "2026-11-20T15:00:00Z", { staffId: "sam" })], [], "ada@example.com", now).again).toEqual({ serviceId: "cut", staffId: "sam" });
    expect(clientCard(undefined, undefined, "ada@example.com", now)).toMatchObject({ visits: 0, noShows: 0, spentMinor: 0, next: null, card: null, packs: [], answers: null, again: null });
  });
});

describe("agoWords", () => {
  it("says today and yesterday instead of 0d and 1d", async () => {
    const { agoWords } = await import("./customerInsights");
    expect(agoWords(0)).toBe("today");
    expect(agoWords(1)).toBe("yesterday");
    expect(agoWords(12)).toBe("12 days ago");
  });
});

describe("withInPerson (calmer admin, choice C)", () => {
  const row = (email: string) => ({ key: email.toLowerCase(), email, name: "", orderCount: 1, totalSpent: 20, avgOrder: 20, firstOrderAt: 1, lastOrderAt: 1,
    daysSinceLast: 1, segment: "new" as const, city: "", country: "", orders: [] });
  const line = (channel: string, amount = 10, date = "2026-11-02") => ({ date, amount, currency: "CAD", channel });
  it("puts in-person sales on a known customer and adds people who only bought in person", () => {
    const out = withInPerson([row("Ann@Example.com")], [
      { email: "ann@example.com", name: "Ann", lines: [line("Book Fair", 12), line("Direct", 8, "2026-11-20")] },
      { email: "bo@example.com", name: "Bo", lines: [line("Book Fair")] },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].inPerson).toEqual({ sales: 2, spend: { CAD: 20 }, last: "2026-11-20", channels: ["Book Fair", "Direct"] });
    expect(out[0].segment).toBe("new");
    expect(out[1]).toMatchObject({ key: "bo@example.com", segment: "in-person", totalSpent: 0, orderCount: 0 });
  });
  it("leaves out website sales the stockroom recorded, and buyers with no email", () => {
    const rows = [row("ann@example.com")];
    expect(withInPerson(rows, [{ email: "ann@example.com", name: "", lines: [line("Website")] }, { email: "", name: "X", lines: [line("Direct")] }])).toBe(rows);
  });
});
