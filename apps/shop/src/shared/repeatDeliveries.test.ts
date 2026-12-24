import { describe, expect, it } from "vitest";
import { catchUpDay, cleanRepeatOffer, isDay, isRepeatEvery, monthlyMinor, nextRepeatDay, plusDays, repeatOfferOf, repeatShort, repeatUnitPrice, repeatWords } from "./repeatDeliveries";

describe("what a product offers", () => {
  it("keeps real rhythms, shortest first, and a saving within bounds", () => {
    expect(cleanRepeatOffer({ enabled: true, every: ["3m", "2w", "2w", "0w", "53w", "13m", 4, "1m"], percentOff: 99.6 })).toEqual({ enabled: true, every: ["2w", "1m", "3m"], percentOff: 50 });
    expect(cleanRepeatOffer({ enabled: true, every: [] }).enabled).toBe(false);
    expect(cleanRepeatOffer(null)).toEqual({ enabled: false, every: [], percentOff: 0 });
    expect(isRepeatEvery("26w")).toBe(true);
    expect(isRepeatEvery("27w")).toBe(false);
  });
  it("is never offered on a download, a gift card, a chosen price or something not out yet", () => {
    const repeat = { enabled: true, every: ["1m"], percentOff: 10 };
    expect(repeatOfferOf({ repeat })?.every).toEqual(["1m"]);
    expect(repeatOfferOf({ repeat }, true)).toBeNull();
    expect(repeatOfferOf({ repeat, payWhatYouWant: true })).toBeNull();
    expect(repeatOfferOf({ repeat: { ...repeat, enabled: false } })).toBeNull();
    expect(repeatOfferOf(undefined)).toBeNull();
  });
  it("takes the saving off in whole cents", () => {
    expect(repeatUnitPrice(18, 10)).toBe(16.2);
    expect(repeatUnitPrice(0.99, 15)).toBe(0.84);
    expect(repeatUnitPrice(12, 0)).toBe(12);
    expect(repeatUnitPrice(-1, 10)).toBeNaN();
  });
});

describe("delivery days", () => {
  it("keeps the day of the month, and comes back to the 31st after a short month", () => {
    expect(nextRepeatDay("2027-01-31", "1m", 31)).toBe("2027-02-28");
    expect(nextRepeatDay("2027-02-28", "1m", 31)).toBe("2027-03-31");
    expect(nextRepeatDay("2026-11-30", "3m", 30)).toBe("2027-02-28");
    expect(nextRepeatDay("2026-12-24", "2w")).toBe("2027-01-07");
  });
  it("catches up without losing the rhythm", () => {
    expect(catchUpDay("2026-10-05", "2w", 5, "2026-12-24")).toBe("2026-12-28");
    expect(catchUpDay("2027-01-05", "1m", 5, "2026-12-24")).toBe("2027-01-05");
  });
  it("knows a real day", () => {
    expect(isDay("2027-02-29")).toBe(false);
    expect(isDay("2028-02-29")).toBe(true);
    expect(plusDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

it("says how often in both languages, and what it brings in a month", () => {
  expect(repeatWords("1m")).toBe("Every month");
  expect(repeatWords("2w")).toBe("Every 2 weeks");
  expect(repeatWords("2w", true)).toBe("Toutes les 2 semaines");
  expect(repeatShort("1m")).toBe("Month");
  expect(repeatWords("nope")).toBe("");
  expect(monthlyMinor(1000, "1m")).toBe(1000);
  expect(monthlyMinor(1000, "2w")).toBe(2167);
  expect(monthlyMinor(900, "3m")).toBe(300);
});
