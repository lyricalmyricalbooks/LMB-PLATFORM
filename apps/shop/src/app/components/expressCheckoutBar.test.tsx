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

  it("wears the shop's own button corners, and its capitals only where the shop uses them", () => {
    const html = (design: any) => renderToStaticMarkup(
      <ExpressCheckoutBar design={design} stripeEnabled items={[{ id: "b1", quantity: 1 }]} totalCents={2000} source="cart" onExpressCheckout={vi.fn()} />,
    );
    expect(html({})).toContain("border-radius:var(--btn-radius, 0px)");
    expect(html({ buttonUppercase: true })).toContain("uppercase");
    expect(html({ buttonUppercase: false })).not.toContain("uppercase");
  });

  it("is an outline beside another button, and filled at the top of checkout", () => {
    const html = (source: "cart" | "pdp" | "checkout") => renderToStaticMarkup(
      <ExpressCheckoutBar design={{}} stripeEnabled items={[{ id: "b1", quantity: 1 }]} totalCents={2000} source={source} onExpressCheckout={vi.fn()} />,
    );
    for (const beside of ["cart", "pdp"] as const) expect(html(beside)).toContain("background-color:transparent");
    expect(html("checkout")).toContain("background-color:var(--btn-bg, #ffffff)");
  });
});
