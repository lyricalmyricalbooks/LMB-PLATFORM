// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { CartProvider } from "../CartContext";
import { CurrencyProvider } from "../CurrencyContext";
import { ProductShowcaseGridSection } from "./SectionComponents";

const mug = { id: "m", slug: "mug", title: "Blue mug", categories: ["Mugs"], stock: 3, status: "published", price: 20 };
const row = (more = {}) => renderToStaticMarkup(<MemoryRouter><CurrencyProvider><CartProvider>
  <ProductShowcaseGridSection books={[mug]} settings={{ title: "Candles", linkText: "All candles", productSource: "category", productCategory: "Candles", ...more }} />
</CartProvider></CurrencyProvider></MemoryRouter>);

describe("a product row with nothing in it", () => {
  afterEach(() => { window.history.replaceState(null, "", "/"); });
  it("shows shoppers nothing, not a bare heading", () => { expect(row()).not.toContain("andles"); });
  it("comes back with its first product", () => { expect(row({ productCategory: "Mugs" })).toContain("Blue mug"); });
  it("tells the owner in Studio what it is waiting for", () => {
    window.history.replaceState(null, "", "/?preview=true");
    expect(row()).toContain("Shoppers see this row once it has one");
  });
});
