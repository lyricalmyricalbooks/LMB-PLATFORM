// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MixYourOwn } from "./MixYourOwn";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const books = vi.hoisted(() => ({ list: [] as any[] }));
vi.mock("./api", () => ({ adminApi: { getAllBooks: async () => books.list } }));

const pots = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, title: `Pot ${i}`, slug: `pot-${i}`, status: "published", categories: [i % 2 ? "Cups" : "Bowls"], photos: [{ url: `https://cdn.example/${i}.jpg`, alt: `Pot ${i}` }] }));
let root: Root | null = null, box: HTMLDivElement;
const onUse = vi.fn(), onPreview = vi.fn(), onClose = vi.fn();
const button = (name: string | RegExp) => [...box.querySelectorAll("button")].find((b) => { const n = b.getAttribute("aria-label") || b.textContent || ""; return typeof name === "string" ? n.includes(name) : name.test(n); })!;
const names = () => [...box.querySelectorAll('[data-testid="mix-card"] strong')].map((e) => e.textContent);
const click = (el: Element) => act(async () => { (el as HTMLElement).click(); });
const open = async (over: any = {}) => {
  root = createRoot(box);
  await act(async () => { root!.render(<MixYourOwn settings={{ info: { name: "Fern & Kiln" }, design: {} }} sells="other" showAs={{ kind: "products" }} onUse={onUse} onPreview={onPreview} onClose={onClose} {...over} />); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
};

beforeEach(() => { box = document.createElement("div"); document.body.append(box); books.list = pots; vi.clearAllMocks(); });
afterEach(async () => { await act(async () => { root?.unmount(); }); box.remove(); document.head.querySelectorAll("link").forEach((l) => l.remove()); });

describe("Mix your own, on Online store", () => {
  it("shows three finished websites, and Use this hands over the one picked", async () => {
    await open();
    expect(new Set(names()).size).toBe(3);
    await click(button("Use Four photos"));
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onUse.mock.calls[0][0]).toMatchObject({ id: "mix-your-own", global: { backgroundColor: "#fbfaf6" } });
    await click(button("Preview Four photos"));
    expect(onPreview.mock.calls[0][0]).toEqual(onUse.mock.calls[0][0]);
  });

  it("a colour, a feel and three more each change what is shown", async () => {
    await open();
    const first = names();
    await click(button("Show me three more"));
    expect(names()).not.toEqual(first);
    await click([...box.querySelectorAll('input[name="mix-colour"]')][3]);
    await click([...box.querySelectorAll('input[name="mix-feel"]')][2]);
    await click(button(/^Use /));
    expect(onUse.mock.calls[0][0].global).toMatchObject({ backgroundColor: "#17181a", headingFont: "Unbounded" });
  });

  it("Something else opens a box for the owner's own words", async () => {
    await open();
    expect(box.querySelector(".rp-mix-other")).toBeNull();
    await click(button("Something else"));
    expect(box.querySelector<HTMLInputElement>(".rp-mix-other input")).toBeTruthy();
  });

  it("says when it shows sample products, and offers services shops no product choices", async () => {
    books.list = [];
    await open();
    expect(box.textContent).toContain("Shown with sample products until you add your own");
    await act(async () => { root?.unmount(); });
    await open({ sells: "hair", showAs: { kind: "services" } });
    expect(box.textContent).not.toContain("Categories");
    expect(box.textContent).not.toContain("your own products");
    expect(new Set(names()).size).toBe(3);
  });

  it("Escape closes it, but not while a preview is open over it", async () => {
    await open({ covered: true });
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => { root?.unmount(); });
    await open();
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
