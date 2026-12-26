// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { OrderPanel, type OrderPanelKind } from "./OrderPanels";
import { sendOrderAsk } from "./orderAsk";

vi.mock("./orderAsk", () => ({ sendOrderAsk: vi.fn() }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const order = {
  id: "o1", orderId: "1001", paymentStatus: "paid", status: "completed", fulfillmentStatus: "delivered", deliveredAt: new Date().toISOString(),
  items: [{ id: "a", title: "Mug", price: 20, quantity: 3 }, { id: "b", title: "Bowl", price: 12, quantity: 1 }],
  customer: { address: { street: "1 Old Road", city: "Halifax", state: "NS", zip: "B3H 1A1", country: "Canada" } },
};
let root: ReturnType<typeof createRoot> | undefined;
const updated = vi.fn();
const closed = vi.fn();
async function open(kind: OrderPanelKind, data: any = order) {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(<OrderPanel kind={kind} design={{}} order={data} books={[]} returns={{ enabled: true, windowDays: 30 }} formatPrice={(n) => `$${n}`} onUpdated={updated} onClose={closed} />));
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const choose = (el: HTMLSelectElement | HTMLInputElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});
const submit = () => act(async () => { $("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

beforeEach(() => { window.matchMedia = (() => ({ matches: false })) as any; vi.mocked(sendOrderAsk).mockResolvedValue({ order: { customerRequest: { status: "open" } } } as any); });
afterEach(async () => { await act(async () => root?.unmount()); root = undefined; document.body.replaceChildren(); vi.clearAllMocks(); });
// Sending moves the keyboard focus a moment after the panel closes: let that happen before the page goes away.
afterAll(() => new Promise((done) => setTimeout(done, 80)));

test("a return sends the ticked items, how many, why and the wish, and names the amount", async () => {
  await open("return");
  await act(async () => $<HTMLInputElement>("input[type=checkbox]").click());
  await choose($<HTMLSelectElement>(".fm-ask-lines select"), "2");
  await choose($<HTMLSelectElement>("#fm-ask-why"), "damaged");
  await act(async () => document.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].click());
  expect($(".fm-ask-send button").textContent).toMatch(/40/);
  await submit();
  expect(sendOrderAsk).toHaveBeenCalledWith(order, undefined, expect.objectContaining({ action: "orderRequest", type: "return", returnItems: [{ index: 0, quantity: 2 }], reason: "damaged", wants: "gift_card" }));
  expect(updated).toHaveBeenCalledWith(expect.objectContaining({ id: "o1", customerRequest: { status: "open" } }));
  expect(closed).toHaveBeenCalled();
});

test("nothing ticked is asked about before anything is sent", async () => {
  await open("return");
  await submit();
  expect(sendOrderAsk).not.toHaveBeenCalled();
  expect($("[role=alert]").textContent).toBeTruthy();
});

test("no amount is promised when a discount or gift card paid part of it", async () => {
  await open("return", { ...order, discount: 5 });
  await act(async () => $<HTMLInputElement>("input[type=checkbox]").click());
  expect($(".fm-ask-send button").textContent).not.toMatch(/\d/);
});

test("a new address keeps the province and country the delivery was priced for", async () => {
  await open("address");
  await choose($<HTMLInputElement>('input[autocomplete="address-line1"]'), "9 New Street");
  await submit();
  expect(sendOrderAsk).toHaveBeenCalledWith(order, undefined, { action: "orderAddress", address: expect.objectContaining({ street: "9 New Street", state: "NS", country: "Canada" }) });
});

test("a refusal stays in the panel in the shop's words", async () => {
  vi.mocked(sendOrderAsk).mockResolvedValue({ error: "already_packed" } as any);
  await open("address");
  await submit();
  expect($("[role=alert]").textContent).toBeTruthy();
  expect(closed).not.toHaveBeenCalled();
});
