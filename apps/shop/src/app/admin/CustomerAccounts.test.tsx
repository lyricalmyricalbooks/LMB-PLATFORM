// @vitest-environment jsdom
// Settings › Customer accounts: the count is of people who bought, a changed switch saves only what changed, and a
// failed read or save says so without losing anything.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getSettings: vi.fn(), getAccountEmails: vi.fn(), saveCustomerAccounts: vi.fn() }));
const orders = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
vi.mock("./ordersCache", () => ({ getOrdersCached: orders.read }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { CustomerAccountsSettings, accountCount } = await import("./CustomerAccounts");

const bought = (email: string) => ({ id: email, paymentStatus: "paid", status: "paid", total: 10, createdAt: "2026-12-01T00:00:00.000Z", customer: { name: email, email }, items: [] });
let root: Root | null = null;
beforeEach(() => {
  api.getSettings.mockResolvedValue({ returns: { enabled: true, windowDays: 30 } });
  api.getAccountEmails.mockResolvedValue(new Set(["maya@example.com", "new@example.com"]));
  api.saveCustomerAccounts.mockReset().mockResolvedValue(undefined);
  orders.read.mockResolvedValue([bought("Maya@example.com"), bought("ben@example.com")]);
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const open = async () => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(h(CustomerAccountsSettings)));
  for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); });
};
const text = () => document.body.textContent || "";
const flip = (label: string) => act(async () => (document.querySelector(`[role="switch"][aria-label="${label}"]`) as HTMLButtonElement).click());
const press = (label: string) => act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label)!.click());

it("counts people who bought, and says who hasn't yet", async () => {
  expect(accountCount([{ key: "a" }, { key: "b" }], new Set(["a", "z"]))).toEqual({ withOne: 1, of: 2, notBoughtYet: 1 });
  await open();
  expect(text()).toContain("1 of 2");
  expect(text()).toContain("And 1 more who hasn't bought yet.");
  expect(text()).toContain("Open for 30 days");
});

it("saves a switch without touching the designer's own one, and sends that only when it changed", async () => {
  await open();
  await flip("Ask to cancel");
  await press("Save changes");
  expect(api.saveCustomerAccounts.mock.calls[0][0]).toEqual({ choices: expect.objectContaining({ askCancel: false, changeAddress: true, suggestions: false }) });
  await flip("Customer accounts");
  expect(text()).toContain("Nobody can sign in.");
  await press("Save changes");
  expect(api.saveCustomerAccounts.mock.calls[1][0].open).toBe(false);
});

it("keeps the changes when saving fails, and never shows a wrong count", async () => {
  api.getAccountEmails.mockRejectedValue(new Error("offline"));
  api.saveCustomerAccounts.mockRejectedValue(new Error("offline"));
  await open();
  expect(text()).toContain("The count couldn't be read just now.");
  await flip("Saved products");
  await press("Save changes");
  expect(document.querySelector('[aria-label="Saved products"]')?.getAttribute("aria-checked")).toBe("false");
  expect(text()).toContain("unsaved changes");
});

it("says when the website's header hides the way in, wherever the design keeps that choice", async () => {
  await open();
  expect(text()).not.toContain("hides the Account link");
  act(() => root?.unmount());
  api.getSettings.mockResolvedValue({ design: { hideHeaderAccount: false, storefront: { hideHeaderAccount: true } } });
  await open();
  expect(text()).toContain("Your website's header hides the Account link");
  await flip("Customer accounts");
  expect(text()).not.toContain("hides the Account link");
});
