import { describe, expect, it } from "vitest";
const { giftOf } = require("./giftNote");
const { orderNoteHtml } = require("./orderNoteLine");

describe("gift orders on the server", () => {
  it("keeps only a real tick, with a capped message", () => {
    expect(giftOf({ giftMessage: "Hi" })).toEqual({});
    expect(giftOf({ gift: "yes" })).toEqual({});
    expect(giftOf({ gift: true, giftMessage: {} })).toEqual({ gift: true });
    expect(giftOf({ gift: true, giftMessage: "a".repeat(900) }).giftMessage).toHaveLength(500);
  });
  it("tells the shop in its order email, safely", () => {
    const html = orderNoteHtml({ gift: true, giftMessage: "<b>Love</b>" });
    expect(html).toContain("This order is a gift");
    expect(html).toContain("&lt;b&gt;Love&lt;/b&gt;");
    expect(orderNoteHtml({})).toBe("");
  });
});
