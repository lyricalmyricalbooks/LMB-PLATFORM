// @vitest-environment jsdom
// Receive stock: everything typed is saved, also for rows a search hides, and what didn't save stays filled in.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const stock = vi.hoisted(() => ({
  adjustStock: vi.fn(async (_id: string, _v: any, ch: any) => ({ ok: true, from: 5, to: 5 + ch.delta })), setCost: vi.fn(),
  lowStockSetting: async () => ({}), costs: async () => ({}), stockAlerts: async () => [], history: async () => [],
}));
vi.mock("./inventoryApi", () => ({ inventoryApi: stock }));
vi.mock("./inventoryLinkApi", () => ({ inventoryLinkApi: { links: async () => ({}) } }));
vi.mock("./ordersCache", () => ({ getOrdersCached: async () => [] }));
vi.mock("./api", () => ({ adminApi: { getAllBooks: async () => [{ id: "a", title: "Alpha", status: "published", stockLevel: 5, trackInventory: true, retailPrice: 10 }, { id: "b", title: "Beta", status: "published", stockLevel: 5, trackInventory: true, retailPrice: 10 }] } }));
import { Inventory } from "./Inventory";

const type = (el: HTMLInputElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});

it("saves the rows a search is hiding, and keeps a cost price that failed", async () => {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  await act(async () => { createRoot(root).render(<Inventory />); });
  const press = (words: string) => act(async () => { [...document.querySelectorAll<HTMLElement>("button, [role=menuitem]")].find((b) => b.textContent?.trim().startsWith(words))!.click(); });
  const box = (label: string) => root.querySelector<HTMLInputElement>(`input[aria-label^="${label}"]`)!;
  await act(async () => { root.querySelector<HTMLElement>("[aria-haspopup=menu]")!.click(); });
  await press("Receive stock");
  await type(box("Copies received for Alpha"), "+3");
  await type(box("Cost price per copy for Alpha"), "4");
  await type(root.querySelector<HTMLInputElement>(".rp-search input")!, "Beta");
  await type(box("Copies received for Beta"), "+2");
  await type(box("Cost price per copy for Beta"), "6");
  stock.setCost.mockImplementation(async (id: string) => { if (id === "a") throw new Error("offline"); });
  await press("Save all (4)");
  expect(stock.adjustStock.mock.calls.map(([id, , ch]) => [id, ch.delta])).toEqual([["a", 3], ["b", 2]]);
  await type(root.querySelector<HTMLInputElement>(".rp-search input")!, "");
  expect(box("Copies received for Alpha").value).toBe("");
  expect(box("Cost price per copy for Alpha").value).toBe("4");
  expect([...root.querySelectorAll("button")].some((b) => b.textContent === "Save all (1)")).toBe(true);
});
