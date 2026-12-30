import { describe, expect, it } from "vitest";
import { planPrices, planShipping, planStatus, undoPlan, willChange } from "./bulkChanges";
import { MONEY_SIGN } from "./moneySign";

const mug = { id: "mug", title: "Mug", kind: "other", retailPrice: 20, status: "draft", shippingProfileId: "a" };
const tee = { id: "tee", title: "Tee", kind: "clothing", status: "published", variants: [{ id: "s", price: 30 }, { id: "m", price: 34 }] };
const wine = { id: "wine", title: "Red", typeId: "alcohol", retailPrice: 25, status: "draft" };
const blank = { id: "blank", title: "Blank", kind: "other", status: "draft" };
const gift = { id: "gift", title: "Gift card", productType: "giftCard", status: "draft" };

describe("planStatus", () => {
  it("publishes drafts with a price, leaving out checked types, blanks and live ones", () => {
    const plan = planStatus([mug, tee, wine, blank, gift], "published");
    expect(plan.changes.map((c) => c.id)).toEqual(["mug", "gift"]);
    expect(plan.changes[0]).toMatchObject({ from: "Draft", to: "Live", patch: { status: "published" } });
    expect(Object.fromEntries(plan.skipped.map((s) => [s.id, s.reason]))).toEqual({
      tee: "already live", wine: "needs our check first: publish it from its page", blank: "no price yet",
    });
  });
  it("archives anything not already archived", () => {
    expect(planStatus([mug, { ...tee, status: "archived" }], "archived").changes.map((c) => c.id)).toEqual(["mug"]);
  });
});

describe("planPrices", () => {
  it("raises by a percentage, sizes included when asked", () => {
    const plan = planPrices([mug, tee], "percent", 10, true);
    expect(plan.changes.find((c) => c.id === "mug")).toMatchObject({ from: `${MONEY_SIGN}20.00`, to: `${MONEY_SIGN}22.00`, patch: { retailPrice: 22 } });
    expect(plan.changes.find((c) => c.id === "tee")?.patch.variants.map((v: any) => v.price)).toEqual([33, 37.4]);
  });
  it("leaves sizes alone when not asked", () => {
    expect(planPrices([tee], "amount", 2, false).skipped[0].reason).toMatch(/sizes or colours/);
  });
});

describe("planShipping", () => {
  const profiles = [{ id: "a", name: "Small parcel" }, { id: "b", name: "Big box" }];
  it("moves products to the chosen rate", () => {
    const plan = planShipping([mug, tee, gift], profiles, "b");
    expect(plan.changes.map((c) => [c.id, c.from, c.to])).toEqual([["mug", "Small parcel", "Big box"], ["tee", "Your usual rate", "Big box"]]);
    expect(plan.skipped.map((s) => s.id)).toEqual(["gift"]);
  });
  it("does nothing for a rate that isn't there", () => {
    expect(planShipping([mug], profiles, "zzz").changes).toEqual([]);
  });
});

describe("undoPlan", () => {
  it("writes back each changed field's old value", () => {
    const plan = planStatus([mug], "archived");
    expect(undoPlan([mug], plan)).toEqual([{ id: "mug", title: "Mug", from: "Archived", to: "Draft", patch: { status: "draft" } }]);
    const ship = planShipping([tee], [{ id: "b", name: "Big box" }], "b");
    expect(undoPlan([tee], ship)[0].patch).toEqual({ shippingProfileId: "" });
    const prices = planPrices([tee], "set", 40, true);
    expect(undoPlan([tee], prices)[0].patch.variants).toEqual(tee.variants);
  });
  it("words the count", () => {
    expect(willChange(1)).toBe("1 product will change");
    expect(willChange(3)).toBe("3 products will change");
  });
});

it("previews changed and skipped titles and undoes kind fields without reverting new stock", async () => {
  const { planKinds, undoPlan, applyKindFields } = await import("./bulkChanges");
  const book = { id: "a", title: "Spring", format: "Hardcover", stock: 10 };
  const other = { id: "b", title: "Autumn", kind: "ebook" };
  const plan = planKinds([book, other], "ebook");
  expect(plan.skipped.map(row => row.title)).toEqual(["Autumn"]);
  expect(plan.changes.map(row => row.title)).toEqual(["Spring"]);
  const next = applyKindFields(book, plan.changes[0]!.patch);
  expect(next).toMatchObject({ kind: "ebook", format: "" });
  const undo = undoPlan([book, other], plan);
  expect(applyKindFields({ ...next, stock: 9 }, undo[0]!.patch)).toEqual({ ...book, stock: 9 });
});

describe("a product Colophon took down", () => {
  it("is left out of Publish, with why, and can still be archived", () => {
    const books = [{ id: "a", title: "Knife", status: "draft", retailPrice: 5 }, { id: "b", title: "Mug", status: "draft", retailPrice: 5 }];
    const down = (id: string) => (id === "a" ? { at: "", why: "" } : null);
    const plan = planStatus(books, "published", down);
    expect(plan.changes.map((c) => c.id)).toEqual(["b"]);
    expect(plan.skipped[0]).toMatchObject({ id: "a", reason: "we took it down: see why on its page" });
    expect(planStatus(books, "archived", down).changes.length).toBe(2);
  });
});
