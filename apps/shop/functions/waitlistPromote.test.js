import { describe, it, expect } from "vitest";
const { claimWaitlistSpot } = require("./waitlistPromote");

function makeDb(slots, waitlist) {
  const sMap = new Map(Object.entries(slots));
  const wMap = new Map(Object.entries(waitlist));
  const getMap = (col) => (col === "booking-slots" ? sMap : wMap);
  return {
    collection: (name) => ({
      doc: (id) => ({
        _col: name,
        _id: id,
        async get() {
          const val = getMap(name).get(id);
          return { exists: val !== undefined, data: () => val };
        },
      }),
    }),
    async runTransaction(fn) {
      const tx = {
        get: (ref) => ref.get(),
        update: (ref, patch) => {
          const m = getMap(ref._col);
          m.set(ref._id, { ...m.get(ref._id), ...patch });
        },
      };
      return fn(tx);
    },
  };
}

describe("waitlistPromote", () => {
  it("claims an offered spot once and rejects concurrent/expired second claims", async () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const db = makeDb(
      { slot1: { status: "open" } },
      { w1: { status: "offered", offeredSlotId: "slot1", claimExpiresAt: "2026-12-06T12:30:00Z" } },
    );

    const ok = await claimWaitlistSpot(db, { slotId: "slot1", entryId: "w1", nowMs: now });
    expect(ok.claimed).toBe(true);

    await expect(claimWaitlistSpot(db, { slotId: "slot1", entryId: "w1", nowMs: now + 1000 })).rejects.toThrow(
      /already been claimed/,
    );
  });
});
