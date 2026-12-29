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

// Choice G (calmer admin plan): one "+ New" button beside the greeting; its menu holds the jobs.
const openMenu = () => {
  const btn = document.querySelector<HTMLButtonElement>('button[aria-label="Make something new"]')!;
  act(() => btn.click());
};

describe("HomeQuickActions", () => {
  it("is one New button whose menu holds product jobs in the shop's words", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();
    const onOpenStockroom = vi.fn();

    act(() => {
      root!.render(
        h(
          ShopWordsContext.Provider,
          { value: adminWordsFor("clothing") },
          h(HomeQuickActions, {
            services: false,
            combined: true,
            onOpen,
            onOpenStockroom,
          }),
        ),
      );
    });

    expect(document.querySelectorAll("button")).toHaveLength(1);
    expect(document.body.textContent).toContain("New");
    openMenu();
    const text = document.body.textContent || "";
    expect(text).toContain("Add product");
    expect(text).toContain("Create order");
    expect(text).toContain("New discount");
    expect(text).toContain("Record a sale");
    expect(text).not.toContain("Copy shop link");

    const addBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Add product"))!;
    act(() => addBtn.click());
    expect(onOpen).toHaveBeenCalledWith("catalog");

    openMenu();
    const saleBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Record a sale"))!;
    act(() => saleBtn.click());
    expect(onOpenStockroom).toHaveBeenCalledWith("manual");

    openMenu();
    const costBtn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Log a cost"))!;
    act(() => costBtn.click());
    expect(onOpenStockroom).toHaveBeenLastCalledWith("expenses");
  });

  it("holds a services shop's jobs instead", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onOpen = vi.fn();

    act(() => {
      root!.render(
        h(HomeQuickActions, {
          services: true,
          onOpen,
        }),
      );
    });

    openMenu();
    const text = document.body.textContent || "";
    expect(text).toContain("New booking");
    expect(text).toContain("Take a payment");
    expect(text).not.toContain("Create order");
  });
});
