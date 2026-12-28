// @vitest-environment jsdom
// A design with no shop categories must still show every published book in the catalog
// (activeCategory used to start as `categories[0]` = undefined, which matched nothing).
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const site = vi.hoisted(() => ({ data: {} as any }));
vi.mock("../features/site/useSiteData", () => ({ useSiteData: () => site.data, useLiveDesign: () => site.data.settings?.design || {} }));
vi.mock("../CartContext", () => ({ useCart: () => ({ cartCount: 0, cartTotal: 0, setIsCartOpen: () => {}, addToCart: () => true, cart: [] }), catalogUnitPrice: () => 0 }));
vi.mock("../../lib/firebase", () => ({ firestore: {}, db: {}, auth: {} }));
vi.mock("./sectionRender", async () => (await import("./productParts.mock")).sectionRenderMock);
vi.mock("../features/site/RecentlyViewedRow", () => ({ default: () => null }));
vi.mock("../lib/seo", () => ({ useSEO: () => {} }));

const { default: MainSite } = await import("./MainSite");
const { CurrencyProvider } = await import("../CurrencyContext");

const books = [
  { id: "bk1", title: "First Title", price: 10, status: "published", categories: ["Books"], stockLevel: 3 },
  { id: "bk2", title: "Second Title", price: 12, status: "published", categories: [], stockLevel: 3 },
];
const dataFor = (categories: any[]) => ({ settings: { design: { categories, copy: {} } }, pages: [], books, loading: false, fresh: true });
const tree = () => h(MemoryRouter, { initialEntries: ["/"] }, h(CurrencyProvider, null, h(MainSite, { showCatalog: true, setShowCatalog: () => {} })));

let root: ReturnType<typeof createRoot> | null = null;
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; });

describe("MainSite with no shop categories", () => {
  it("lists every published book on first render", () => {
    site.data = dataFor([]);
    const html = renderToStaticMarkup(tree());
    expect(html).toContain("First Title");
    expect(html).toContain("Second Title");
  });

  it("keeps every book after effects run, and opens the first category once one exists", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    const el = document.createElement("div");
    root = createRoot(el);
    site.data = dataFor([]);
    await act(async () => root!.render(tree()));
    expect(el.textContent).toContain("First Title");
    expect(el.textContent).toContain("Second Title");

    // Categories arrive later (e.g. a Studio edit): behave as before and open the first one.
    site.data = dataFor([{ id: "b", name: "Books" }]);
    await act(async () => root!.render(tree()));
    expect(el.textContent).toContain("First Title");
    expect(el.textContent).not.toContain("Second Title");

    // All categories removed again: fall back to every book rather than an empty shop.
    site.data = dataFor([]);
    await act(async () => root!.render(tree()));
    expect(el.textContent).toContain("Second Title");
  });
});

describe("shop card controls revealed on hover", () => {
  it("stay visible on touch screens and when focused by keyboard", () => {
    site.data = dataFor([]);
    const el = document.createElement("div");
    el.innerHTML = renderToStaticMarkup(tree());
    const hidden = [...el.querySelectorAll("button, a, input, select")].filter((n) => /\bopacity-0\b/.test(n.getAttribute("class") || ""));
    expect(hidden.length).toBeGreaterThan(0); // the card wishlist hearts
    for (const node of hidden) {
      const cls = node.getAttribute("class") || "";
      expect(cls, node.outerHTML).toMatch(/\bpointer-coarse:opacity-100\b/);
      expect(cls, node.outerHTML).toMatch(/\bfocus-visible:opacity-100\b/);
    }
  });
});

describe("Show more books", () => {
  it("is off by default and pages the grid when a number is chosen", async () => {
    site.data = dataFor([]);
    expect(renderToStaticMarkup(tree())).not.toContain("Show more books");

    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    const el = document.createElement("div");
    root = createRoot(el);
    site.data = { ...dataFor([]), settings: { design: { categories: [], copy: {}, catalogPageSize: 1 } } };
    await act(async () => root!.render(tree()));
    const titles = () => [...el.querySelectorAll("h3.fm-card-title")].map(n => n.textContent);
    expect(titles()).toHaveLength(1);
    const more = el.querySelector('[data-store-region="catalogShowMore"]')!;
    expect(more.textContent).toContain("Showing 1 of 2");
    await act(async () => more.querySelector("button")!.click());
    expect(titles()).toHaveLength(2);
    expect(el.querySelector('[data-store-region="catalogShowMore"]')).toBeNull();
  });
});

// Studio › Shop page › Products: the owner's order and notes, drawn for shoppers.
describe("the pieces of the shop page's products", () => {
  const draw = (design: any) => {
    site.data = { ...dataFor([]), settings: { design: { categories: [], copy: {}, catalogHeading: "Everything", ...design } } };
    const el = document.createElement("div");
    el.innerHTML = renderToStaticMarkup(tree());
    return el;
  };
  it("draw the owner's notes where they were put, with one heading, and nothing extra for shoppers", () => {
    const el = draw({ shopPieces: [{ id: "text-1", type: "text", settings: { bold: "Free pick-up", text: "every Friday" } }, { id: "title", type: "title" }, { id: "cards", type: "cards" }, { id: "collapsible-1", type: "collapsible", settings: { heading: "Delivery", body: "Two days" } }] });
    const words = el.textContent || "";
    expect(words.indexOf("Free pick-up every Friday")).toBeGreaterThan(-1);
    expect(words.indexOf("Free pick-up")).toBeLessThan(words.indexOf("First Title"));
    expect(words.indexOf("Delivery")).toBeGreaterThan(words.indexOf("Second Title"));
    expect(el.querySelectorAll("h1")).toHaveLength(1);
    expect(el.querySelector("[data-fm-block]")).toBeNull();
  });
  it("an arrangement that is the standard one draws the very same page", () => {
    const same = ["title", "categories", "filter", "cards", "more"].map(type => ({ id: type, type }));
    expect(draw({ shopPieces: same }).innerHTML).toBe(draw({}).innerHTML);
  });
});

describe("a search on the shop page", () => {
  it("doesn't follow the shopper to the next category", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    site.data = dataFor([{ id: "b", name: "Books" }, { id: "z", name: "Zines" }]);
    let go: (to: string) => void = () => {};
    const Go = () => { const navigate = useNavigate(); go = navigate; return null; };
    const page = h(MainSite, { showCatalog: true, setShowCatalog: () => {} } as any);
    const el = document.createElement("div");
    root = createRoot(el);
    await act(async () => root!.render(h(MemoryRouter, { initialEntries: ["/collections/all?q=second"] }, h(CurrencyProvider, null, h(Go), h(Routes, null, h(Route, { path: "/collections/:slug", element: page }))))));
    const titles = () => [...el.querySelectorAll("h3.fm-card-title")].map((n) => n.textContent);
    expect(titles()).toEqual(["Second Title"]);
    await act(async () => go("/collections/all?q=second#cards"));
    expect(titles()).toEqual(["Second Title"]);
    await act(async () => go("/collections/books"));
    expect(titles()).toEqual(["First Title"]);
  });
});
