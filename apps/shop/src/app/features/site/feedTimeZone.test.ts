// The Google file's sale and release days follow the shop's own clock, not Toronto's (22 December 2026).
import { afterEach, describe, expect, it } from "vitest";
import { shopDate, shopOffset } from "./merchantFeed.mjs";

const g = globalThis as any;
const before = g.window?.__SHOP_PROFILE__;
afterEach(() => { if (g.window) g.window.__SHOP_PROFILE__ = before; delete g.__SHOP_PROFILE__; });

describe("the feed's clock", () => {
  it("reads the shop profile, and Eastern time without one", () => {
    const at = new Date("2026-12-22T06:00:00Z");
    if (g.window) g.window.__SHOP_PROFILE__ = undefined;
    expect([shopDate(at), shopOffset("2026-12-31")]).toEqual(["2026-12-22", "-05:00"]);
    g.__SHOP_PROFILE__ = { timeZone: "America/Los_Angeles" };
    expect([shopDate(at), shopOffset("2026-12-31"), shopOffset("2026-07-01")]).toEqual(["2026-12-21", "-08:00", "-07:00"]);
    g.__SHOP_PROFILE__ = { timeZone: "nonsense/zone" };
    expect(shopOffset("2026-12-31")).toBe("-05:00");
  });
});
