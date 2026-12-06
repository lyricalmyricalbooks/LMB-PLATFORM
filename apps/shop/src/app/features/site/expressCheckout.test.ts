import { describe, it, expect } from "vitest";
import { canExpressCheckout, expressItemFromBook, buildExpressCheckoutPayload } from "./expressCheckout";

describe("expressCheckout", () => {
  it("is eligible when Stripe is on, items exist with positive total, and at least one wallet is auto", () => {
    expect(
      canExpressCheckout({
        stripeEnabled: true,
        hostedSquare: false,
        hasItems: true,
        totalCents: 2400,
      }),
    ).toEqual({ eligible: true, applePay: true, googlePay: true });
  });

  it("is ineligible for Square-hosted shops, disabled wallets, zero total, or missing required add-ons", () => {
    expect(canExpressCheckout({ stripeEnabled: true, hostedSquare: true, hasItems: true, totalCents: 2400 }).eligible).toBe(false);
    expect(canExpressCheckout({ stripeEnabled: false, hasItems: true, totalCents: 2400 }).eligible).toBe(false);
    expect(canExpressCheckout({ stripeEnabled: true, hasItems: true, totalCents: 0 }).eligible).toBe(false);
    expect(canExpressCheckout({ stripeEnabled: true, hasItems: true, totalCents: 2400, hasMissingRequiredAddOn: true }).eligible).toBe(false);
    expect(
      canExpressCheckout({
        stripeEnabled: true,
        hasItems: true,
        totalCents: 2400,
        walletSwitches: { applePay: false, googlePay: false },
      }).eligible,
    ).toBe(false);
  });

  it("allows single wallet when only one wallet switch is enabled", () => {
    const res = canExpressCheckout({
      stripeEnabled: true,
      hasItems: true,
      totalCents: 1800,
      walletSwitches: { applePay: false, googlePay: true },
    });
    expect(res).toEqual({ eligible: true, applePay: false, googlePay: true });
  });

  it("normalizes single-item payload from book and variant", () => {
    const line = expressItemFromBook(
      { id: "book-1", title: "Winter Notes", price: 22, format: "Paperback" },
      { id: "var-2", name: "Digital EPUB", price: 12, format: "eBook" },
      2,
      [{ id: "sign", label: "Signed copy", price: 3 }],
    );
    expect(line).toEqual({
      id: "book-1",
      title: "Winter Notes",
      variantId: "var-2",
      variantName: "Digital EPUB",
      price: 12,
      quantity: 2,
      addOns: [{ id: "sign", label: "Signed copy", price: 3 }],
      digital: true,
    });
  });

  it("builds validated express payload and rejects empty carts", () => {
    const payload = buildExpressCheckoutPayload({
      source: "pdp",
      currency: "cad",
      items: [{ id: "b1", title: "Book 1", price: 20, quantity: 1 }],
    });
    expect(payload.action).toBe("express_checkout_intent");
    expect(payload.currency).toBe("CAD");
    expect(payload.source).toBe("pdp");
    expect(() => buildExpressCheckoutPayload({ source: "cart", currency: "CAD", items: [] })).toThrow();
  });
});
