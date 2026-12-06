import { describe, expect, it } from "vitest";
import {
  addToCollection, collectionProblem, collectionsOfProduct, freeSlug, moveItem, newCollection, setProductCollections,
  shopCollections, takenSlugs, withoutMissing,
} from "./collections";
import { bookInCategory, collectionAsCategory, collectionForSlug, inCollectionOrder } from "../features/site/categoryMembership.mjs";

const cats = [{ id: "c1", name: "Prints", aliases: ["Posters"] }, "Zines"];
const col = (id: string, name: string, productIds: string[] = [], extra: any = {}) => ({ ...newCollection(name, [], [], id), productIds, ...extra });

describe("collections", () => {
  it("cleans a saved list and drops broken entries", () => {
    const list = shopCollections([{ id: "a", name: " Summer ", productIds: ["p1", "p1", 3, "p2"] }, { name: "no id" }, null, { id: "a", name: "dupe" }]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "a", name: "Summer", slug: "summer", productIds: ["p1", "p2"], hidden: false });
  });

  it("never takes a category's address, an old category name's address or 'all'", () => {
    const taken = takenSlugs([], cats);
    expect([...taken]).toEqual(expect.arrayContaining(["all", "prints", "posters", "zines"]));
    expect(freeSlug("Prints", taken)).toBe("prints-2");
    expect(collectionProblem({ id: "x", name: "Posters", slug: "" }, [], cats)).toMatch(/category already/);
    expect(collectionProblem({ id: "x", name: "All", slug: "" }, [], cats)).toMatch(/everything/);
    expect(collectionProblem({ id: "x", name: " ", slug: "" }, [], cats)).toMatch(/name/);
    expect(collectionProblem({ id: "x", name: "Summer", slug: "" }, [col("y", "Summer")], cats)).toMatch(/Another collection/);
    expect(collectionProblem({ id: "y", name: "Summer", slug: "" }, [col("y", "Summer")], cats)).toBe("");
  });

  it("orders, adds and takes products out", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    const list = [col("s", "Summer", ["p1", "p2"]), col("g", "Gifts", ["p2"])];
    expect(collectionsOfProduct(list, "p2").map((c) => c.id)).toEqual(["s", "g"]);
    const moved = setProductCollections(list, "p1", ["g"]);
    expect(moved[0].productIds).toEqual(["p2"]);
    expect(moved[1].productIds).toEqual(["p2", "p1"]);
    expect(setProductCollections(list, "p2", ["s", "g"])).toEqual(list);
    const added = addToCollection(list, "g", ["p2", "p3", "p3"]);
    expect(added.added).toBe(1);
    expect(added.list[1].productIds).toEqual(["p2", "p3"]);
    expect(withoutMissing(list[0], [{ id: "p2" }])).toEqual(["p2"]);
  });

  it("opens on the shop page as a category holding just its products, in order", () => {
    const summer = shopCollections([col("s", "Summer", ["p2", "p1"], { photoUrl: "https://x.example/a.jpg", seoTitle: "Summer reads" })])[0];
    const asCat = collectionAsCategory(summer);
    expect(asCat).toMatchObject({ name: "Summer", imageUrl: "https://x.example/a.jpg", seoTitle: "Summer reads", showInNav: false });
    expect(bookInCategory({ id: "p1", categories: [] }, asCat)).toBe(true);
    expect(bookInCategory({ id: "p9", categories: ["Summer"] }, asCat)).toBe(false);
    expect(inCollectionOrder([{ id: "p1" }, { id: "p3" }, { id: "p2" }], summer).map((b) => b.id)).toEqual(["p2", "p1"]);
    expect(collectionForSlug("summer", [summer])?.id).toBe("s");
    expect(collectionForSlug("summer", [{ ...summer, hidden: true }])).toBeNull();
  });
});
