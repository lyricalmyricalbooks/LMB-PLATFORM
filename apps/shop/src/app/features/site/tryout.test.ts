// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ allowed: true, other: null as any, updates: [] as any[] }));
vi.mock("../../lib/trackingGuard", () => ({ googleTrackingAllowed: async () => m.allowed }));
vi.mock("../../../lib/lite", () => ({ lite: async () => ({ liteDb: {}, doc: (_d: any, ...path: string[]) => path.join("/"), increment: (n: number) => ({ inc: n }),
  getDoc: async () => ({ exists: () => !!m.other, data: () => m.other }), updateDoc: async (path: string, data: any) => { m.updates.push([path, data]); } }) }));
import { noteTryoutOrder, orderTryout, runningTryout, TRYOUT_KEY, withTryout } from "./tryout";

const live = (more = {}) => ({ designPublishedAt: "2026-12-01", tryout: { id: "abcdefgh12", base: "2026-12-01" }, design: { accentColor: "old", categories: ["now"] }, ...more });
const settle = () => new Promise(r => setTimeout(r, 0));
beforeEach(() => { window.localStorage.clear(); m.allowed = true; m.updates = []; m.other = { id: "abcdefgh12", design: { accentColor: "new", categories: ["then"], showUnderConstruction: true } }; });

it("runs only while the design it started from is still live", () => {
  expect(runningTryout(live())).toBe("abcdefgh12");
  expect(runningTryout(live({ designPublishedAt: "2026-12-02" }))).toBeNull();
  expect(runningTryout({ tryout: { id: "a", base: null } })).toBe("a");
  expect(runningTryout({})).toBeNull();
});
it("half see the new look, always the same one, with the live categories, and are counted once", async () => {
  const seen = await withTryout(live(), () => 0.9);
  expect(seen.design).toMatchObject({ accentColor: "new", categories: ["now"] });
  expect(seen.design.showUnderConstruction).toBeFalsy();
  await settle();
  expect((await withTryout(live(), () => 0.1)).design).toMatchObject({ accentColor: "new" });
  await settle();
  expect(m.updates).toEqual([["designTests/abcdefgh12", { seenB: { inc: 1 } }]]);
});
it("the other half keep the live look and are counted too", async () => {
  const settings = live();
  expect(await withTryout(settings, () => 0.1)).toBe(settings);
  await settle();
  expect(m.updates).toEqual([["designTests/abcdefgh12", { seenA: { inc: 1 } }]]);
});
it("a shopper who said no to cookies sees the live look and leaves no trace", async () => {
  m.allowed = false;
  const settings = live();
  expect(await withTryout(settings, () => 0.9)).toBe(settings);
  expect(window.localStorage.getItem(TRYOUT_KEY)).toBeNull();
  expect(m.updates).toEqual([]);
});
it("shows the live look, uncounted, when the new one belongs to another test", async () => {
  m.other = { id: "other", design: {} };
  const settings = live();
  expect(await withTryout(settings, () => 0.9)).toBe(settings);
  await settle();
  expect(m.updates).toEqual([]);
});
it("only a counted shopper’s first order speaks for their half", async () => {
  expect(orderTryout()).toBeNull();
  await withTryout(live(), () => 0.9);
  await settle();
  expect(orderTryout()).toBe("abcdefgh12:B");
  noteTryoutOrder();
  expect(orderTryout()).toBeNull();
});
