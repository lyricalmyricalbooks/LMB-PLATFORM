import { describe, expect, it } from "vitest";
import { calculateDeskCheckout, validateSplitTenders } from "./bookingCheckout";

describe("calculateDeskCheckout", () => {
  it("calculates service-only checkout with tip and cash tender", () => {
    const res = calculateDeskCheckout({
      serviceDueMinor: 6500,
      tipMinor: 975,
      tenders: [{ method: "cash", amountMinor: 7475 }],
    });
    expect(res).toEqual({
      serviceDueMinor: 6500,
      addedExtrasMinor: 0,
      retailSubtotalMinor: 0,
      taxMinor: 0,
      discountMinor: 0,
      extrasTaxMinor: 0,
      serviceDiscountMinor: 0,
      retailDiscountMinor: 0,
      tipMinor: 975,
      grandTotalMinor: 7475,
      paidMinor: 7475,
      remainingMinor: 0,
      balanced: true,
    });
  });

  it("combines service due, added extras, retail items, tax, and clamps discount", () => {
    const res = calculateDeskCheckout({
      serviceDueMinor: 5000,
      addedExtras: [{ id: "e1", name: "Deep conditioning", priceMinor: 2000 }],
      retailItems: [
        { id: "b1", title: "Hair Oil", priceMinor: 3000, quantity: 2, taxable: true },
        { id: "b2", title: "Book", priceMinor: 1500, quantity: 1, taxable: false },
      ],
      discountMinor: 1000,
      taxRatePercent: 13,
      tipMinor: 1000,
      tenders: [
        { method: "giftCard", amountMinor: 5000 },
        { method: "card", amountMinor: 9280 },
      ],
    });
    // subtotal = 5000 + 2000 + 6000 + 1500 = 14500
    // after discount = 13500
    // tax on 6000 @ 13% = 780
    // grandTotal = 13500 + 780 + 1000 = 15280
    expect(res.retailSubtotalMinor).toBe(7500);
    expect(res.taxMinor).toBe(780);
    expect(res.grandTotalMinor).toBe(15280);
    expect(res.paidMinor).toBe(14280);
    expect(res.remainingMinor).toBe(1000);
    expect(res.balanced).toBe(false);
  });

  it("clamps discount to subtotal so total never goes negative", () => {
    const res = calculateDeskCheckout({
      serviceDueMinor: 2000,
      discountMinor: 5000,
    });
    expect(res.discountMinor).toBe(2000);
    expect(res.grandTotalMinor).toBe(0);
    expect(res.balanced).toBe(true);
  });
});

describe("validateSplitTenders", () => {
  it("accepts balanced split tenders and rejects empty, zero, or mismatched tenders", () => {
    expect(validateSplitTenders(0, [])).toEqual({ ok: true });
    expect(validateSplitTenders(5000, [])).toEqual({ ok: false, problem: "Choose how the client is paying." });
    expect(validateSplitTenders(5000, [{ method: "cash", amountMinor: 2000 }, { method: "card", amountMinor: 3000 }])).toEqual({ ok: true });
    expect(validateSplitTenders(5000, [{ method: "cash", amountMinor: 2000 }, { method: "card", amountMinor: 2500 }])).toEqual({
      ok: false,
      problem: "The payment parts must add up to the total due.",
    });
    expect(validateSplitTenders(5000, [{ method: "cash", amountMinor: 0 }])).toEqual({
      ok: false,
      problem: "Each payment part must be above zero.",
    });
    expect(validateSplitTenders(5000, [{ method: "giftCard", amountMinor: 5000 }])).toEqual({ ok: false, problem: "Type the code on the gift card." });
    expect(validateSplitTenders(5000, [{ method: "giftCard", amountMinor: 5000, code: "ABCD-EFGH-JKLM-NP23" }])).toEqual({ ok: true });
  });
});
