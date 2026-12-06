// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopWordsContext } from "../shopWords";
import { adminWordsFor } from "../sells";
import { STOCKROOM_WELCOME_KEY, StockroomWelcomeCard } from "./StockroomWelcomeCard";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    map,
  };
}

describe("StockroomWelcomeCard", () => {
  it("renders three orientation tiles and fires navigation callbacks", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();
    const onCountStock = vi.fn();
    const storage = memoryStorage();

    act(() => {
      root!.render(
        h(StockroomWelcomeCard, {
          onOpen,
          onCountStock,
          storage,
        }),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("Welcome to your stockroom");
    expect(text).toContain("Count your stock");
    expect(text).toContain("Record an in-person sale");
    expect(text).toContain("Track stockists");

    const countBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Count stock")!;
    act(() => countBtn.click());
    expect(onCountStock).toHaveBeenCalledTimes(1);

    const saleBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Record a sale")!;
    act(() => saleBtn.click());
    expect(onOpen).toHaveBeenCalledWith("manual");

    const stockistsBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Open stockists")!;
    act(() => stockistsBtn.click());
    expect(onOpen).toHaveBeenCalledWith("consignment");
  });

  it("adapts wording for general shops via ShopWordsContext", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const storage = memoryStorage();

    act(() => {
      root!.render(
        h(
          ShopWordsContext.Provider,
          { value: adminWordsFor("clothing") },
          h(StockroomWelcomeCard, { storage }),
        ),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("items on hand");
    expect(text).not.toContain("copies on hand");
  });

  it("hides and persists dismissal", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const storage = memoryStorage();

    act(() => {
      root!.render(h(StockroomWelcomeCard, { storage }));
    });
    expect(document.querySelector("[data-stockroom-welcome]")).not.toBeNull();

    const hideBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Hide guide")!;
    act(() => hideBtn.click());

    expect(document.querySelector("[data-stockroom-welcome]")).toBeNull();
    expect(storage.map.get(STOCKROOM_WELCOME_KEY)).toBe("1");
  });
});
