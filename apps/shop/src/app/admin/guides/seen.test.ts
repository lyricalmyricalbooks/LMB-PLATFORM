// What an owner has been shown (seen.ts): read and written in the shape the rules allow, and never a failure the admin
// has to deal with.
import { describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ firestore: {}, db: {} }));
import { guidesDone, markGuideDone, markTourSeen, markTourSeenOnAccount, tourSeen, tourSeenOnAccount } from "./seen";

const snap = (data: unknown, exists = true) => async () => ({ exists: () => exists, data: () => data });
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const broken = { getItem: () => { throw new Error("private"); }, setItem: () => { throw new Error("private"); } };

describe("the welcome's mark", () => {
  it("is kept on the device, and a private window never breaks the admin", () => {
    const s = memory();
    expect(tourSeen(s)).toBe(false);
    markTourSeen(s);
    expect(tourSeen(s)).toBe(true);
    expect(tourSeen(broken)).toBe(false);
    expect(() => markTourSeen(broken)).not.toThrow();
    expect(tourSeen(null)).toBe(false);
  });
  it("is seen on the account only when the document names this tour, and unseen when it can't be read", async () => {
    expect(await tourSeenOnAccount(snap({ data: "tour-2", updatedAt: 1 }))).toBe(true);
    expect(await tourSeenOnAccount(snap({ data: "done", updatedAt: 1 }))).toBe(false);
    expect(await tourSeenOnAccount(snap(undefined, false))).toBe(false);
    expect(await tourSeenOnAccount(async () => { throw new Error("permission-denied"); })).toBe(false);
  });
  it("writes only the two fields the rules allow, and never throws", async () => {
    const write = vi.fn(async () => {});
    await markTourSeenOnAccount(write);
    expect(write).toHaveBeenCalledWith({ data: "tour-2", updatedAt: expect.any(Number) });
    await expect(markTourSeenOnAccount(async () => { throw new Error("offline"); })).resolves.toBeUndefined();
  });
});

it("remembers the guides finished, once each, and reads a spoiled list as none", () => {
  const s = memory();
  markGuideDone("shipping", s);
  expect(markGuideDone("shipping", s)).toEqual(["shipping"]);
  expect(guidesDone(s)).toEqual(["shipping"]);
  expect(guidesDone({ getItem: () => "{oops" })).toEqual([]);
  expect(guidesDone(broken)).toEqual([]);
});
