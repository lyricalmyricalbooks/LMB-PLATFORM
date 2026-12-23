// @vitest-environment jsdom
import { createRequire } from "node:module";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { adminApi } from "./api";
import { DEFAULT_SETTINGS } from "./customerEmail";
import { previewProductCard, sampleDrop } from "./emailPreviewData";
import { takeNextEmail } from "./emailMoments";
import { priceDrop } from "./priceDrop";
import { PriceDropOffer } from "./PriceDropOffer";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
const live = { id: "b1", title: "Low Tide", status: "published", retailPrice: 24 };
const sale = { ...live, isOnSale: true, salePrice: 18 };
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; window.location.hash = ""; });

test("the words, rules and drawing match the server's", () => {
  expect(DEFAULT_SETTINGS.price_drop).toEqual(require("../../../functions/priceDrop.js").PRICE_DROP_TEMPLATE);
  const card = { title: "Odes", photo: "https://x.example/o.jpg", price: "$18.00", was: "$24.00", note: "Until Sunday" };
  expect(previewProductCard(card, "light", "https://s.example/o")).toBe(require("../../../functions/stillThinking.js").productCard({ ...card, url: "https://s.example/o", theme: "light", escapeHtml: String }));
  expect(sampleDrop({ title: "", photo: "", price: "CA$35.00" })).toEqual({ was: "CA$44.00", off: "CA$9" });
});

test("a drop counts only on something live, in stock, and lower in every version", () => {
  expect(priceDrop(live, sale)).toEqual({ was: 24, price: 18, off: 6, percent: 25 });
  expect(priceDrop(live, { ...live, retailPrice: 30 })).toBeNull();
  expect(priceDrop({ ...live, status: "draft" }, sale)).toBeNull();
  expect(priceDrop(live, { ...sale, saleStartsAt: "2999-01-01" })).toBeNull();
  expect(priceDrop({ ...live, trackInventory: true, stockLevel: 0 }, { ...sale, trackInventory: true, stockLevel: 0 })).toBeNull();
  const v = (a: number, b: number, extra: any[] = []) => ({ ...live, variants: [{ id: "s", price: a }, { id: "l", price: b }, ...extra] });
  expect(priceDrop(v(20, 30), v(15, 25))).toMatchObject({ was: 20, price: 15 });
  expect(priceDrop(v(20, 30), v(15, 30))).toBeNull();
  expect(priceDrop(v(20, 30), v(20, 30, [{ id: "xs", price: 5 }]))).toBeNull();
});

async function show(who: any, form: any = sale) {
  vi.spyOn(adminApi, "getPriceDropPeople").mockResolvedValue({ on: true, people: 17, initials: ["A"], address: true, dropPercent: 10, everyDays: 30, ...who });
  vi.spyOn(adminApi, "getNotificationSettings").mockResolvedValue({} as any);
  vi.spyOn(adminApi, "getSettings").mockResolvedValue({ info: { name: "Moth Press" } } as any);
  const host = document.body.appendChild(document.createElement("div"));
  const onSave = vi.fn();
  await act(async () => { createRoot(host).render(<PriceDropOffer bookId="b1" live={live} form={form} busy={false} onSave={onSave} />); });
  await act(async () => { await Promise.resolve(); });
  const press = (name: string) => act(async () => { [...host.querySelectorAll("button")].find((b) => b.textContent === name)!.click(); });
  return { host, onSave, press };
}

test("the owner chooses: tell them, or just save", async () => {
  const { host, onSave, press } = await show({});
  expect(host.textContent).toContain("less?");
  expect(host.querySelector("iframe")!.getAttribute("srcdoc")).toContain("24.00");
  await press("Save and tell 17 people");
  await press("Just save");
  expect(onSave.mock.calls).toEqual([[24], [null]]);
  await press("Change these");
  expect(takeNextEmail()).toMatchObject({ id: "price_drop", back: { hash: "catalog/book/b1" } });
});

test("quiet when nobody saved it, the drop is small, or the price didn't move; one line while it's off", async () => {
  expect((await show({ people: 0 })).host.textContent).toBe("");
  expect((await show({ dropPercent: 30 })).host.textContent).toBe("");
  expect((await show({}, live)).host.textContent).toBe("");
  const off = await show({ on: false, people: 0 });
  expect(off.host.querySelector("section")).toBeNull();
  expect(off.host.textContent).toContain("Turn on this email");
  expect((await show({ address: false })).host.textContent).toContain("Add your address");
});
