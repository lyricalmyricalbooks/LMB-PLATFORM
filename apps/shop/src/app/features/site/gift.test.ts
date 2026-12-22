import { describe, expect, it } from "vitest";
import { giftBoxOn, giftFields } from "./gift";

describe("this is a gift", () => {
  it("is off until the shop switches it on", () => {
    expect(giftBoxOn({})).toBe(false);
    expect(giftBoxOn({ showGiftOption: true })).toBe(true);
  });
  it("adds nothing unless the box is on and ticked", () => {
    expect(giftFields(false, true, "Hi")).toEqual({});
    expect(giftFields(true, false, "Hi")).toEqual({});
  });
  it("keeps the message trimmed and capped, and leaves a blank one out", () => {
    expect(giftFields(true, true, "   ")).toEqual({ gift: true });
    expect(giftFields(true, true, "  Happy birthday  ")).toEqual({ gift: true, giftMessage: "Happy birthday" });
    expect(giftFields(true, true, "a".repeat(900)).giftMessage).toHaveLength(500);
  });
});
