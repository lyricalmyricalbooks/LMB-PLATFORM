import { describe, expect, it } from "vitest";
import { blockClashes } from "./BlockWindow";
import { blockWhen } from "./bookingsView";
import type { Booking } from "./bookingsApi";
import type { TimeBlock } from "../../shared/bookingTimes";

const block = (b: Partial<TimeBlock> = {}): TimeBlock => ({ id: "b", title: "Lunch", staffId: "", day: "2026-12-24", start: "12:00", end: "13:00", weekly: false, until: "", ...b });
const booking = (id: string, start: string, end: string, more: object = {}) => ({ id, start: `${start}:00.000Z`, end: `${end}:00.000Z`, status: "confirmed", staffId: "", customer: { name: id }, ...more }) as Booking;
const ids = (b: TimeBlock, list: Booking[]) => blockClashes(b, list, "UTC").map((x) => x.id);

describe("bookings a block would cover", () => {
  const rows = [booking("in", "2026-12-24T12:30", "2026-12-24T13:30"), booking("after", "2026-12-24T13:00", "2026-12-24T14:00"), booking("gone", "2026-12-24T12:00", "2026-12-24T12:30", { status: "cancelled" }), booking("nextweek", "2026-12-31T12:00", "2026-12-31T12:30")];
  it("counts an overlap, not one that starts as it ends, nor a cancelled one", () => { expect(ids(block(), rows)).toEqual(["in"]); });
  it("looks at the weeks it repeats over", () => { expect(ids(block({ weekly: true }), rows)).toEqual(["in", "nextweek"]); });
  it("leaves out someone else's bookings", () => {
    const team = [booking("ada", "2026-12-24T12:00", "2026-12-24T12:30", { staffId: "ada" }), booking("gus", "2026-12-24T12:00", "2026-12-24T12:30", { staffId: "gus" })];
    expect(ids(block({ staffId: "gus" }), team)).toEqual(["gus"]);
  });
  it("covers a whole day off to midnight", () => { expect(ids(block({ start: "00:00", end: "24:00" }), [booking("late", "2026-12-24T23:30", "2026-12-25T00:30")])).toEqual(["late"]); });
});

describe("how a block's days read", () => {
  it("names weekdays Monday first, and both ends of several days", () => {
    expect(blockWhen(block({ weekly: true }))).toBe("Every Thursday");
    expect(blockWhen(block({ weekly: true, days: [0, 1, 4] }))).toBe("Every Mon, Thu and Sun");
    expect(blockWhen(block({ weekly: true, days: [0, 1, 2, 3, 4, 5, 6] }))).toBe("Every day");
    expect(blockWhen(block({ to: "2026-12-27" }))).toMatch(/24 to .*27/);
  });
});
