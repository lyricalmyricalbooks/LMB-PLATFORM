// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { RepeatDeliveries } from "./RepeatDeliveries";
import { repeatsApi, type RepeatRow } from "./repeatsApi";

vi.mock("../ordersStore", () => ({ loadOrderBooks: async () => [] }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => [{ id: "o7", paymentStatus: "paid", items: [] }], invalidateOrders: () => {} }));
vi.mock("../BatchLabelsDialog", () => ({ BatchLabelsDialog: () => null }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const row: RepeatRow = { id: "r1", state: "active", every: "1m", nextDay: "2027-01-24", lines: [{ id: "tea", title: "Tea", quantity: 1, price: 10 }], beforeTaxMinor: 1000, monthlyMinor: 1000, currency: "CAD", count: 1, upcoming: ["2027-01-24"], name: "Dana", email: "dana@example.com", firstOrderId: "o7", lastOrderId: "o7", lastSentDay: "2026-12-24", dueDay: "2027-01-24", problem: null };
let root: ReturnType<typeof createRoot> | undefined;
const openOrder = vi.fn(), products = vi.fn();
async function open(deliveries: RepeatRow[] | null) {
  repeatsApi.list = async () => { if (!deliveries) throw new Error("offline"); return { today: "2026-12-24", currency: "CAD", deliveries, more: false }; };
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(<RepeatDeliveries onOpenOrder={openOrder} onOpenOrders={() => {}} onOpenProducts={products} />));
}
const press = (words: string) => act(async () => { [...document.querySelectorAll<HTMLElement>("button, [role=menuitem]")].find((b) => b.textContent?.trim() === words)!.click(); });
afterEach(async () => { await act(async () => root?.unmount()); document.body.replaceChildren(); vi.clearAllMocks(); });

test("nobody yet: says how to start and opens the products", async () => {
  await open([]);
  await press("Choose a product");
  expect(products).toHaveBeenCalled();
});

test("a list that can't be read says so and offers another try", async () => {
  await open(null);
  expect(document.body.textContent).toContain("couldn't be loaded");
});

test("today's labels: an order that isn't packed yet is opened instead of an empty label window", async () => {
  await open([row]);
  await press("Print today's labels");
  expect(openOrder).toHaveBeenCalledWith("o7");
});

test("stopping asks first, then shows the row as stopped", async () => {
  repeatsApi.change = vi.fn(async () => ({ ...row, state: "ended" as const, nextDay: "", upcoming: [] }));
  await open([row]);
  await press("More");
  await press("Stop");
  expect(repeatsApi.change).not.toHaveBeenCalled();
  await press("Stop them");
  expect(repeatsApi.change).toHaveBeenCalledWith("r1", "stop");
  expect(document.querySelector(".rd-rows")!.textContent).toContain("Stopped");
});
