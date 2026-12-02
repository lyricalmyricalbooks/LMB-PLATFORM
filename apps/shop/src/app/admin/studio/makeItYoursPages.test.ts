import { describe, expect, it } from "vitest";
import { stillSample } from "./makeItYours";

describe("Make it yours lists the starter's draft pages", () => {
  it("names each in-menu draft and opens Pages", () => {
    const pages = [
      { slug: "about", title: "About", status: "published", showInNav: true },
      { slug: "contact", title: "Contact", status: "draft", showInNav: true, sample: true },
      { slug: "shipping", title: "Shipping & returns", status: "draft", showInNav: false },
    ];
    const items = stillSample({ logoUrl: "x.png" }, () => undefined, 6, pages);
    expect(items.map((i) => i.title)).toEqual(["Contact page"]);
    expect(items[0].go).toEqual({ kind: "tab", tab: "pages" });
    expect(items[0].detail).toMatch(/publish it to add it to your menu/);
  });
});
