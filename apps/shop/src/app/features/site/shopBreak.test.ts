import { describe, expect, it } from "vitest";
import { SHOP_BREAK_WORDS, shopBreakWords, shopPauseOf } from "./shopBreak";

const now = Date.parse("2026-12-24T12:00:00Z");
describe("a break the owner asked for", () => {
  it("says the day it opens and the owner's own line", () => {
    const pause = shopPauseOf({ access: "paused", pause: { backOn: "2027-02-24T15:00:00Z", message: " We're away printing. " } });
    expect(shopBreakWords("paused", pause, now)).toMatchObject({ title: "Back on February 24, 2027", message: "We're away printing." });
  });
  it("keeps plain words without a line, and drops a day that has passed", () => {
    expect(shopBreakWords("paused", { backOn: "2026-12-30T15:00:00Z", message: "" }, now)).toMatchObject({ title: "Back on December 30", message: "We're taking a short break and can't take orders until then." });
    expect(shopBreakWords("paused", { backOn: "2026-12-01T15:00:00Z", message: "" }, now)).toEqual(SHOP_BREAK_WORDS.paused);
    expect(shopBreakWords("paused", null, now)).toEqual(SHOP_BREAK_WORDS.paused);
  });
  it("never puts a break's words on a closed shop, and reads only plain text", () => {
    expect(shopBreakWords("closed", { backOn: "2027-02-24T15:00:00Z", message: "Hi" }, now)).toEqual(SHOP_BREAK_WORDS.closed);
    expect(shopPauseOf({ pause: { backOn: 5, message: { a: 1 } } })).toEqual({ backOn: "", message: "" });
    expect(shopPauseOf({ access: "paused" })).toBeNull();
  });
});
