import { describe, expect, it } from "vitest";
import { cleanRedirects, findRedirect, withProductMove } from "./redirects";

describe("a live product changes address (sizes and colours plan step 14)", () => {
  it("sends the old address to the new one", () => {
    const list = withProductMove([], "/products/linen-shirt", "/products/linen-work-shirt");
    expect(list).toEqual([{ from: "/products/linen-shirt", to: "/products/linen-work-shirt" }]);
    expect(findRedirect(cleanRedirects(list), "/products/linen-shirt")).toBe("/products/linen-work-shirt");
  });
  it("points older redirects straight at the new address and frees the new address", () => {
    const list = withProductMove(
      [{ from: "/old-shop/shirt", to: "/products/linen-shirt" }, { from: "/products/linen-work-shirt", to: "/products/other" }, { from: "/a", to: "/b" }],
      "/products/linen-shirt", "/products/linen-work-shirt");
    expect(cleanRedirects(list)).toEqual([
      { from: "/old-shop/shirt", to: "/products/linen-work-shirt" },
      { from: "/a", to: "/b" },
      { from: "/products/linen-shirt", to: "/products/linen-work-shirt" },
    ]);
  });
  it("moving back and forth never loops", () => {
    const there = withProductMove([], "/products/a", "/products/b");
    const back = withProductMove(there, "/products/b", "/products/a");
    expect(cleanRedirects(back)).toEqual([{ from: "/products/b", to: "/products/a" }]);
  });
  it("leaves the list alone when nothing moved", () => {
    const list = [{ from: "/a", to: "/b" }];
    expect(withProductMove(list, "/products/a", "/products/a")).toBe(list);
    expect(withProductMove(list, "", "/products/a")).toBe(list);
  });
});
