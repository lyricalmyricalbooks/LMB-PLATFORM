// @vitest-environment jsdom
// Listing on Amazon against a pretend server: a barcode picks the page by itself, a guess waits for the owner, two choices
// never share a page, a choice left out stays out, and Amazon's own words stay on screen.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ marketplaces: vi.fn() }));
vi.mock("../api", () => ({ adminApi: api }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { ListOnPages } = await import("./ListOnPages");
const { marketById, samePage } = await import("./market");

const page = (n: string, title: string) => ({ page: n, title, by: "Moth", photo: "", link: `https://market.example/dp/${n}` });
const choice = (variantId: string, more: any = {}) => ({ variantId, name: variantId, price: 30, quantity: 2, page: "", sure: false, pages: [page("B000000001", "Shirt, red"), page("B000000002", "Shirt, blue")], ...more });
let root: Root | null = null;
let answer: any;
const onListed = vi.fn(), onClose = vi.fn();
beforeEach(() => {
  answer = { byPage: true, title: "Shirt", addLink: "https://market.example/add", closed: {}, choices: [choice("Red"), choice("Blue")] };
  api.marketplaces.mockImplementation(async (step: string, args: any) => {
    if (step === "list") return { listing: { productId: args.productId } };
    return args.variantId === undefined ? answer : { ...answer, choices: [choice(args.variantId, { pages: args.words === "nothing" ? [] : [page("B000000009", "Found shirt")] })] };
  });
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const text = () => document.body.textContent || "";
const click = async (el: HTMLElement) => { await act(async () => { el.click(); }); await flush(); };
const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim().startsWith(label))!;
const pick = (label: string) => click([...document.querySelectorAll<HTMLElement>(".mk-pick label")].find((l) => l.textContent?.includes(label))!);
const sent = (step: string) => api.marketplaces.mock.calls.filter(([s]) => s === step).map(([, a]) => a);
async function open(before?: any) {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root!.render(h(ListOnPages, { market: marketById("amazon")!, ids: ["shirt"], books: new Map([["shirt", { id: "shirt", title: "Shirt" }]]), listings: new Map(before ? [["shirt", before]] : []), ready: { state: "ready" }, price: (n: number) => `$${n}`, onListed, onClose })); });
  await flush();
}

describe("listing on Amazon", () => {
  it("waits for the owner to say which one it is, moves to the next choice, and leaves out what isn't picked", async () => {
    await open();
    expect(button("List it").disabled).toBe(true);
    await pick("Shirt, red");
    expect(button("Blue").getAttribute("aria-expanded")).toBe("true");
    expect(text()).toContain("Not picked, so it stays off");
    await click(button("List it"));
    expect(sent("list")).toEqual([{ place: "amazon", productId: "shirt", condition: "new", pages: { Red: "B000000001" } }]);
    expect(onClose).toHaveBeenCalledWith(1);
  });
  it("a picked choice can be left out again", async () => {
    await open();
    await pick("Shirt, red");
    await click(button("Red"));
    await pick("None of these");
    expect(button("List it").disabled).toBe(true);
  });
  it("never puts two choices on one page", async () => {
    await open();
    await pick("Shirt, red"); await pick("Shirt, red");
    expect(text()).toContain("Blue is on the same page as another choice");
    expect(button("List it").disabled).toBe(true);
    expect(samePage([{ variantId: "a", name: "A" }, { variantId: "b", name: "B" }], { a: "1", b: "" })).toBe("");
  });
  it("a matching barcode is ready to go, unless Amazon has to approve the shop first", async () => {
    answer.choices = [choice("", { name: "", page: "B000000001", sure: true })];
    await open();
    expect(button("List it").disabled).toBe(false);
    act(() => root!.unmount()); document.body.innerHTML = "";
    answer.closed = { B000000001: { ask: true, said: "No.", link: "https://market.example/ask" } };
    await open();
    expect(text()).toContain("Amazon wants to approve you for this page first");
    expect(button("List it").disabled).toBe(true);
  });
  it("looks with the owner's own words, says when nothing is there, and keeps Amazon's refusal on screen", async () => {
    answer.choices = [choice("", { name: "", pages: [] })];
    await open();
    const look = async (words: string) => {
      const box = document.querySelector<HTMLInputElement>(".mk-search input")!;
      await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, words); box.dispatchEvent(new Event("input", { bubbles: true })); });
      await click(button("Find"));
    };
    await look("nothing"); expect(text()).toContain("Amazon found nothing for that");
    await look("red shirt"); await pick("Found shirt");
    api.marketplaces.mockImplementationOnce(async () => { throw new Error("Amazon said: The price is too high."); });
    await click(button("List it"));
    expect(document.querySelector("[role=dialog] [role=alert]")?.textContent).toBe("It wasn't listed. Amazon said: The price is too high.");
    expect(onListed).not.toHaveBeenCalled();
  });
  it("changing a listing sends the pages it is on already", async () => {
    await open({ state: "on", title: "Shirt", condition: "used", lines: [{ variantId: "Red", price: 1, quantity: 1, page: "B000000002" }] });
    expect(sent("prepare")[0]).toMatchObject({ condition: "used", pages: { Red: "B000000002" } });
  });
});
