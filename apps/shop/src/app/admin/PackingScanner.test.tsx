// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PackingScanner, scanMatches } from "./PackingScanner";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const books = {
  tea: { sku: "T", barcode: "0034" },
  novel: { isbn: "978-0-306-40615-7" },
  shirt: { sku: "PARENT", variants: [{ id: "blue", sku: "B1" }, { id: "red", sku: "R1" }] },
};
const order = { items: [
  { id: "tea", title: "Tea", quantity: 4 },
  { id: "novel", title: "Book", quantity: 1 },
  { id: "shirt", title: "Shirt", variantId: "blue", quantity: 1 },
], partShipments: [{ lines: [{ line: 0, quantity: 1 }] }], partialRestockedItems: [{ index: 0, quantity: 1 }] };

it("distinguishes variants, preserves leading zeros and compares ISBN digits", () => {
  expect(scanMatches(order, books, "9780306406157")).toEqual([1]);
  expect(scanMatches(order, books, "34")).toEqual([]);
  expect(scanMatches(order, books, "0034")).toEqual([0]);
  expect(scanMatches(order, books, " b1 ")).toEqual([2]);
  for (const input of ["R1", "PARENT", ""]) expect(scanMatches(order, books, input)).toEqual([]);
  expect(scanMatches({ items: [...order.items, order.items[0]] }, books, "T")).toEqual([0, 3]);
});

it("counts only remaining units, allows a reset and never unchecks completed lines", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const complete = vi.fn();
  const render = (checks: number[]) => act(() => root.render(
    <PackingScanner order={order} lines={[0, 2]} books={books} checked={new Set(checks)} busy={false} complete={complete} />
  ));
  render([]);
  const input = host.querySelector("input")!;
  const enter = (value: string) => act(() => {
    input.value = value;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(host.textContent).toContain("Units remaining · 3");
  enter("9780306406157");
  expect(host.textContent).toContain("No matching");
  enter("T");
  expect(host.textContent).toContain("1 / 2");
  act(() => host.querySelectorAll("button")[1].click());
  enter("0034");
  expect(complete).not.toHaveBeenCalled();
  enter("T");
  expect(complete).toHaveBeenCalledWith(0);
  render([0]);
  expect(host.textContent).toContain("Units remaining · 1");
  enter("T");
  expect(host.textContent).toContain("Already checked");
  expect(complete).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});

it("requires every bundle component, rejects parent scans and leaves extras for staff", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const complete = vi.fn();
  const kit = { id: "kit", title: "Reading set", quantity: 2, components: [
    { id: "tea", title: "Tea", quantity: 2 }, { id: "novel", title: "Book" },
  ] };
  const render = (manual: boolean) => act(() => root.render(
    <PackingScanner key={String(manual)} order={{ items: [{ ...kit, addOns: manual ? [{ label: "Gift wrap" }] : [] }],
      partShipments: [{ lines: [{ line: 0, quantity: 1 }] }] }}
      books={{ ...books, kit: { sku: "KIT" } }} lines={[0]} checked={new Set()} busy={false} complete={complete} />
  ));
  const scan = (value: string) => act(() => {
    const input = host.querySelector("input")!;
    input.value = value;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  render(false);
  scan("KIT");
  expect(host.textContent).toContain("No matching");
  scan("T"); scan("T"); scan("T");
  expect(host.textContent).toContain("Quantity reached");
  expect(complete).not.toHaveBeenCalled();
  scan("9780306406157");
  expect(complete).toHaveBeenCalledWith(0);
  render(true);
  scan("T"); scan("T"); scan("9780306406157");
  expect(host.textContent).toContain("Gift wrap");
  expect(host.textContent).toContain("tick the line by hand");
  expect(complete).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});
