// Gift cards sent on a later day: which days are allowed, and what the morning run sends.
import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
const { sendDayProblem, sendDueGiftCards } = createRequire(import.meta.url)("./giftCardSend");

const today = "2026-12-24";
describe("the day a gift card goes out", () => {
  it("is a real day after today, within a year, before the card expires", () => {
    expect(sendDayProblem("2026-12-25", { today })).toBe("");
    expect(sendDayProblem("2026-12-24", { today })).toMatch(/after today/);
    expect(sendDayProblem("2027-02-30", { today })).toMatch(/real date/);
    expect(sendDayProblem("soon", { today })).toMatch(/real date/);
    expect(sendDayProblem("2028-12-25", { today })).toMatch(/next year/);
    expect(sendDayProblem("2027-02-01", { today, expiresOn: "2027-01-31" })).toMatch(/expire before/);
  });
});

function fakeDb(cards) {
  const updates = {};
  const query = (rows) => ({
    where: (f, op, v) => query(rows.filter(([, c]) => typeof c[f] === "string" && (op === ">=" ? c[f] >= v : c[f] <= v))),
    limit: () => query(rows),
    get: async () => ({ docs: rows.map(([id, c]) => ({ id, data: () => c, ref: { update: async (u) => { updates[id] = u; } } })) }),
  });
  return { db: { collection: () => query(Object.entries(cards)) }, updates };
}

describe("the morning run", () => {
  it("sends what is due, skips cards that are off, spent or not due, and notes a failure without stopping", async () => {
    const card = (more) => ({ enabled: true, balanceMinor: 2500, recipientEmail: "a@example.com", ...more });
    const { db, updates } = fakeDb({
      due: card({ sendOn: today }), late: card({ sendOn: "2026-12-22" }), bad: card({ sendOn: today, recipientEmail: "bad@example.com" }),
      off: card({ sendOn: today, enabled: false }), spent: card({ sendOn: today, balanceMinor: 0 }), later: card({ sendOn: "2026-12-25" }),
      old: card({ sendOn: "2026-12-01" }), sentAlready: card({ sendOn: "" }), now: card({}),
    });
    const emailGiftCard = vi.fn(async (id) => { if (id === "bad") throw new Error("refused"); });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await sendDueGiftCards({ db, emailGiftCard, today })).toEqual({ sent: 2, failed: 1 });
    expect(emailGiftCard.mock.calls.map((c) => c[0])).toEqual(["due", "late", "bad"]);
    expect(updates).toEqual({ bad: { sendError: "refused" } });
  });
});
