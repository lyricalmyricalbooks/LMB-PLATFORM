import { describe, expect, it } from "vitest";
import { applyCounterBalances, lookupTillCustomer, type TillCustomerProfile } from "./tillCustomer";

const CUSTOMERS: TillCustomerProfile[] = [
  {
    id: "cust_1",
    name: "Mina Patel",
    email: "mina@example.com",
    phone: "514-555-0199",
    qrCode: "CUST:cust_1",
    storeCreditCents: 1500,
    loyaltyPoints: 400,
    giftCards: [
      { code: "GIFT-CAD-1", balanceCents: 2000, currency: "CAD" },
      { code: "GIFT-USD-1", balanceCents: 5000, currency: "USD" },
    ],
  },
];

describe("tillCustomer", () => {
  it("looks up customers by QR code, email, name, or phone", () => {
    expect(lookupTillCustomer(CUSTOMERS, "CUST:cust_1")[0]?.id).toBe("cust_1");
    expect(lookupTillCustomer(CUSTOMERS, "MINA@EXAMPLE.COM")[0]?.id).toBe("cust_1");
    expect(lookupTillCustomer(CUSTOMERS, "5145550199")[0]?.id).toBe("cust_1");
    expect(lookupTillCustomer(CUSTOMERS, "Patel")[0]?.id).toBe("cust_1");
  });

  it("stacks gift card, store credit, and loyalty points without overdraft or currency mismatch", () => {
    const res = applyCounterBalances({
      totalCents: 4200,
      currency: "CAD",
      customer: CUSTOMERS[0]!,
      giftCardCode: "GIFT-CAD-1",
      useStoreCredit: true,
      useLoyaltyPoints: true,
      pointValueCents: 1,
    });

    expect(res.giftCardAppliedCents).toBe(2000);
    expect(res.storeCreditAppliedCents).toBe(1500);
    expect(res.loyaltyPointsUsed).toBe(400);
    expect(res.loyaltyAppliedCents).toBe(400);
    expect(res.remainingDueCents).toBe(300);
    expect(res.updatedBalances.storeCreditCents).toBe(0);
    expect(res.updatedBalances.loyaltyPoints).toBe(0);

    const usdMismatch = applyCounterBalances({
      totalCents: 1000,
      currency: "CAD",
      customer: CUSTOMERS[0]!,
      giftCardCode: "GIFT-USD-1",
    });
    expect(usdMismatch.giftCardAppliedCents).toBe(0);
    expect(usdMismatch.remainingDueCents).toBe(1000);
  });
});
