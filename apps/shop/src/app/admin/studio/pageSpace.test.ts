import { describe, expect, it } from "vitest";
import { applySpace, currentSpace, SPACES } from "./pageSpace";

describe("Look › Space", () => {
  it("starts off, and each choice reads back as itself", () => {
    expect(currentSpace({})).toBe("");
    for (const s of SPACES) expect(currentSpace(applySpace({ backgroundColor: "#fff" }, s.id))).toBe(s.id);
  });
  it("says own when a space was set by hand, and Off takes the grid off", () => {
    const calm = applySpace({}, "calm");
    expect(currentSpace({ ...calm, pageGridRow: 90 })).toBe("own");
    expect(applySpace(calm, "").pageGrid).toBeUndefined();
  });
  it("reaches every page, so no page keeps an older space of its own", () => {
    expect(applySpace({ storefront: { pageGridGap: 2 } }, "airy").storefront?.pageGridGap).toBeUndefined();
  });
});
