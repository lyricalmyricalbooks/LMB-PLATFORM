import { describe, expect, it } from "vitest";
import { PRODUCT_SAMPLES, sampleCards, sampleProduct } from "./productSamples";
import { salePercentOff, showsSale, displayPrice } from "./displayPrice";
import { comingSoonActive } from "./comingSoon";
import { preorderActive } from "./preorder";
import { launchCountdown } from "../../../shared/launchDay";
import { saleCountdown } from "./saleCountdown";
import { bookAddOns, isGiftCardProduct } from "./promotions";
import { productOptions, variantPicks } from "../../../shared/productOptions";
import { soldOutCornerRoom } from "./SoldOutBadge";
import { takeSampleMessage } from "./previewSample";

const NOW = Date.now();
const plain = { id: "a", title: "Mug", retailPrice: 40, stockLevel: 8 };
const sized = { id: "b", title: "Shirt", stockLevel: 9, variants: [
  { id: "s-r", price: 30, stockLevel: 3, options: { Size: "S", Colour: "Red" } }, { id: "s-b", price: 30, stockLevel: 3, options: { Size: "S", Colour: "Blue" } },
  { id: "m-r", price: 32, stockLevel: 3, options: { Size: "M", Colour: "Red" } }, { id: "m-b", price: 32, stockLevel: 3, options: { Size: "M", Colour: "Blue" } }] };

describe("samples of what a product can look like", () => {
  it("never changes the product it is given", () => {
    for (const book of [plain, sized]) { const before = JSON.stringify(book); for (const s of PRODUCT_SAMPLES) { sampleProduct(book, s, NOW); sampleCards([book, plain], s, NOW); } expect(JSON.stringify(book)).toBe(before); }
  });
  it("is what its name says, by the shop's own rules", () => {
    const soon = { ...plain, comingSoon: true, isExample: true };
    for (const book of [plain, sized, soon]) {
      const out = sampleProduct(book, "soldOut", NOW);
      expect([out.stockLevel, comingSoonActive(out), out.isExample, (out.variants || []).every((v: any) => v.stockLevel === 0)]).toEqual([0, false, false, true]);
      const sale = sampleProduct(book, "sale", NOW);
      expect(showsSale(sale)).toBe(true);
      expect(salePercentOff(sale)).toBe(20);
      expect(displayPrice(sale)).toBe(displayPrice(book));
      expect(saleCountdown(sale.saleEndsAt, NOW, 72)).not.toBeNull();
      expect(sampleProduct(book, "lowStock", NOW).stockLevel).toBe(1);
      expect(preorderActive(sampleProduct(book, "preorder", NOW))).toBe(true);
      expect(launchCountdown(sampleProduct(book, "soon", NOW), NOW)?.days).toBe(2);
    }
  });
  it("a product without a price still shows a sale", () => expect(showsSale(sampleProduct({ id: "c" }, "sale", NOW))).toBe(true));
  it("sells out the last choice only", () => {
    expect(sampleProduct(sized, "choiceGone", NOW).variants.map((v: any) => v.stockLevel > 0)).toEqual([true, false, true, false]);
    const editions = { id: "d", variants: [{ id: "1", stockLevel: 0 }, { id: "2", stockLevel: 4 }] };
    expect(sampleProduct(editions, "choiceGone", NOW).variants.map((v: any) => v.stockLevel > 0)).toEqual([true, false]);
    expect(sampleProduct(plain, "choiceGone", NOW)).toBe(plain);
  });
  it("makes choices, extras, a gift card or a set for a product that has none", () => {
    const shirt: any = sampleProduct({ ...plain, kind: "clothing" }, "choices", NOW);
    expect(shirt.variants).toHaveLength(9);
    expect(shirt.variants.every((v: any) => variantPicks(v, productOptions(shirt)) && v.price === 40)).toBe(true);
    expect(shirt.variants.filter((v: any) => v.stockLevel === 0).map((v: any) => v.options.Size)).toEqual(["Large", "Large", "Large"]);
    expect(sampleProduct(plain, "choices", NOW).variants.map((v: any) => v.name)).toEqual(["Paperback", "Hardcover", "Signed copy"]);
    expect(bookAddOns(sampleProduct(plain, "addOns", NOW)).map(a => a.kind)).toEqual(["option", "text"]);
    expect(isGiftCardProduct(sampleProduct(plain, "giftCard", NOW))).toBe(true);
    expect(sampleProduct(plain, "boxSet", NOW, [plain, sized]).bundleItems).toEqual([{ bookId: "b", quantity: 1 }]);
  });
  it("shares cards when there are fewer than four products", () => {
    const [a, b]: any[] = sampleCards([plain, sized], "tags", NOW);
    expect([showsSale(a), a.stockLevel, !!a.createdAt, !!b.createdAt, preorderActive(b), b.stockLevel]).toEqual([true, 1, false, true, true, 20]);
  });
  it("puts one sample on the first card, and each tag on a card of its own", () => {
    const four = [plain, sized, plain, plain, plain];
    expect(sampleCards(four, "soldOut", NOW).map(b => b.stockLevel === 0)).toEqual([true, false, false, false, false]);
    const tags: any[] = sampleCards(four, "tags", NOW);
    expect([showsSale(tags[0]), Date.parse(tags[1].createdAt) === NOW, tags[2].stockLevel, preorderActive(tags[3]), tags[4] === plain]).toEqual([true, true, 1, true, true]);
    expect(sampleCards([], "tags", NOW)).toEqual([]);
  });
});

describe("an empty bag", () => {
  it("changes no product", () => {
    const book = { id: "a", price: 20, stockLevel: 3 };
    expect(sampleProduct(book, "emptyBag")).toBe(book);
    expect(sampleCards([book], "emptyBag")).toEqual([book]);
  });
});

describe("only the page inside the designer takes a sample", () => {
  const event = (win: any, source: any, origin = "https://shop.example") => ({ data: { type: "PRODUCT_SAMPLE", sample: "soldOut" }, source, origin }) as MessageEvent;
  const page = (search: string, framed = true) => { const parent = {}; const win: any = { location: { origin: "https://shop.example", search } }; win.parent = framed ? parent : win; return win; };
  it("leaves other messages alone", () => expect(takeSampleMessage({ data: { type: "THEME_UPDATE" } } as any, page("?preview=true"))).toBe(false));
  it("ignores it on the shop, in a tab of its own and from anyone else", async () => {
    const { sampleShown } = await import("./previewSample");
    for (const [win, source, origin] of [[page(""), "parent"], [page("?preview=true", false), "parent"], [page("?preview=true"), "other"], [page("?preview=true"), "parent", "https://else.example"]] as const) {
      takeSampleMessage(event(win, source === "parent" ? win.parent : {}, origin), win);
      await new Promise(r => setTimeout(r, 20));
      expect(sampleShown()).toBeNull();
    }
    const real = page("?preview=true");
    takeSampleMessage(event(real, real.parent), real);
    await expect.poll(sampleShown).toBe("soldOut");
    takeSampleMessage({ ...event(real, real.parent), data: { type: "PRODUCT_SAMPLE", sample: null } } as any, real);
    expect(sampleShown()).toBeNull();
  });
});

describe("a card's own tags", () => {
  it("start under a sold-out badge in the same corner, and only then", () => {
    expect(soldOutCornerRoom({ soldOutBadgeStyle: "pill" })).toBeGreaterThan(40);
    expect(soldOutCornerRoom({ soldOutBadgeStyle: "tag", soldOutBadgeSize: 30 })).toBeGreaterThan(soldOutCornerRoom({}));
    for (const design of [{ soldOutBadgeStyle: "stamp" }, { soldOutBadgeStyle: "band" }, { soldOutBadgePosition: "bottom-right" }]) expect(soldOutCornerRoom(design)).toBe(0);
  });
});
