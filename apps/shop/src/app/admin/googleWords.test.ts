import { describe, expect, it } from "vitest";
import { searchCheck } from "../../shared/searchCheck";
import { canWrite, sameTitleAs, wordsPage, wordsPatch } from "./googleWords";

const shop = {
  books: [
    { id: "mug", slug: "moss-mug", title: "Moss mug", status: "published", description: "<p>A stoneware mug thrown by hand in our studio, glazed in moss green and fired twice for every day.</p>", photos: [{ url: "x", altText: "A moss green mug on a table" }] },
    { id: "bowl", slug: "bowl", title: "Bowl", metaTitle: "Stoneware bowl", metaDescription: "Short.", status: "published", photos: [] },
  ],
  pages: [{ id: "about", slug: "about", title: "About us", status: "published", body: "<p>Two potters and a kiln by the harbour, making everything here a small batch at a time.</p>" }],
};
const site = { name: "Harbour Clay", host: "shop.example", products: "products" };
const items = searchCheck(shop.books, shop.pages).items;
const page = (id: string) => wordsPage(items.find((i) => i.id === id)!, shop, site)!;

describe("writing Google's words from Marketing › Search", () => {
  it("offers the pages whose words need work, not one that only needs a photo", () => {
    expect(items.filter(canWrite).map((i) => i.id).sort()).toEqual(["about", "bowl", "mug"]);
    expect(canWrite({ ...items[0], problems: [{ id: "noPhoto", level: "fix", text: "" }] })).toBe(false);
    expect(canWrite({ ...items[0], kind: "collection" })).toBe(false);
  });
  it("starts from what is saved, with the page's own words beside it", () => {
    expect(page("bowl")).toMatchObject({ saved: { title: "Stoneware bowl", description: "Short." }, url: "shop.example › products › bowl" });
    expect(page("mug").saved).toEqual({ title: "", description: "" });
    expect(page("mug").shown.title).toContain("Moss mug");
    expect(page("mug").ready.description).toContain("stoneware mug");
    expect(page("about")).toMatchObject({ url: "shop.example › page › about", shown: { title: "About us" } });
    expect(page("about").about).toContain("Two potters");
  });
  it("names another page with the same title, never the page itself", () => {
    expect(sameTitleAs(page("mug"), "stoneware BOWL", shop)).toBe("Bowl");
    expect(sameTitleAs(page("bowl"), "Stoneware bowl", shop)).toBe("");
    expect(sameTitleAs(page("mug"), "About us", shop)).toBe("About us");
  });
  it("saves a product's title and a page's title under their own names", () => {
    expect(wordsPatch(page("mug").item, { title: "A", description: "B" })).toEqual({ metaTitle: "A", metaDescription: "B" });
    expect(wordsPatch(page("about").item, { title: "A", description: "B" })).toEqual({ seoTitle: "A", metaDescription: "B" });
  });
});
