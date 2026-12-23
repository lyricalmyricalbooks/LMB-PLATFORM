// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MakerPage } from "./MakerPage";

const functionFetch = vi.hoisted(() => vi.fn());
vi.mock("../../lib/functionsBase", () => ({ functionFetch }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const view = {
  name: "Rosa Field", shop: "Moth Press", payday: "2027-01-15", year: 2026, copies: 3, months: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], checking: false,
  titles: [{ title: "The Quiet Field", copies: 3, earned: 30, currency: "CAD", cover: "" }], owed: [{ currency: "CAD", amount: 142 }], paid: [],
};
const answer = (status: number, body: unknown) => functionFetch.mockResolvedValue({ ok: status === 200, status, json: async () => body });
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); functionFetch.mockReset(); });
async function open(status: number, body: unknown) {
  answer(status, body);
  await act(async () => root.render(<MakerPage token="t" design={{}} />));
  return host.textContent || "";
}

it("shows what the maker is owed, when, and what sold", async () => {
  const text = await open(200, view);
  for (const words of ["Moth Press owes you", "$142.00", "To be paid on", "3 sold in 2026"]) expect(text).toContain(words);
  expect(JSON.parse(functionFetch.mock.calls[0][1].body)).toEqual({ action: "makerPageView", token: "t" });
});

it("says the maker owes the shop, with no payday beside it", async () => {
  const text = await open(200, { ...view, owed: [{ currency: "CAD", amount: -12.5 }] });
  expect(text).toContain("You owe Moth Press$12.50");
  expect(text).not.toContain("To be paid on");
});

it("gives no amount while the numbers are being checked", async () => {
  expect(await open(200, { ...view, checking: true, owed: [] })).toContain("We're checking what you're owed");
});

it("a closed link asks for a new one", async () => {
  expect(await open(404, { code: "not_found" })).toContain("isn't open any more");
  expect(host.querySelector("button")).toBeNull();
});

it("a failed load can be tried again", async () => {
  await open(502, {});
  answer(200, view);
  await act(async () => host.querySelector("button")!.click());
  expect(host.textContent).toContain("$142.00");
});
