import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExpressCheckoutBar } from "./ExpressCheckoutBar";

describe("ExpressCheckoutBar", () => {
  it("renders nothing when ineligible", () => {
    const html = renderToStaticMarkup(
      <ExpressCheckoutBar
        design={{}}
        stripeEnabled={false}
        items={[{ id: "b1", quantity: 1 }]}
        totalCents={2000}
        source="cart"
        onExpressCheckout={vi.fn()}
      />,
    );
    expect(html).toBe("");
  });

  it("renders express CTA for pdp and divider for checkout", () => {
    const pdpHtml = renderToStaticMarkup(
      <ExpressCheckoutBar
        design={{}}
        stripeEnabled={true}
        items={[{ id: "b1", quantity: 1 }]}
        totalCents={2000}
        source="pdp"
        onExpressCheckout={vi.fn()}
      />,
    );
    expect(pdpHtml).toContain('data-testid="express-checkout-bar"');
    expect(pdpHtml).toContain('data-express-source="pdp"');

    const checkoutHtml = renderToStaticMarkup(
      <ExpressCheckoutBar
        design={{}}
        stripeEnabled={true}
        items={[{ id: "b1", quantity: 1 }]}
        totalCents={2000}
        source="checkout"
        onExpressCheckout={vi.fn()}
      />,
    );
    expect(checkoutHtml).toContain('data-testid="express-checkout-divider"');
  });
});
