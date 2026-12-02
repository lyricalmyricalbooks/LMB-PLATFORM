import { describe, expect, it } from "vitest";
import { fillBannerText, generalBannerLine, generalBannerText, isPromise } from "./promises";

describe("no made-up promises", () => {
  it("spots amounts, times and delivery days", () => {
    for (const line of ["Free shipping over $75", "Order by 8 pm for the next morning", "Next delivery: Tomorrow, 7–10 am",
      "Ships in 24 hours", "Sent within three working days", "Arrives in 2–4 days", "Same-day pick-up", "Delivering to: All of Toronto"]) expect(isPromise(line), line).toBe(true);
    for (const line of ["Made in Montréal", "Repairs for life", "Free returns", "Handmade in small runs"])
      expect(isPromise(line), line).toBe(false);
  });

  it("keeps a free-shipping line's words and takes the amount from the shop", () => {
    expect(generalBannerLine("Free shipping on orders over $150")).toBe("Free shipping over {freeShippingOver}");
    expect(generalBannerLine("Free delivery: On boxes over $40")).toBe("Free delivery over {freeShippingOver}");
    expect(generalBannerLine("Free shipping over $75 and prepaid 30-day returns")).toBe("Free shipping over {freeShippingOver}");
    expect(generalBannerLine("Order by 8 pm for next-day delivery")).toBeNull();
    expect(generalBannerLine("Made in Montréal")).toBe("Made in Montréal");
  });

  it("turns a starter's banner into one a real shop can stand behind", () => {
    expect(generalBannerText("Next delivery: Tomorrow, 7–10 am  •  Order by 8 pm for the next morning  •  Free delivery: On boxes over $40  •  Delivering to: All of Toronto", "•"))
      .toBe("Free delivery over {freeShippingOver}");
    expect(generalBannerText("Free shipping over $150 ✦ Made in Montréal ✦ Repairs for life", "✦"))
      .toBe("Free shipping over {freeShippingOver}  ✦  Made in Montréal  ✦  Repairs for life");
    expect(generalBannerText("Order by 2 pm and it ships today", "·")).toBe("");
  });

  it("fills the amount on the storefront, and leaves the line out when the shop has no free-shipping rule", () => {
    const text = "Free shipping over {freeShippingOver}  ✦  Made in Montréal";
    expect(fillBannerText(text, "✦", "CA$80")).toBe("Free shipping over CA$80  ✦  Made in Montréal");
    expect(fillBannerText(text, "✦", null)).toBe("Made in Montréal");
    expect(fillBannerText("Free shipping over {freeShippingOver}", "", null)).toBe("");
    expect(fillBannerText("New every Friday", "·", null)).toBe("New every Friday");
  });
});

describe("a starter's sample banner", () => {
  it("shows only in the preview until the owner edits or keeps it", async () => {
    const { sampleBanner } = await import("../../components/sectionRender");
    expect(sampleBanner({ type: "MarqueeSection", sample: true })).toBe(true);
    expect(sampleBanner({ type: "MarqueeSection" })).toBe(false);
    expect(sampleBanner({ type: "RichTextSection", sample: true })).toBe(false);
  });
});
