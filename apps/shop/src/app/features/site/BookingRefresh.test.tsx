// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { AccountBookings } from "./AccountBookings";
import { functionFetch } from "../../lib/functionsBase";
import { cancellationDeadline, bookingRange, movePreview } from "./bookTimeRules";

vi.mock("../../lib/functionsBase", () => ({ functionFetch: vi.fn() }));
vi.mock("./bookingsLive", () => ({ useBookingsLive: () => true }));
vi.mock("./bookTimePreview", () => ({ isBookingPreview: () => false }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const start = "2026-12-31T23:30:00Z";
const end = "2027-01-01T00:30:00Z";
function response(serviceName: string) {
  return new Response(JSON.stringify({ live: true, zone: "UTC", past: [], coming: [
    { id: "visit", serviceName, start, end, clientZone: "America/Toronto", status: "confirmed" }
  ] }));
}

test("shows both dates for overnight visits in the correct zone", () => {
  expect(bookingRange(start, end, "UTC")).toMatch(/2026.*2027/);
  expect(bookingRange(start, end, "America/Toronto")).not.toContain("2027");
});

test("keeps visits on failure and ignores an old account's late refresh", async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const show = (uid: string) => act(async () => root.render(<MemoryRouter>
    <AccountBookings design={{}} user={{ uid, getIdToken: async () => uid } as any} />
  </MemoryRouter>));
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  vi.mocked(functionFetch).mockResolvedValueOnce(response("First visit"))
    .mockRejectedValueOnce(new Error("offline")).mockReturnValueOnce(pending)
    .mockResolvedValueOnce(response("Second visit"));
  await show("first");
  expect(host.textContent).toContain("Shop time");
  await act(async () => host.querySelector("button")!.click());
  expect(host.textContent).toContain("First visit");
  expect(host.textContent).toContain("may have changed");
  await act(async () => host.querySelector("button")!.click());
  await show("second");
  await act(async () => finish(response("Late visit")));
  expect(host.textContent).toContain("Second visit");
  expect(host.textContent).not.toContain("Late visit");
  act(() => root.unmount());
});

test("rescheduling compares both clocks and preserves elapsed time over a date boundary", () => {
  const rows = movePreview(start, end, "2027-01-03T04:30:00Z", "UTC", "America/Toronto")!;
  expect(rows.map(row => row.clock)).toEqual(["UTC", "America/Toronto"]);
  expect(rows[0].current).toContain("2026");
  expect(rows[1].proposed).toMatch(/2027.*2027/);
  expect(rows[0].proposed).not.toMatch(/2027.*2027/);
  expect(movePreview(start, end, start, "UTC", "UTC")).toHaveLength(1);
  expect(movePreview(start, end, "", "UTC")).toBeNull();
});

test("cancellation uses elapsed hours across spring daylight saving and handles zero notice", () => {
  const visit = "2027-03-14T14:00:00Z";
  const zone = "America/Toronto";
  expect(cancellationDeadline(visit, 24, zone)).toMatch(/9:00.*GMT-5/);
  expect(cancellationDeadline(visit, 0, zone)).toMatch(/10:00.*GMT-4/);
  expect(cancellationDeadline("", 24, zone)).toBe("");
  expect(cancellationDeadline(visit, undefined, zone)).toBe("");
});
