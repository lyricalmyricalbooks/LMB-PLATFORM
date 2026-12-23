// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StockistPage } from "./StockistPage";

const functionFetch = vi.hoisted(() => vi.fn());
vi.mock("../../lib/functionsBase", () => ({ functionFetch }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const title = (bookId: string, name: string, had: number, price: number) => ({ bookId, title: name, cover: "", had, price, rate: 40, currency: "CAD" });
const page = { name: "Corner Books", shop: "Moth Press", canPay: true, count: null, more: null, titles: [title("a", "Low Tide", 6, 24), title("b", "Night Buses", 5, 18)] };
const answer = (status: number, body: unknown) => functionFetch.mockResolvedValueOnce({ ok: status === 200, status, json: async () => body });
const sentBody = () => JSON.parse(functionFetch.mock.calls.at(-1)![1].body);
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); window.scrollTo = vi.fn() as any; });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); functionFetch.mockReset(); });
const open = async (body: unknown = page, status = 200) => { answer(status, body); await act(async () => root.render(<StockistPage token="t" design={{}} />)); };
const press = async (label: string) => {
  const button = [...host.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === label || b.textContent?.trim() === label);
  if (!button) throw new Error(`no button ${label}: ${host.textContent}`);
  await act(async () => button.click());
};

it("works out what they owe as they count, and sends the count without paying", async () => {
  await open();
  expect(host.textContent).toContain("You sold 0");
  for (let i = 0; i < 4; i++) await press("− Low Tide");
  for (let i = 0; i < 3; i++) await press("− Night Buses");
  for (const words of ["You sold 7", "$150.00", "You keep 40%", "$60.00", "For Moth Press", "Pay $90.00 by card"]) expect(host.textContent).toContain(words);
  answer(200, { count: { id: 9, copies: 7, totals: [{ currency: "CAD", sales: 150, keep: 60, due: 90 }], lines: [{ title: "Low Tide", sold: 4 }], paid: false, added: false, payable: true }, url: "" });
  await press("Send the count, pay later");
  expect(sentBody()).toMatchObject({ action: "stockistPage", op: "count", left: { a: 2, b: 2 }, had: { a: 6, b: 5 }, due: [{ currency: "CAD", due: 90 }], pay: false, replaces: null });
  expect(host.textContent).toContain("Thanks, Moth Press has your count");
  expect(host.textContent).toContain("Pay $90.00 by card");
});

it("a paid count says so and can't be changed", async () => {
  await open({ ...page, count: { id: 9, copies: 7, totals: [{ currency: "CAD", sales: 150, keep: 60, due: 90 }], lines: [], paid: true, added: false, payable: true } });
  expect(host.textContent).toContain("Paid. Thank you!");
  expect(host.textContent).not.toContain("Count again");
});

it("a shelf that changed meanwhile is read again and says so", async () => {
  await open();
  await press("− Low Tide");
  answer(409, { code: "changed" });
  answer(200, { ...page, titles: [title("a", "Low Tide", 5, 24)] });
  await press("Send the count, pay later");
  expect(host.textContent).toContain("Something changed while you were counting");
  expect(host.textContent).toContain("You had 5");
});

it("asks for more", async () => {
  await open();
  await press("Ask for more");
  await press("+ Low Tide");
  answer(200, { more: { lines: [{ title: "Low Tide", qty: 1 }] } });
  await press("Send");
  expect(sentBody()).toMatchObject({ op: "more", want: { a: 1 } });
  expect(host.textContent).toContain("You asked for 1 Low Tide.");
});

it("a closed link asks for a new one", async () => {
  await open({ code: "not_found" }, 404);
  expect(host.textContent).toContain("isn't open any more");
});
