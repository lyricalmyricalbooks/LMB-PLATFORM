import { describe, expect, it } from "vitest";
import { buildTillReceipt, computeTipCents, QUICK_TIP_PERCENTS, validateSplitTender } from "./tillTender";

describe("tillTender", () => {
  it("computes quick percentage and custom tip cents", () => {
    expect(QUICK_TIP_PERCENTS).toEqual([0, 10, 15, 20]);
    expect(computeTipCents(2500, { percent: 15 })).toBe(375);
    expect(computeTipCents(2500, { customCents: 500 })).toBe(500);
  });

  it("validates split tender and computes cash change due while blocking non-cash overpayment", () => {
    const split = validateSplitTender(3500, [
      { method: "Gift Card", amountCents: 1500 },
      { method: "Cash", amountCents: 3000 },
    ]);
    expect(split.valid).toBe(true);
    expect(split.covered).toBe(true);
    expect(split.changeDueCents).toBe(1000);
    expect(split.breakdown).toEqual({ "Gift Card": 1500, Cash: 3000 });

    const invalid = validateSplitTender(2000, [
      { method: "Card", amountCents: 2500 },
    ]);
    expect(invalid.valid).toBe(false);
  });

  it("builds QR, email, and <=160 char SMS receipts", () => {
    const receipt = buildTillReceipt({
      sale: {
        num: "POS-1001",
        day: "2026-12-06",
        lines: [{ bookId: "b1", title: "Winter Poems", qty: 1, price: 20, cur: "CAD", rowId: "evt-1" }],
      },
      shopName: "Moth Press",
      shopUrl: "https://mothpress.example/",
      currency: "CAD",
      subtotalCents: 2000,
      tipCents: 300,
      tenders: [{ method: "Cash", amountCents: 2500 }],
    });

    expect(receipt.receiptUrl).toBe("https://mothpress.example/receipt/POS-1001");
    expect(receipt.qrPayload).toBe(receipt.receiptUrl);
    expect(receipt.smsText.length).toBeLessThanOrEqual(160);
    expect(receipt.emailBody).toContain("POS-1001");
  });
});
