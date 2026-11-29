// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { previewPagesFor, StarterPreview } from "./StarterPreview";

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
});
