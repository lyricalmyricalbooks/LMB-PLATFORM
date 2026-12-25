import { describe, expect, it } from "vitest";
import { giftCardNudges, giftCardTotals } from "./giftCardBoard";

const today = "2026-12-10";
const card = (id: string, more: any = {}) => ({ id, initialMinor: 5000, balanceMinor: 5000, source: "order", createdAt: "2026-12-05T15:00:00Z", ...more });

describe("the gift card board", () => {
  it("adds up what is left, spent and stopped, without test cards", () => {
    expect(giftCardTotals([
      card("a"), card("b", { balanceMinor: 1000, source: "manual" }), card("c", { balanceMinor: 0, source: "import" }),
      card("d", { enabled: false, balanceMinor: 2000 }), card("e", { expiresOn: "2026-12-01" }), card("t", { isTest: true }),
    ], today)).toEqual({ left: 6000, open: 2, spent: 12000, ended: 7000, bought: 15000, given: 5000, brought: 5000 });
  });
  it("puts an email that failed first, then the soonest to end, then the unused with most on them", () => {
    expect(giftCardNudges([
      card("new"), card("old", { createdAt: "2026-09-01T15:00:00Z" }), card("month", { createdAt: "2026-11-05T15:00:00Z", balanceMinor: 9000, initialMinor: 9000 }),
      card("used", { createdAt: "2026-09-01T15:00:00Z", balanceMinor: 100 }), card("later", { expiresOn: "2027-01-02" }), card("soon", { expiresOn: "2026-12-20" }),
      card("failed", { sendOn: "2026-12-09", sendError: "x" }), card("waiting", { sendOn: "2027-02-01", createdAt: "2026-09-01T15:00:00Z" }), card("off", { enabled: false, createdAt: "2026-09-01T15:00:00Z" }),
    ], today)).toEqual([
      { id: "failed", why: "unsent", note: "Its email didn't go out" }, { id: "soon", why: "ending", note: "Ends Dec 20" }, { id: "later", why: "ending", note: "Ends Jan 2, 2027" },
      { id: "month", why: "unused", note: "Not used in a month" }, { id: "old", why: "unused", note: "Not used in 3 months" },
    ]);
  });
});
