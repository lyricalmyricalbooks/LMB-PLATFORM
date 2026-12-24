// The product list link (Marketing › Channels): Google's shape, with photos every place can read.
import { describe, expect, it } from "vitest";
import { listItems, listPhoto, merchantFeedItems, merchantFeedXml, productListXml, socialFeedCsv } from "./merchantFeed.mjs";

const own = (name: string) => `https://firebasestorage.googleapis.com/v0/b/shops-files/o/shops%2Fpress-a%2Fproducts%2F${name}?alt=media&token=t`;
const books: any[] = [
  { id: "a", title: "Mug", kind: "other", description: "A mug.", retailPrice: 20, photos: [{ url: own("1-Mug-3200w.webp"), srcset: [480, 1600, 2400, 3200].map((w) => ({ url: own(`1-Mug-${w}w.webp`), w })) }, { url: own("2-Back-1200w.webp") }] },
  { id: "b", title: "Print", kind: "art", description: "A print.", retailPrice: 30, photos: [{ url: "https://img.test/print.jpg" }] },
];
const now = new Date("2026-12-24T16:00:00Z");

describe("the product list", () => {
  const { items } = merchantFeedItems("https://shop.test", books, { shopName: "Fern", now, aiWrote: (_b, field) => field === "title" });
  const listed = listItems("https://shop.test/", items, books);

  it("names each own photo's JPG twin, from the smallest copy that is still large", () => {
    expect(listed[0].image).toBe("https://shop.test/product-photo/press-a/1-Mug-1600w.jpg");
    expect(listed[0].additionalImages).toEqual(["https://shop.test/product-photo/press-a/2-Back-1200w.jpg"]);
    expect(listed[1].image).toBe("https://img.test/print.jpg");
  });

  it("leaves a photo that isn't the shop's own WebP copy alone", () => {
    for (const url of ["https://img.test/a.webp", own("a.png"), own("..%2Fsecret.webp"), ""]) expect(listPhoto("https://shop.test", url)).toBe(url);
  });

  it("gives other places a plain title, where Google's own file marks AI words its own way", () => {
    expect(merchantFeedXml("https://shop.test", items)).toContain("<g:structured_title>");
    const xml = productListXml("https://shop.test", listed, { shopName: "Fern" });
    expect(xml).toContain("<title>Mug</title>");
    expect(xml).not.toContain("structured_title");
    expect(socialFeedCsv(listed)).toContain("/product-photo/press-a/1-Mug-1600w.jpg");
  });

  it("keeps the ids of Google's file, which the ad codes send too", () => {
    expect(listed.map((i) => i.id)).toEqual(items.map((i) => i.id));
  });
});
