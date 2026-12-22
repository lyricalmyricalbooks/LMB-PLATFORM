// Places held for the waiting list on the Bookings calendar: inside their class card, or a row of their own.
import { describe, expect, it } from "vitest";
import { heldPlaces, placeHolds, weekGrid, withHeldPlaces } from "./bookingsView";
import type { Booking, Waiting } from "./bookingsApi";
import { DEFAULT_BOOKING_SETTINGS } from "../../shared/bookingTimes";

const base = { serviceName: "Riso workshop", day: "2026-11-21", email: "x@example.com", createdAt: "2026-11-16T10:00:00.000Z" };
const w = (id: string, extra: Partial<Waiting>): Waiting => ({ id, serviceId: "riso", start: null, name: id, ...base, ...extra });

describe("held places on the calendar", () => {
  const list = [
    w("waiting", {}),
    w("late", { heldUntil: "2026-11-16T14:00:00.000Z", heldStart: "2026-11-21T19:00:00.000Z" }),
    w("class", { heldUntil: "2026-11-16T14:00:00.000Z", heldStart: "2026-11-21T19:00:00Z" }),
    w("visit", { serviceId: "visit", heldUntil: "2026-11-16T14:00:00.000Z", heldStart: "2026-11-21T15:00:00.000Z" }),
  ];
  it("keeps only the people holding a place, earliest first", () => {
    expect(heldPlaces(list).map((h) => h.id)).toEqual(["visit", "late", "class"]);
  });
  it("puts a hold inside its class card by service and start (however the time is written) and the rest on their own", () => {
    const { inClass, loose } = placeHolds(heldPlaces(list), [{ serviceId: "riso", start: "2026-11-21T19:00:00.000Z" }]);
    expect(inClass("riso", "2026-11-21T19:00:00.000Z").map((h) => h.id)).toEqual(["late", "class"]);
    expect(inClass("visit", "2026-11-21T19:00:00.000Z")).toEqual([]);
    expect(loose.map((h) => h.id)).toEqual(["visit"]);
  });
  it("sets a held place beside a booking at the same time, never on top of it, and gives it the full width when it's alone", () => {
    const zone = "America/Toronto";
    const day = "2026-11-21";
    const booking = { id: "b", serviceId: "visit", serviceName: "Visit", start: "2026-11-21T15:00:00.000Z", end: "2026-11-21T16:00:00.000Z", status: "confirmed", customer: { name: "Kit", email: "kit@example.com" } } as unknown as Booking;
    const grid = weekGrid([booking], { ...DEFAULT_BOOKING_SETTINGS, staff: [] }, [], "2026-11-16", zone);
    const { blocks } = grid.days.find((d) => d.day === day)!;
    const minute = (iso: string) => (Date.parse(iso) - Date.parse("2026-11-21T05:00:00.000Z")) / 60_000 - grid.startMin;
    const { loose } = placeHolds(heldPlaces(list), []);
    const laid = withHeldPlaces(blocks, loose, minute);
    expect(laid.blocks.map((x) => [x.lane, x.lanes])).toEqual([[0, 2]]);
    expect(laid.held.map((x) => [x.hold.id, x.lane, x.lanes])).toEqual([["visit", 1, 2], ["late", 0, 2], ["class", 1, 2]]);
    expect(laid.held[0].top).toBe(laid.blocks[0].top);
    // The grid's own cards stay as they were, and a held place with nothing beside it fills the column.
    expect(blocks[0]).toMatchObject({ lane: 0, lanes: 1 });
    expect(withHeldPlaces([], loose.slice(0, 1), minute).held[0]).toMatchObject({ lane: 0, lanes: 1 });
  });
});
