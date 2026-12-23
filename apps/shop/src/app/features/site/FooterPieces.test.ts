import { describe, expect, it } from "vitest";
import { footerHourRows, footerHoursOn } from "./FooterPieces";

describe("opening hours in the footer", () => {
  it("reads one line each, with the times after a bar", () => {
    expect(footerHourRows("Mon to Fri | 10 to 6\n\n  Sat | 11 to 4 \nClosed on holidays")).toEqual([
      { days: "Mon to Fri", times: "10 to 6" }, { days: "Sat", times: "11 to 4" }, { days: "Closed on holidays", times: "" },
    ]);
  });
  it("shows only when switched on and written", () => {
    expect(footerHoursOn({ showFooterHours: true, copy: {} })).toBe(false);
    expect(footerHoursOn({ copy: { footerHours: "Mon | 9 to 5" } })).toBe(false);
    expect(footerHoursOn({ showFooterHours: true, copy: { footerHours: "Mon | 9 to 5" } })).toBe(true);
  });
});
