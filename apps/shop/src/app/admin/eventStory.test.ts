import { describe, expect, test } from "vitest";
import { averageMinor, daysToGo, eventNudge, guestIdeas, salesBars } from "./eventStory";
import type { AdminEvent, TicketOrder } from "./eventsApi";

const ZONE = "America/Toronto";
const NOW = Date.parse("2026-12-24T15:00:00Z");
const event = (over: Partial<AdminEvent> = {}): AdminEvent => ({
  id: "ev1", title: "Winter launch", description: "", start: "2027-01-03T23:00:00.000Z", end: "", venue: "The Print Room", address: "12 Sample Street",
  onlineUrl: "", photo: "", status: "live", chargeTax: false, tickets: [{ id: "gen", name: "General", priceMinor: 1500, places: 40, maxPerOrder: 10 }],
  sold: { gen: 12 }, soldTotal: 12, placesTotal: 40, left: { gen: 28 }, paidMinor: 18000, orders: 7, ...over,
});
const order = (paidAt: string, tickets: number, over: Partial<TicketOrder> = {}) => ({ status: "paid", test: false, paidAt, chargedMinor: tickets * 1500, tickets: Array(tickets).fill({ code: "x", ticketId: "gen", name: "General" }), ...over }) as TicketOrder;

describe("how an event is doing", () => {
  test("days to go follow the shop's calendar", () => {
    expect(daysToGo(event(), ZONE, NOW)).toBe(10);
    expect(daysToGo(event({ start: "2026-12-25T01:00:00.000Z" }), ZONE, NOW)).toBe(0);
  });
  test("the average order leaves out free, test and refunded ones and takes off part refunds", () => {
    expect(averageMinor([order("2026-12-01T15:00:00Z", 2), order("2026-12-02T15:00:00Z", 2, { refundedMinor: 1500 }), order("2026-12-02T15:00:00Z", 1, { chargedMinor: 0 }), order("2026-12-02T15:00:00Z", 9, { test: true }), order("2026-12-02T15:00:00Z", 9, { status: "refunded" })])).toBe(2250);
    expect(averageMinor([])).toBeNull();
  });
  test("sales draw by day while they are new, by week after two weeks, and nothing until a second day", () => {
    expect(salesBars(event(), [order("2026-12-22T15:00:00Z", 2)], ZONE, NOW).bars).toEqual([]);
    const days = salesBars(event(), [order("2026-12-21T15:00:00Z", 2), order("2026-12-24T14:00:00Z", 3)], ZONE, NOW);
    expect([days.by, days.bars.map((b) => b.value), days.bars.at(-1)?.axis]).toEqual(["day", [2, 0, 0, 3], "Today"]);
    const weeks = salesBars(event(), [order("2026-12-04T15:00:00Z", 2), order("2026-12-10T15:00:00Z", 1), order("2026-12-24T14:00:00Z", 3)], ZONE, NOW);
    expect(weeks.by).toBe("week");
    expect(weeks.bars.reduce((n, b) => n + b.value, 0)).toBe(6);
    expect(weeks.bars.at(-1)).toMatchObject({ value: 3, axis: "This week" });
  });
  test("one thing worth doing: finish it, share it, run it again, or thank them", () => {
    expect(eventNudge(event({ status: "draft" }), ZONE, NOW)?.act).toBe("edit");
    expect(eventNudge(event(), ZONE, NOW)).toMatchObject({ act: "link", title: "28 places left" });
    expect(eventNudge(event({ soldTotal: 40 }), ZONE, NOW)?.act).toBe("copy");
    expect(eventNudge(event({ start: "2026-12-20T23:00:00.000Z" }), ZONE, NOW)?.act).toBe("thank");
    expect(eventNudge(event({ start: "2026-10-20T23:00:00.000Z" }), ZONE, NOW)).toBeNull();
    expect(eventNudge(event({ soldTotal: 36 }), ZONE, NOW)).toBeNull();
    expect(eventNudge(event({ start: "2027-03-01T23:00:00.000Z" }), ZONE, NOW)).toBeNull();
    expect(eventNudge(event({ status: "cancelled" }), ZONE, NOW)).toBeNull();
  });
  test("starting texts name the event, its time and its place", () => {
    expect(guestIdeas(event(), ZONE, NOW)[0].body).toContain("Winter launch is on Sun, Jan 3 at 6:00 PM, at The Print Room, 12 Sample Street.");
    expect(guestIdeas(event({ start: "2026-12-20T23:00:00.000Z" }), ZONE, NOW)[0].label).toBe("Thank you");
    expect(guestIdeas(event({ status: "cancelled" }), ZONE, NOW)).toEqual([]);
  });
});
