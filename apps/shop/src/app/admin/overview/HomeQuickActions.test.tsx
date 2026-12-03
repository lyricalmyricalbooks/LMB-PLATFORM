// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopWordsContext } from "../shopWords";
import { adminWordsFor } from "../sells";
import { HomeQuickActions } from "./HomeQuickActions";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("HomeQuickActions", () => {
  it("renders product shop actions adapted to shop words and triggers callbacks", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();
    const onOpenSale = vi.fn();

    act(() => {
      root!.render(
        h(
          ShopWordsContext.Provider,
          { value: adminWordsFor("clothing") },
          h(HomeQuickActions, {
            services: false,
            combined: true,
            shopAddress: "https://shop.example",
            onOpen,
            onOpenSale,
          }),
        ),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("Add product");
    expect(text).toContain("Create order");
    expect(text).toContain("New discount");
    expect(text).toContain("Record a sale");
    expect(text).toContain("Copy shop link");

    const addBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Add product"))!;
    act(() => addBtn.click());
    expect(onOpen).toHaveBeenCalledWith("catalog");

    const saleBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Record a sale"))!;
    act(() => saleBtn.click());
    expect(onOpenSale).toHaveBeenCalledTimes(1);
  });

  it("renders services actions when services is true", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();

    act(() => {
      root!.render(
        h(HomeQuickActions, {
          services: true,
          shopAddress: "https://studio.example",
          onOpen,
        }),
      );
    });

    const text = document.body.textContent || "";
    expect(text).toContain("New booking");
    expect(text).toContain("Take a payment");
    expect(text).toContain("Copy booking link");
    expect(text).not.toContain("Create order");
  });
});
