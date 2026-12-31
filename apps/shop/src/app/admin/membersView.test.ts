import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { blankPlanForm, copyPlan, nextText, planFormOf, planFromForm, planPriceFromText, stateBadge, trialFromText } from "./membersView";

const money = (minor: number) => `$${(minor / 100).toFixed(2)}`;

// The words leave the year out while it is this year, so these tests stand in one.
beforeAll(() => { vi.useFakeTimers({ now: new Date("2026-12-01T12:00:00Z"), toFake: ["Date"] }); });
afterAll(() => { vi.useRealTimers(); });

describe("Members page words", () => {
  test("every state has a badge", () => {
    expect(stateBadge("pastDue")).toEqual({ label: "Payment failed", tone: "danger" });
    expect(stateBadge("trial").label).toBe("Free trial");
    expect(stateBadge("pending").label).toBe("Not paid yet");
  });
  test("what happens next", () => {
    expect(nextText({ state: "active", periodEnd: "2026-12-18T12:00:00Z", trialEnd: "", endedAt: "" })).toBe("Next payment Dec 18");
    expect(nextText({ state: "ending", periodEnd: "2026-12-18T12:00:00Z", trialEnd: "", endedAt: "" })).toContain("no more payments");
    expect(nextText({ state: "trial", periodEnd: "", trialEnd: "2026-12-02T12:00:00Z", endedAt: "" })).toBe("Trial ends Dec 2, first payment then");
  });
  test("prices and trials typed by the owner", () => {
    expect(planPriceFromText("$15", money)).toEqual({ minor: 1500 });
    expect(planPriceFromText("1,250.50", money)).toEqual({ minor: 125050 });
    expect(planPriceFromText("1", money)).toEqual({ problem: "Enter a price from $2.00 to $5000.00." });
    expect(planPriceFromText("abc", money)).toHaveProperty("problem");
    expect(trialFromText("")).toEqual({ days: 0 });
    expect(trialFromText("61")).toHaveProperty("problem");
  });
  test("a copied plan is a new one with the same terms, on show", () => {
    const plan = { name: "Friends", description: "Hello", perks: ["A"], interval: "year" as const, priceMinor: 9000, trialDays: 7, hidden: true, memberPercent: 15 };
    expect(planFromForm(copyPlan(plan), money)).toMatchObject({ plan: { ...plan, name: "Friends copy", hidden: false } });
  });
  test("the form round-trips a plan", () => {
    const plan = { name: "Friends", description: "Hello", perks: ["A", "B"], interval: "year" as const, priceMinor: 9000, trialDays: 7, hidden: false, memberPercent: 15 };
    expect(planFromForm(planFormOf(plan), money)).toEqual({ plan: { ...plan, box: null } });
    expect(planFromForm(blankPlanForm(), money)).toEqual({ problem: "Give the plan a name.", field: "name" });
    expect(planFromForm({ ...blankPlanForm(), name: "X", price: "15", perks: " one \n\n two " }, money)).toMatchObject({ plan: { perks: ["one", "two"], trialDays: 0, priceMinor: 1500, memberPercent: 0 } });
    expect(planFromForm({ ...blankPlanForm(), name: "X", price: "15", percent: "10 %" }, money)).toMatchObject({ plan: { memberPercent: 10 } });
    for (const percent of ["51", "7.5", "-3", "lots"]) expect(planFromForm({ ...blankPlanForm(), name: "X", price: "15", percent }, money)).toMatchObject({ field: "percent" });
  });
  test("a box plan's rows: empty rows are left out, and the box goes back as it came (M3a)", () => {
    const plan = { name: "Club", description: "", perks: [], interval: "month" as const, priceMinor: 2500, trialDays: 0, hidden: false, memberPercent: 0, box: { items: [{ bookId: "b1", quantity: 2 }, { bookId: "b2", variantId: "hc", quantity: 1 }], cutoffDay: 20 } };
    expect(planFromForm(planFormOf(plan), money)).toEqual({ plan });
    const form = { ...blankPlanForm(), name: "Club", price: "25", boxOn: true };
    expect(planFromForm(form, money)).toMatchObject({ field: "box" });
    expect(planFromForm({ ...form, boxRows: [{ bookId: "b1", variantId: "", quantity: "" }, { bookId: "", variantId: "", quantity: "1" }] }, money)).toMatchObject({ plan: { box: { items: [{ bookId: "b1", quantity: 1 }], cutoffDay: 15 } } });
    expect(planFromForm({ ...form, cutoff: "31", boxRows: [{ bookId: "b1", variantId: "", quantity: "1" }] }, money)).toMatchObject({ field: "box" });
  });
});
