import { describe, expect, it } from "vitest";
import { isMarketplaceOrder, soldOn } from "../../shared/marketplaceSale";
import { addItemsProblem } from "./paymentLinks";
import { cardFeeRows, cardFeesForYear, isAutoLine, withCardFees, cardFeeExpenseId } from "./stockroom/cardFees";
import { byHand } from "./helper/finishOrders";

const sold = { id: "EBAY-1", source: "ebay", paymentMethod: "eBay", paymentStatus: "paid", createdAt: "2026-12-10T12:00:00Z", paidAt: "2026-12-10T12:00:00Z", currency: "CAD", fee: 325, marketplace: { place: "ebay" } };
const own = { id: "A", paymentMethod: "Stripe", paymentStatus: "paid", createdAt: "2026-12-11T12:00:00Z", paidAt: "2026-12-11T12:00:00Z", currency: "CAD", fee: 100, stripePaymentIntentId: "pi_1" };

describe("orders sold on a marketplace, in the admin", () => {
  it("names the marketplace, and nothing for the shop's own orders", () => {
    expect([soldOn(sold), soldOn(own), isMarketplaceOrder(null)]).toEqual(["eBay", "", false]);
  });
  it("can't take more items here, and isn't an order paid by hand", () => {
    expect(addItemsProblem(sold)).toMatch(/sold on eBay/);
    expect(byHand(sold)).toBe(false);
  });
  it("keeps the marketplace's fees on their own line of the books, and out of card fees", () => {
    const rows = cardFeeRows([sold, own]);
    expect(rows.map((r) => [r.desc, r.amount])).toEqual([["eBay fees, 1 order", 3.25], ["Card fees, 1 website order", 1]]);
    expect(rows.every(isAutoLine)).toBe(true);
    expect(cardFeesForYear([sold, own], "2026").lines[0]).toMatchObject({ feeMinor: 100, orders: 1 });
  });
  it("doesn't set aside a yearly card fee cost because of the marketplace's fees alone", () => {
    const logged = { id: cardFeeExpenseId("2026", "CAD"), desc: "Card processing fees", amount: 50, currency: "CAD", date: "2026-12-31" };
    const out = withCardFees({ expenses: [logged] }, cardFeeRows([sold]), (amount) => amount);
    expect(JSON.stringify(out)).toContain(String(logged.id));
  });
});
