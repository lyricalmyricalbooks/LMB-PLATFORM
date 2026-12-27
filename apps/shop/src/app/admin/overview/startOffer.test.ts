import { describe, expect, it } from "vitest";
import { startOfferChange, startOfferFrom, startOfferSkip } from "./startOffer";

const at = "now", pick = (picks: any[], more = {}) => ({ picks, books: true, booked: false, words: "", ...more });

describe("What do you sell? on the new way", () => {
  it("starts from what the shop said, and names a kind without a tile", () => {
    expect(startOfferFrom({ publishes: "music", productGroups: ["music", "home"] })).toEqual({ picks: ["home", "other"], books: true, booked: false, words: "Music and film" });
    expect(startOfferFrom({ publishes: "other" }).picks).toEqual([]);
    expect(startOfferFrom(null).picks).toEqual([]);
    expect(startOfferFrom({ publishes: "prints", productGroups: ["art"] })).toMatchObject({ picks: ["books"], books: false });
    expect(startOfferFrom({ sells: "hair", sellsProducts: true, productGroups: ["clothing"] }).picks).toEqual(["clothing", "beauty"]);
    expect(startOfferFrom({ sells: "wellness", otherService: "Reiki" })).toEqual({ picks: ["other"], books: true, booked: true, words: "Reiki" });
  });
  it("saves things to sell, with the book tools only when it sells books", () => {
    expect(startOfferChange(pick(["home", "furniture"]), {}, at)).toEqual({ sells: "other", productGroups: ["home"], offer: { at } });
    expect(startOfferChange(pick(["clothing"]), {}, at)).toMatchObject({ sells: "clothing", productGroups: ["clothing"] });
    expect(startOfferChange(pick(["books"]), {}, at)).toMatchObject({ sells: "books", productGroups: ["art", "books"] });
    expect(startOfferChange(pick(["books"], { books: false }), {}, at)).toMatchObject({ sells: "prints", productGroups: ["art"] });
    expect(startOfferChange(pick(["books"]), { publishes: "zines" }, at).sells).toBe("zines");
    expect(startOfferChange(pick(["other"], { words: " Surfboards " }), {}, at)).toMatchObject({ sells: "other", productGroups: [], otherSells: "Surfboards" });
  });
  it("saves what people book, and both", () => {
    expect(startOfferChange(pick(["beauty"]), {}, at)).toEqual({ sells: "hair", offer: { at } });
    expect(startOfferChange(pick(["other"], { booked: true, words: "Bike repairs" }), {}, at)).toEqual({ sells: "services", otherService: "Bike repairs", offer: { at } });
    expect(startOfferChange(pick(["classes", "home", "clothing"]), {}, at)).toEqual({ sells: "lessons", sellsProducts: true, leadSide: "products", productGroups: ["clothing", "home"], offer: { at } });
    expect(startOfferChange(pick(["classes", "home"]), {}, at).leadSide).toBe("services");
  });
  it("keeps the finer answer the shop had, and lets go of one that no longer holds", () => {
    const music = { publishes: "music", productGroups: ["music"] };
    expect(startOfferChange(startOfferFrom(music), music, at)).toMatchObject({ sells: "music", productGroups: ["music"] });
    expect(startOfferChange(pick(["home"]), music, at)).toMatchObject({ sells: "other", productGroups: ["home"] });
    expect(startOfferChange(pick(["classes"]), { sells: "fitness" }, at).sells).toBe("fitness");
    expect(startOfferChange(pick(["beauty"]), { sells: "hair", sellsProducts: true, otherSells: "Combs" }, at)).toEqual({ sells: "hair", sellsProducts: false, otherSells: "", offer: { at } });
  });
  it("Skip only says it was asked, and a shop that said nothing isn't taken for a bookshop", () => {
    expect(startOfferSkip({ publishes: "clothing" }, at)).toEqual({ offer: { at } });
    expect(startOfferSkip({}, at)).toEqual({ sells: "other", offer: { at } });
  });
});
