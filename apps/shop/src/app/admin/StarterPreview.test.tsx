// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { previewPagesFor, previewPathKey, sampleSearchWord, StarterPreview } from "./StarterPreview";

vi.mock("./api", () => ({
  adminApi: {
    getAllBooks: vi.fn(async () => [
      { id: "m1", title: "Linen apron", slug: "linen-apron", status: "published", categories: ["Kitchen"] },
      { id: "m2", title: "Draft mug", status: "draft" },
      { id: "e1", title: "Example", status: "published", isExample: true },
    ]),
  },
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("StarterPreview walkthrough & page switcher", () => {
  let container: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;

  afterEach(async () => {
    await act(async () => { root?.unmount(); });
    container?.remove();
    container = null;
    root = null;
    vi.restoreAllMocks();
  });

  it("lists the right pages for products, services, and both modes", () => {
    expect(previewPagesFor("products", "/books/mug", true).map((p) => p.label)).toEqual([
      "Home", "Shop", "Product", "About", "Shipping", "Contact", "Bag", "404",
    ]);
    expect(previewPagesFor("services", null, false).map((p) => p.label)).toEqual([
      "Home", "Book a time", "About", "Contact", "404",
    ]);
    expect(previewPagesFor("both", "/books/mug", true).map((p) => p.label)).toEqual([
      "Home", "Shop", "Product", "Book a time", "About", "Shipping", "Contact", "Bag", "404",
    ]);
    // Larder has a Build a box page, and product starters get a sample search.
    expect(previewPagesFor("products", "/books/loaf", true, { box: true, searchWord: "jam" }).map((p) => p.path)).toEqual([
      "/", "/collections/all", "/books/loaf", "/page/build-a-box", "/collections/all?q=jam", "/page/about", "/page/shipping", "/page/contact", undefined, "/no-such-page",
    ]);
    expect(previewPagesFor("services", null, false, { box: true, searchWord: "jam" }).map((p) => p.id)).not.toContain("search");
    expect(previewPathKey("/collections/all", "?preview=true&q=jam")).toBe("/collections/all?q=jam");
    expect(previewPathKey("/page/about", "?preview=true")).toBe("/page/about");
    expect(sampleSearchWord([{ title: "Country sourdough" }, { title: "Sour cherry jam" }])).toBe("jam");
    expect(sampleSearchWord([])).toBe("");
  });

  it("enables bookingsLive on product starters when switched to Services and keeps ?preview=true when jumping pages", async () => {
    const posted: any[] = [];
    const historyCalls: string[] = [];
    const fakeWin: any = {
      location: { origin: window.location.origin, href: `${window.location.origin}/?preview=true`, pathname: "/" },
      history: {
        pushState: (_d: any, _t: string, u?: string | null) => { if (u) historyCalls.push(String(u)); },
        replaceState: () => {},
      },
      addEventListener: () => {},
      dispatchEvent: () => true,
      scrollTo: () => {},
      PopStateEvent: window.PopStateEvent,
      CustomEvent: window.CustomEvent,
      postMessage: (data: any) => posted.push(data),
    };

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root!.render(
        <StarterPreview
          id="starter-warehouse"
          style="signal"
          showAs={{ kind: "products" }}
          settings={{ design: {}, info: { name: "Test" } }}
          sells="clothing"
          onClose={() => {}}
        />,
      );
    });

    const iframe = container.querySelector("iframe") as HTMLIFrameElement;
    Object.defineProperty(iframe, "contentWindow", { value: fakeWin, configurable: true });

    await act(async () => {
      window.dispatchEvent(new MessageEvent("message", { data: { type: "PREVIEW_READY" }, source: fakeWin }));
    });

    const first = posted.find((m) => m?.type === "STUDIO_PREVIEW_STATE");
    expect(first?.settings?.sellsProducts).toBe(true);
    expect(first?.settings?.bookingsLive).toBe(false);

    const findButton = (label: string) =>
      [...container!.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) || null;

    // Jump to Shop via page-switcher bar and confirm ?preview=true is kept
    await act(async () => {
      findButton("Shop")?.click();
    });
    expect(historyCalls.some((u) => u.includes("/collections/all") && u.includes("preview=true"))).toBe(true);

    // Switch Show as -> Services on a product-first starter and verify bookingsLive flips true
    posted.length = 0;
    const select = container.querySelector("select") as HTMLSelectElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(select, "services");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const next = posted.find((m) => m?.type === "STUDIO_PREVIEW_STATE");
    expect(next?.settings?.sellsProducts).toBe(false);
    expect(next?.settings?.bookingsLive).toBe(true);
    expect(findButton("Book a time")).not.toBeNull();
    expect(findButton("Shop")).toBeNull();
  });

  it("Show with › My products draws the shop's own name, live products and menu with general words", async () => {
    const posted: any[] = [];
    const fakeWin: any = {
      location: { origin: window.location.origin, href: `${window.location.origin}/?preview=true`, pathname: "/" },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {}, dispatchEvent: () => true, scrollTo: () => {},
      postMessage: (data: any) => posted.push(data),
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<StarterPreview id="starter-larder" style={null} showAs={{ kind: "products" }} settings={{ design: {}, info: { name: "Corner Goods" } }} sells="other" onClose={() => {}} />);
    });
    const iframe = container.querySelector("iframe") as HTMLIFrameElement;
    Object.defineProperty(iframe, "contentWindow", { value: fakeWin, configurable: true });
    await act(async () => { window.dispatchEvent(new MessageEvent("message", { data: { type: "PREVIEW_READY" }, source: fakeWin })); });
    const sample = posted.find((m) => m?.type === "STUDIO_PREVIEW_STATE");
    expect(sample.design.catalogHeading).toBe("Everything we bake");

    posted.length = 0;
    const select = container.querySelector("[data-testid=starter-preview-with]") as HTMLSelectElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "mine");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    const mine = posted.filter((m) => m?.type === "STUDIO_PREVIEW_STATE").pop();
    expect(mine.books.map((b: any) => b.id)).toEqual(["m1"]);
    expect(mine.settings.info.name).toBe("Corner Goods");
    expect(mine.design.catalogHeading).toBe("Shop all");
    expect(mine.design.categories.map((c: any) => c.name)).toEqual(["Kitchen"]);
    expect(container.textContent).toContain("Your shop's name and live products");
  });
});
