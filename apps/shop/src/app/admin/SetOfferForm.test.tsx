// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SetOfferForm } from "./SetOfferForm";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const book = (id: string, price: number) => ({ id, title: `Book ${id}`, slug: id, status: "published", retailPrice: price, stockLevel: 5 });
const books = [book("a", 22), book("b", 24), book("c", 25), book("d", 26)];
const saved = { id: "s1", type: "set", method: "automatic", title: "Any three for $60", buyQuantity: 3, value: 60, appliesTo: "products", selectedProducts: ["a", "b", "c", "d"], isActive: false, usageCount: 7, expiryDate: null, usageLimit: null };
let host: HTMLElement, root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!;
const show = (initial: any, onSave = vi.fn(async () => {})) => { act(() => root.render(<SetOfferForm initial={initial} books={books} onClose={() => {}} onSave={onSave} />)); return onSave; };

it("shows what the owner takes and what shoppers save", () => {
  show(saved);
  expect(host.querySelector(".so-figures")!.textContent).toMatch(/You take at least.*60Cheapest three, one by one.*71Dearest three, one by one.*75Shoppers save.*11 to .*15/);
});

it("saves an edit without switching a paused offer back on", async () => {
  const onSave = show(saved);
  await act(async () => { button("Save changes").click(); });
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: "s1", type: "set", method: "automatic", code: "", value: 60, buyQuantity: 3, isActive: false, appliesTo: "products" }));
});

it("won't put an empty offer in the shop", async () => {
  const onSave = show(null);
  await act(async () => { button("Put it in the shop").click(); });
  expect(onSave).not.toHaveBeenCalled();
  expect(host.textContent).toContain("Enter what the whole set costs.");
  expect(host.textContent).toContain("Choose at least 3 items for the shelf.");
});
