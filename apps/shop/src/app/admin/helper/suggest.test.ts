// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
vi.mock("./data", () => ({ helperData: { who: () => "" } }));
vi.mock("../shopHelper", () => ({ shopActionsApi: { call: vi.fn() } }));
import { suggest } from "./suggest";

const shop = ["Fig leaf candle", "Cedar and smoke candle", "Speckled mug", "Café print"];
const texts = (typed: string, over = {}) => suggest(typed, shop, over).map((s) => s.text);

describe("what the owner may be about to ask", () => {
  it("starts with the sentences that begin that way", () => { expect(texts("what did i")[0]).toBe("What did I sell today?"); });
  it("knows other words for a job", () => {
    expect(texts("coupon")).toContain("Make a code for 10% off until Friday");
    expect(texts("instagram")).toContain("Write a post about ");
    expect(texts("i want to do a refund")).toContain("Refund order ");
  });
  it("finishes a product's name in the owner's own sentence", () => {
    expect(suggest("change the price of speck", shop)[0]).toEqual({ text: "change the price of Speckled mug ", ends: false });
    expect(texts("Put cafe")).toContain("Put Café print ");
  });
  it("a product alone brings what is usually asked of it", () => { expect(texts("fig")).toEqual(expect.arrayContaining(["How many are left of Fig leaf candle?", "Change the price of Fig leaf candle to "])); });
  it("leaves out what is switched off, and bookings where there are none", () => {
    expect(texts("newsletter", { off: ["newsletter"] })).not.toContain("Write a newsletter about ");
    expect(texts("booked")).toEqual([]);
    expect(texts("booked", { bookings: true })).toEqual(["What’s booked this week?"]);
  });
  it("stays away for one letter, a long sentence or words it doesn't know", () => {
    for (const typed of ["w", "", "   ", "x".repeat(90), "zebra crossing"]) expect(suggest(typed, shop)).toEqual([]);
  });
  it("never shows more than five, nor what is typed already", () => {
    for (const typed of ["what", "make", "ma", "show", "price", "candle"]) expect(suggest(typed, shop).length).toBeLessThanOrEqual(5);
    expect(texts("Plan a sale")).not.toContain("Plan a sale");
  });
  it("calls instant only what is answered without the AI", () => {
    const all = ["what", "how", "show", "plan", "which", "run"].flatMap((t) => suggest(t, shop));
    expect(all.find((s) => s.text === "What did I sell today?")?.quick).toBe(true);
    expect(all.find((s) => s.text === "Show me my best customers")?.quick).toBeUndefined();
    expect(suggest("on sale", shop).find((s) => s.text === "What’s on sale?")?.quick).toBe(true);
    expect(suggest("sold out", shop).find((s) => s.text === "What’s sold out?")?.quick).toBe(true);
    expect(suggest("link page", shop).find((s) => s.text === "How’s my link page doing?")?.quick).toBe(true);
    expect(suggest("weekend sale", shop).find((s) => s.text === "Run the weekend sale prep")?.quick).toBe(true);
    expect(suggest("holiday", shop).find((s) => s.text === "Run the holiday check")?.quick).toBe(true);
  });
});
