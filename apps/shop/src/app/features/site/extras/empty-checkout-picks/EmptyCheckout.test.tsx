import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { CurrencyProvider } from "../../../../CurrencyContext";
import EmptyCheckout from "./EmptyCheckout";

const shop = vi.hoisted(() => ({ books: [] as any[] }));
vi.mock("../../useSiteData", () => ({ useSiteData: () => ({ books: shop.books }) }));
vi.mock("../../StoreChrome", () => ({ StoreChrome: ({ children }: any) => <div data-chrome>{children}</div> }));

const product = (id: string, extra: any = {}) => ({ id, slug: id, title: `Item ${id}`, status: "published", retailPrice: 20, stockLevel: 5, photos: [{ url: `/p/${id}.jpg` }], ...extra });
const draw = (design: any = {}) => renderToStaticMarkup(<CurrencyProvider><MemoryRouter><EmptyCheckout design={design} /></MemoryRouter></CurrencyProvider>);

// Julian's pick, 26 December 2026: the shop's own header, a heading and a button, then four products to start with.
describe("checkout with nothing in the bag", () => {
  it("offers four products that can be bought, inside the shop's own header", () => {
    shop.books = [product("a"), product("b", { stockLevel: 0 }), product("c", { status: "draft" }), product("d"), product("e"), product("f"), product("g")];
    const html = draw();
    expect(html).toContain("data-chrome");
    expect(html).toContain("data-fm-checkout"); // the shop's own checkout colours and fonts still apply
    expect(html).toContain("Your bag is empty");
    expect(html).toContain('href="/collections/all"');
    expect(html.match(/<li>/g)).toHaveLength(4);
    expect(html).not.toMatch(/Item [bc]</);
    expect(draw({ imageAspectRatio: "4:3" })).toContain("--pick-ratio:4 / 3"); // the shop's own photo shape
    shop.books = [product("a", { photos: [] })];
    expect(draw()).toMatch(/<img[^>]+src="data:image/); // no photo: the shop's stand-in, never an empty box
  });
  it("keeps the words alone when the switch is off or nothing can be bought", () => {
    expect(draw({ checkoutEmptyProducts: false })).not.toContain("<li>");
    shop.books = [product("a", { stockLevel: 0 })];
    const html = draw();
    expect(html).not.toContain("A few to start with");
    expect(html).toContain("Browse the shop");
  });
});
