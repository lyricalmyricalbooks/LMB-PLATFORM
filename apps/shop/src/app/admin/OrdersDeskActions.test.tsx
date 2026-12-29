// @vitest-environment jsdom
// The Orders page's own jobs: deleting test orders asks first on a phone too, and Export CSV counts what is in the file.
import { handOver } from "./helper/handOver";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const m = vi.hoisted(() => ({ orders: [] as any[], phone: false, clear: vi.fn(async () => ({ deleted: 1, restocked: 0 })), said: vi.fn(), failed: vi.fn(), file: vi.fn(), detail: null as any }));
vi.mock("./OrderDetail", () => ({ OrderDetail: (props: any) => { m.detail = props; return null; } }));
vi.mock("./ordersStore", () => ({ refreshOrdersCache: async () => m.orders, patchOrdersCache: (o: any) => [o], loadOrderSearchCatalog: async () => null, loadOrderBooks: async () => null }));
vi.mock("./api", () => ({ adminApi: { clearTestOrders: m.clear } }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(m.said, { success: m.said, error: m.failed }), toast: Object.assign(m.said, { success: m.said, error: m.failed }) }));
import { orderApi } from "../lib/commerce";
import { OrdersDesk } from "./OrdersDesk.tsx";

let root: HTMLDivElement;
beforeEach(() => {
  vi.clearAllMocks();
  root = document.createElement("div"); document.body.replaceChildren(root);
  (window as any).matchMedia = (q: string) => ({ matches: m.phone && /max-width/.test(q), addEventListener() {}, removeEventListener() {} });
  vi.spyOn(orderApi, "downloadCsv").mockImplementation(m.file);
});
afterEach(() => close());
const order = (id: string, more: any = {}) => ({ id, orderId: id, paymentStatus: "paid", status: "processing", total: 10, createdAt: "2026-12-20T12:00:00Z", customer: { name: "Ada", email: "ada@example.com" }, items: [{ id: "b", title: "Zine", price: 10, quantity: 1 }], ...more });
let shown: ReturnType<typeof createRoot> | undefined;
const close = () => act(async () => { shown?.unmount(); shown = undefined; });
const open = () => act(async () => { shown = createRoot(root); shown.render(<OrdersDesk selectedId={null} onSelect={() => {}} />); });
const press = (words: string) => act(async () => { [...document.querySelectorAll<HTMLElement>("button, [role=menuitem]")].filter((b) => b.textContent?.trim() === words).at(-1)!.click(); });

it("deletes test orders from a phone, after asking", async () => {
  m.phone = true; m.orders = [order("T1", { isTest: true })];
  await open();
  await act(async () => { root.querySelector<HTMLElement>("[role=switch], input[type=checkbox]")!.click(); });
  await press("Delete test orders");
  expect(m.clear).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("Delete every test order?");
  await act(async () => { [...document.querySelectorAll<HTMLElement>("[role=dialog] button, [role=alertdialog] button")].find((b) => b.textContent === "Delete test orders")!.click(); });
  expect(m.clear).toHaveBeenCalledOnce();
});

it("makes an order from a phone, and opens the form when Home or the search box asks for it", async () => {
  m.phone = true; m.orders = [order("A")];
  await open();
  expect(document.querySelector("[role=dialog]")).toBeNull();
  await press("Create order");
  expect(document.querySelector("[role=dialog]")!.textContent).toContain("New order to pay");
  await close();
  root = document.createElement("div"); document.body.replaceChildren(root);
  handOver("newOrder", true);
  await open();
  expect(document.querySelector("[role=dialog]")!.textContent).toContain("New order to pay");
});

it("counts only the orders the file holds, and says when there are none", async () => {
  m.phone = false; m.orders = [order("A"), order("B", { paymentStatus: "pending" })];
  const exportIt = async () => { await act(async () => { root.querySelector<HTMLElement>('[aria-haspopup=menu][aria-label^="More"], [aria-haspopup=menu]')!.click(); }); await press("Export CSV"); };
  await open();
  await exportIt();
  expect(m.file.mock.calls[0][1].split("\n")).toHaveLength(2);
  expect(m.said).toHaveBeenCalledWith("Exported 1 order");
  m.orders = [order("B", { paymentStatus: "pending" })];
  root = document.createElement("div"); document.body.replaceChildren(root);
  await open();
  await exportIt();
  expect(m.failed).toHaveBeenCalledWith("Nothing to export");
  expect(m.file).toHaveBeenCalledOnce();
});

it("offers the open order the longest-waiting other one, never itself", async () => {
  m.phone = false;
  const at = { address: { street: "1 Main", city: "Toronto", state: "ON", zip: "M6G3H1", country: "CA" } };
  const waiting = (id: string, day: string) => order(id, { createdAt: `2026-12-${day}T12:00:00Z`, customer: { name: id, email: "a@example.com", ...at } });
  m.orders = [waiting("Oldest", "01"), waiting("Later", "10")];
  const show = async (id: string) => { const desk = createRoot(root); await act(async () => { desk.render(<OrdersDesk selectedId={id} onSelect={() => {}} />); }); return desk; };
  const first = await show("Oldest");
  expect(m.detail.nextToSend.order.id).toBe("Later");
  // Left mounted, it would draw again when the shop's settings arrive and answer for the desk under test.
  await act(async () => first.unmount());
  root = document.createElement("div"); document.body.replaceChildren(root);
  m.orders = [waiting("Oldest", "01")];
  await show("Oldest");
  expect(m.detail.nextToSend).toBeNull();
});
