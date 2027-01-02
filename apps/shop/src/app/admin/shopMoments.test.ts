import { afterEach, beforeEach, expect, test } from "vitest";
import { setShopTimeZoneSource } from "../../shared/shopTimeZone";
import { acquisitionRows } from "./orderAcquisition";
import { shopDay, shopMoment, shopNearDay, shopShortDay } from "./shopMoments";

beforeEach(() => setShopTimeZoneSource(() => "America/Los_Angeles"));
afterEach(() => setShopTimeZoneSource());

test("a moment reads on the shop's clock, without seconds", () => {
  expect(shopMoment("2026-12-26T04:16:09Z").replace(/\s/g, " ")).toBe("Dec 25, 2026, 8:16 PM");
  expect(shopDay("2026-12-26T04:16:09Z")).toBe("Dec 25, 2026");
});
test("a plain day never shifts", () => {
  expect(shopDay("2026-12-26")).toBe("Dec 26, 2026");
  expect(shopShortDay("2026-12-26", new Date("2026-12-28T12:00:00Z"))).toBe("Dec 26");
});
test("the year shows only when it isn't this one, by the shop's own New Year", () => {
  const now = new Date("2027-01-01T03:00:00Z"); // still 31 December 2026 in Los Angeles
  expect(shopShortDay("2026-12-26T20:00:00Z", now)).toBe("Dec 26");
  expect(shopShortDay("2025-12-26T20:00:00Z", now)).toBe("Dec 26, 2025");
});
test("a narrow list leaves the year out within half a year, so January stays short", () => {
  const now = new Date("2027-01-02T20:00:00Z");
  expect(shopNearDay("2026-12-30T20:00:00Z", now)).toBe("Dec 30");
  expect(shopNearDay("2026-03-01T20:00:00Z", now)).toBe("Mar 1, 2026");
  expect(shopNearDay(undefined, now)).toBe("");
});
test("nothing, or not a date, shows nothing", () => {
  expect([shopMoment(""), shopMoment(null), shopDay("soon"), shopShortDay(undefined)]).toEqual(["", "", "", ""]);
});
test("an order's first visit uses the same clock as the order", () => {
  const rows = acquisitionRows({ acquisition: { source: "google", medium: "organic", firstSeenAt: "2026-12-26T04:16:09Z" } });
  expect(rows.find((r) => r.label === "First visit")?.value.replace(/\s/g, " ")).toBe("Dec 25, 2026, 8:16 PM");
});
