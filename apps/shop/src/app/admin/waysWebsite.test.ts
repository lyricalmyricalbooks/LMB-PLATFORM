// The website's links follow the ways, wherever the switch was flipped (the owner's Settings or the control room).
import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/shopFolder", () => ({ SHOP_FOLDER: "shops/test-press" }));
vi.mock("./waysApi", () => ({ waysData: {} }));
vi.mock("./eventsApi", () => ({ eventsAdmin: vi.fn() }));
vi.mock("./givingApi", () => ({ givingAdmin: vi.fn() }));
vi.mock("./rentalsApi", () => ({ rentalsAdmin: vi.fn() }));
vi.mock("./membersApi", () => ({ membersAdmin: vi.fn() }));
vi.mock("./bookingsApi", () => ({ bookingsData: { admin: vi.fn() } }));

const { waysToTell } = await import("./waysWebsite");

describe("waysToTell", () => {
  it("asks every way with a page the first time, so a way the control room switched on gets its links", () => {
    expect(waysToTell(null, ["events", "digital"])).toEqual(["events", "classes", "giving", "memberships", "rentals"]);
  });
  it("asks only the ways that changed since last time, and nothing when nothing changed", () => {
    expect(waysToTell(["events"], ["events", "giving"])).toEqual(["giving"]);
    expect(waysToTell(["events", "rentals"], ["events"])).toEqual(["rentals"]);
    expect(waysToTell(["events"], ["events"])).toEqual([]);
  });
  it("never asks about Digital goods, which has no page of its own", () => {
    expect(waysToTell([], ["digital"])).toEqual([]);
  });
});
