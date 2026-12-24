import { describe, expect, it } from "vitest";
import type { CartItem } from "../../../CartContext";
import type { TradePrices } from "../../../lib/tradeSheet";
import { stepAt, tradeRows, tradeSum } from "./tradeOrder";

const prices: TradePrices = { state: "approved", name: "Boutique", terms: 30, percentOff: 40, steps: [{ minQty: 12, percentOff: 50 }], minimum: 100, own: { own: 9 } };
const mug = { id: "mug", title: "Mug", status: "published", retailPrice: 20 };
const shirt = { id: "shirt", title: "Shirt", status: "published", retailPrice: 30, variants: [{ id: "s", name: "Small", price: 30 }, { id: "l", name: "Large", price: 34 }, { id: "x", name: "Extra", price: 40, notMade: true }] };
const own = { id: "own", title: "Own", status: "published", retailPrice: 20 };
const line = (id: string, quantity: number, more: Partial<CartItem> = {}) => ({ id, title: id, price: 20, quantity, photoUrl: "", ...more }) as CartItem;
const bookOf = (id: string) => ({ mug, shirt, own } as any)[id];

describe("the trade order page", () => {
  it("lists every size that can be bought in bulk, with its price at each step", () => {
    const rows = tradeRows([mug, shirt, own, { ...mug, id: "draft", status: "draft" }, { ...mug, id: "gift", productType: "giftCard" }, { ...mug, id: "gone", trackInventory: true, stockLevel: 0 }], prices);
    expect(rows.map((r) => r.key)).toEqual(["mug|", "shirt|s", "shirt|l", "own|", "gone|"]);
    expect(rows[0].steps).toEqual([{ minQty: 1, price: 12 }, { minQty: 12, price: 10 }]);
    expect(rows[3].steps).toEqual([{ minQty: 1, price: 9 }]);
    expect(rows.map((r) => r.soldOut)).toEqual([false, false, false, false, true]);
    expect([0, 1, 11, 12, 40].map((n) => stepAt(rows[0], n))).toEqual([-1, 0, 0, 1, 1]);
  });

  it("counts every size of a product towards its step, and says what that saved", () => {
    const sum = tradeSum([line("shirt", 6, { variantId: "s", price: 30 }), line("shirt", 6, { variantId: "l", price: 34 })], bookOf, prices);
    expect(sum.cart.map((i) => i.price)).toEqual([15, 17]);
    expect(sum).toMatchObject({ count: 12, goods: 192, short: 0, saved: 38.4 });
  });

  it("keeps extras at their own price, leaves gift cards out of the smallest order, and says what is missing", () => {
    const sum = tradeSum([line("mug", 2, { price: 25, addOns: [{ id: "wrap", label: "Wrap", price: 5 }] }), line("card", 1, { price: 50, giftCard: true })], bookOf, prices);
    expect(sum.cart.map((i) => i.price)).toEqual([17, 50]);
    expect(sum).toMatchObject({ count: 2, goods: 34, short: 66 });
  });

  it("never prices a repeat delivery or a product it doesn't know", () => {
    expect(tradeSum([line("mug", 1, { repeat: "1m" }), line("lost", 1)], bookOf, prices).cart.map((i) => i.price)).toEqual([20, 20]);
  });
});
