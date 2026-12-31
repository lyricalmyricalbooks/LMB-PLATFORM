// Donations & tips (beta): the admin page's amount box, suggested amounts and the blocked-tries line.
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { AdminGift } from "./givingApi";
import { amountFromText, blankReward, blockedLine, giftMonths, honourText, rewardLine, rewardRowsOf, rewardsFromRows, shipToText, updateBusy, updateState, withAmount } from "./givingView";

const money = (minor: number) => `$${(minor / 100).toFixed(2)}`;

// The words leave the year out while it is this year, so these tests stand in one.
beforeAll(() => { vi.useFakeTimers({ now: new Date("2026-12-01T12:00:00Z"), toFake: ["Date"] }); });
afterAll(() => { vi.useRealTimers(); });

describe("typing an amount", () => {
  test("dollars become cents, with or without a sign", () => {
    expect(amountFromText("25", money)).toEqual({ minor: 2500 });
    expect(amountFromText(" $12.50 ", money)).toEqual({ minor: 1250 });
    expect(amountFromText("1,000", money)).toEqual({ minor: 100000 });
  });
  test("below the lowest gift, above the highest or not a number is said plainly", () => {
    expect(amountFromText("2", money)).toEqual({ problem: "The lowest gift is $5.00." });
    expect(amountFromText("20000", money)).toEqual({ problem: "The highest gift is $10000.00." });
    expect(amountFromText("ten", money)).toEqual({ problem: "Type an amount, like 25 or 12.50." });
  });
});

describe("the suggested amounts", () => {
  test("stay unique, smallest first, six at most", () => {
    expect(withAmount([1000, 5000], 2500)).toEqual([1000, 2500, 5000]);
    expect(withAmount([1000], 1000)).toEqual({ problem: "That amount is already on the list." });
    expect(withAmount([500, 1000, 1500, 2000, 2500, 3000], 4000)).toEqual({ problem: "Up to 6 amounts. Remove one first." });
  });
});

describe("words on the page", () => {
  test("the honour line and the blocked tries", () => {
    expect(honourText({ honour: { kind: "memory", name: "Grace" } })).toBe("In memory of Grace");
    expect(honourText({ honour: null })).toBe("");
    expect(blockedLine({ tooSmall: 0, tooMany: 0, bot: 0, total: 0 })).toBe("Nothing suspicious in the last 30 days.");
    expect(blockedLine({ tooSmall: 2, tooMany: 0, bot: 5, total: 7 })).toBe("2 under the lowest gift, 5 from bots, in the last 30 days.");
  });
});

describe("fundraisers on the admin page", () => {
  test("the goal box takes dollars and keeps to the limits", async () => {
    const { goalFromText } = await import("./givingView");
    expect(goalFromText("3000")).toEqual({ minor: 300000 });
    expect(goalFromText("$1,500.50")).toEqual({ minor: 150050 });
    expect(goalFromText("99")).toHaveProperty("problem");
    expect(goalFromText("lots")).toHaveProperty("problem");
    expect(goalFromText("2000000")).toHaveProperty("problem");
  });
  test("the words under the bar", async () => {
    const { fundraiserLines } = await import("./givingView");
    const f = { raisedMinor: 187500, goalMinor: 300000, endsOn: "2026-11-20", state: "live" as const };
    expect(fundraiserLines(f, money, "2026-11-18")).toEqual({ raised: "$1875.00 of $3000.00", percent: "62% of the goal", when: "3 days left" });
    expect(fundraiserLines({ ...f, endsOn: "2026-11-18" }, money, "2026-11-18").when).toBe("Last day today");
    expect(fundraiserLines({ ...f, state: "ended" }, money, "2026-11-18").when).toBe("Ended");
    expect(fundraiserLines({ ...f, state: "draft" }, money, "2026-11-18").when).toMatch(/^Would run to /);
  });
});

describe("thank-you rewards in the drawer (G2b)", () => {
  const money = (m: number) => `$${(m / 100).toFixed(2)}`;
  test("rows go to the server cleaned; blank rows are dropped; problems name their row", () => {
    const rows = [{ ...blankReward(), title: " Print ", from: "$50", limit: "25", ships: true }, blankReward(), { ...blankReward(), id: "rw1", title: "Card", from: "10", taken: 3 }];
    expect(rewardsFromRows(rows)).toEqual({ rewards: [
      { title: "Print", description: "", minMinor: 5000, limit: 25, ships: true, when: "" },
      { id: "rw1", title: "Card", description: "", minMinor: 1000, limit: 0, ships: false, when: "" },
    ] });
    expect(rewardsFromRows([{ ...blankReward(), title: "Print", from: "4" }])).toMatchObject({ row: 0 });
    expect(rewardsFromRows([blankReward(), { ...blankReward(), title: "x", from: "10" }])).toMatchObject({ row: 1 });
    expect(rewardsFromRows([{ ...blankReward(), title: "Card", from: "10", limit: "2", taken: 3 }])).toMatchObject({ problem: expect.stringContaining("at least 3") });
    expect(rewardsFromRows([{ ...blankReward(), title: "Card", from: "10", limit: "two" }])).toMatchObject({ row: 0 });
  });
  test("stored rewards come back as rows, and read in a line", () => {
    const r = { id: "rw1", title: "Card", description: "", minMinor: 1250, limit: 0, ships: false, when: "", taken: 1 };
    expect(rewardRowsOf([r])[0]).toMatchObject({ from: "12.5", limit: "", taken: 1 });
    expect(rewardLine(r, money)).toBe("From $12.50 · 1 chosen");
    expect(rewardLine({ ...r, limit: 25, taken: 21 }, money)).toBe("From $12.50 · 21 of 25 chosen");
    expect(shipToText({ name: "Ada", street: "1 Main St", street2: "", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" })).toBe("Ada, 1 Main St, Toronto, ON M6G 3H1, CA");
  });
});

describe("updates to supporters (G2c)", () => {
  const u = { status: "sent" as const, audience: 30, sent: 30, failed: 0, createdAt: "2026-11-12T15:00:00Z", finishedAt: "2026-11-12T15:20:00Z" };
  test("each state reads in plain words", () => {
    expect(updateState(u)).toEqual({ tone: "success", badge: "Sent", line: "Sent to 30 people on Nov 12." });
    expect(updateState({ ...u, sent: 29, failed: 1 }).line).toBe("Sent to 29 people on Nov 12. 1 address didn't take it.");
    expect(updateState({ ...u, status: "queued", sent: 0 })).toMatchObject({ badge: "Sending", line: "Going to 30 people in the next 15 minutes or so." });
    expect(updateState({ ...u, status: "sending", sent: 12 }).line).toBe("Sent to 12 of 30 so far.");
    expect(updateState({ ...u, status: "paused", sent: 12 })).toMatchObject({ tone: "warning", badge: "Paused" });
    expect(updateState({ ...u, status: "cancelled", sent: 1 }).line).toBe("Stopped after 1 person.");
  });
  test("a new update waits while one is going out or paused", () => {
    expect(updateBusy(undefined)).toBe(false);
    expect(updateBusy({ status: "sent" })).toBe(false);
    expect(updateBusy({ status: "cancelled" })).toBe(false);
    expect(["queued", "sending", "paused"].every((status) => updateBusy({ status: status as "queued" }))).toBe(true);
  });
});

describe("what was given month by month", () => {
  const now = new Date("2027-01-20T12:00:00Z");
  const gift = (paidAt: string, amountMinor: number) => ({ paidAt, createdAt: paidAt, amountMinor }) as AdminGift;
  test("six months across New Year, this one marked", () => {
    const bars = giftMonths([gift("2027-01-02T00:00:00Z", 1000), gift("2026-12-31T00:00:00Z", 2500), gift("2026-12-01T00:00:00Z", 500), gift("2026-05-01T00:00:00Z", 900)], 4, money, now);
    expect(bars.map((b) => [b.axis, b.value])).toEqual([["Aug", 0], ["Sep", 0], ["Oct", 0], ["Nov", 0], ["Dec", 3000], ["Jan", 1000]]);
    expect(bars.at(-1)).toMatchObject({ strong: true, tip: "January: $10.00" });
  });
  test("no bars from one month alone, or when only part of the gifts is on the page", () => {
    expect(giftMonths([gift("2027-01-02T00:00:00Z", 1000)], 1, money, now)).toEqual([]);
    expect(giftMonths([gift("2027-01-02T00:00:00Z", 1000), gift("2026-12-31T00:00:00Z", 2500)], 600, money, now)).toEqual([]);
  });
});
