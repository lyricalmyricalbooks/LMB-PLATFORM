import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as shop from "./launchDay";
import { comingSoonActive } from "../app/features/site/comingSoon";

const server = createRequire(import.meta.url)("../../functions/shared/launchDay.js") as typeof shop;
const guards = createRequire(import.meta.url)("../../functions/paymentGuards.js");
const jobs = createRequire(import.meta.url)("../../functions/scheduledJobs.js");

const at = Date.parse("2026-12-10T15:00:00Z");
const soon = { status: "published", comingSoon: true, launchAt: "2026-12-10T15:00:00.000Z" };

describe.each([["shop", shop], ["server", server]])("launch day (%s copy)", (_name, rules) => {
  it("is Coming soon until the launch moment, then for sale", () => {
    expect(rules.stillComingSoon(soon, at - 1)).toBe(true);
    expect(rules.stillComingSoon(soon, at)).toBe(false);
    expect(rules.stillComingSoon({ comingSoon: true }, at)).toBe(true);
    expect(rules.stillComingSoon({ comingSoon: true, launchAt: "soon" }, at)).toBe(true);
    expect(rules.stillComingSoon({ launchAt: soon.launchAt }, at - 1)).toBe(false);
  });

  it("counts down to the second and stops at the launch", () => {
    expect(rules.launchCountdown(soon, at - (2 * 86400 + 5 * 3600 + 12 * 60 + 3) * 1000)).toEqual({ days: 2, hours: 5, minutes: 12, seconds: 3 });
    expect(rules.launchCountdown(soon, at)).toBeNull();
    expect(rules.launchCountdown({ ...soon, comingSoon: false }, at - 5000)).toBeNull();
  });

  it("finds the next published launch", () => {
    const later = { ...soon, id: "later", launchAt: "2026-12-20T15:00:00.000Z" };
    const draft = { ...soon, id: "draft", status: "draft", launchAt: "2026-12-05T15:00:00.000Z" };
    const gone = { ...soon, id: "gone", launchAt: "2026-12-01T15:00:00.000Z" };
    expect((rules.nextLaunch([later, draft, gone, { ...soon, id: "next" }], at - 60_000) as any)?.id).toBe("next");
    expect(rules.nextLaunch([gone], at)).toBeUndefined();
  });
});

describe("launch day at checkout and in the sweep", () => {
  it("the shop and the server sell it from the launch moment", () => {
    expect(comingSoonActive(soon, at - 1)).toBe(true);
    expect(comingSoonActive(soon, at + 1)).toBe(false);
    expect(guards.purchaseProblem(soon, "", new Date(at - 1000).toISOString())).toBe("unavailable");
    expect(guards.purchaseProblem(soon, "", new Date(at + 1000).toISOString())).toBeNull();
    expect(guards.purchaseProblem({ status: "published", comingSoon: true }, "", new Date(at).toISOString())).toBe("unavailable");
  });

  it("the sweep turns Coming soon off only for launches that have come, and twice is harmless", async () => {
    const written: Record<string, any> = {};
    const docs = [["due", soon], ["ahead", { ...soon, launchAt: "2026-12-11T15:00:00.000Z" }], ["byHand", { comingSoon: true }]]
      .map(([id, data]) => ({ id, data: () => data, ref: { update: async (patch: any) => { written[id as string] = patch; } } }));
    const db = { collection: (name: string) => ({ where: (f: string, op: string, v: unknown) => ({ limit: () => ({ get: async () => {
      expect([name, f, op, v]).toEqual(["books", "comingSoon", "==", true]);
      return { docs };
    } }) }) }) };
    expect(await jobs.launchDueBooks(db, at + 1000)).toBe(1);
    expect(Object.keys(written)).toEqual(["due"]);
    expect(written.due).toMatchObject({ comingSoon: false });
  });
});
