import { describe, expect, it } from "vitest";
import { gapTitle, askedIds, needsYouItems, needTags, withBookkeeperQuestion } from "./needsYouList";

const empty = { bank: [], receipts: [], gaps: [], checks: [], noted: [], bills: [], currency: "CAD" };

describe("Needs you", () => {
  it("is empty when nothing waits", () => expect(needsYouItems(empty)).toEqual([]));
  it("gathers every kind, bills first, and leaves unsettled bank lines out", () => {
    const items = needsYouItems({ ...empty,
      bank: [{ id: "b1", bankId: "x", date: "2026-11-26", cents: 4236, currency: "CAD", name: "Stripe payout", account: "Chequing ••1234" },
        { id: "b2", bankId: "x", date: "2026-11-27", cents: -100, currency: "CAD", name: "Pending", account: "", pending: true }],
      receipts: [{ key: "k1", desc: "Print run", date: "2026-10-01", cat: "Printing", amount: 412.5, baseAmount: 412.5, currency: "CAD" } as any],
      gaps: [{ id: "g1", title: "No printing cost for Ink Maps", category: "Printing", detail: "", estimate: null }],
      bills: [{ kind: "bill", direction: "out", id: "bl1", who: "Paper Co", amount: 90, code: "CAD", dueDate: "2026-12-01", late: true, ref: "7" }],
    });
    expect(items.map((i) => i.kind)).toEqual(["bill", "bank", "receipt", "cost"]);
    expect(items[1].amount).toBe(42.36);
    expect(items[2].amount).toBe(-412.5);
    expect(items[0].detail).toContain("Was due");
    expect(needTags(items).map((t) => `${t.label} ${t.count}`)).toEqual(["Bank lines 1", "Receipts 1", "Costs 1", "Bills 1"]);
  });
  it("asks the bookkeeper once per row", () => {
    const once = withBookkeeperQuestion(null, { id: "gap:g1", title: "T", detail: "D" }, "2026-12-05");
    const twice = withBookkeeperQuestion(once, { id: "gap:g1", title: "T", detail: "D" }, "2026-12-06");
    expect(twice.bookkeeperQuestions).toHaveLength(1);
    expect([...askedIds(twice)]).toEqual(["gap:g1"]);
  });
});

import { ruleWordsFrom } from "./needsYouList";
describe("always file like this", () => {
  it("keeps the shop's words, not card numbers", () => {
    expect(ruleWordsFrom("CANVA* 02913-88112")).toBe("canva");
    expect(ruleWordsFrom("Canada Post 1234 Toronto")).toBe("canada post");
  });
});

describe("sales tax rows", () => {
  it("come first, under Tax, and can't be set aside", async () => {
    const { canSetAside } = await import("./needsYouList");
    const items = needsYouItems({ bank: [], receipts: [], gaps: [], checks: [], noted: [], bills: [], currency: "USD",
      salesTax: [{ id: "return:x", title: "Sales tax return, Nov 2026", detail: "Washington · due 2026-12-25", amount: -12.5 }] });
    expect(items[0]).toMatchObject({ id: "salestax:return:x", kind: "tax", amount: -12.5 });
    expect(canSetAside(items[0])).toBe(false);
  });

  it("calls a missing cost a printing cost only where things are printed", () => {
    expect(gapTitle("No printing cost recorded for Test Mug", false)).toBe("No cost to make recorded for Test Mug");
    expect(gapTitle("No printing cost recorded for Ink Maps", true)).toBe("No printing cost recorded for Ink Maps");
  });
});
