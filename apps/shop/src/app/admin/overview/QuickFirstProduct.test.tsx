// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  createBook: vi.fn(async (book: any) => ({ id: "book-1", ...book })),
}));
const upload = vi.hoisted(() => ({
  uploadBookPhoto: vi.fn(async () => ({ url: "https://cdn.example/cover.webp", width: 800, height: 1000 })),
}));

vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../bookPhotoUpload", () => upload);
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { QuickFirstProduct } = await import("./QuickFirstProduct");

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
};

const pickPhoto = () => act(async () => {
  (URL as any).createObjectURL = vi.fn(() => "blob:preview");
  (URL as any).revokeObjectURL = vi.fn();
  const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { value: [new File(["img"], "cover.png", { type: "image/png" })], configurable: true });
  input.dispatchEvent(new Event("change", { bubbles: true }));
});

describe("QuickFirstProduct", () => {
  it("validates required fields in plain words before saving", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCreated = vi.fn();

    act(() => {
      root!.render(h(QuickFirstProduct, { sells: "books", onCreated }));
    });

    const form = document.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Add a photo");
    await pickPhoto();
    await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Give your book a title");
    expect(api.createBook).not.toHaveBeenCalled();
  });

  it("shows how many are for sale, and won't save an empty count", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => { root!.render(h(QuickFirstProduct, { sells: "books", onCreated: vi.fn(), later: { label: "Do this later", onClick: vi.fn() } })); });
    const set = (el: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
    const stock = document.querySelector<HTMLInputElement>("input[inputmode=numeric]")!;
    expect(stock.value).toBe("1");
    await pickPhoto();
    await act(async () => {
      set(document.querySelector<HTMLInputElement>("input[maxlength='200']")!, "Field Notes");
      set(document.querySelector<HTMLInputElement>("input[inputmode=decimal]")!, "22");
      set(stock, "");
    });
    await act(async () => { document.querySelector<HTMLButtonElement>("[data-wizard-primary]")!.click(); });
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Say how many you have");
    // One main button and one way to put it off, in the opener's own bar.
    expect([...document.querySelectorAll("[data-wizard-actions] button")].map(b => b.textContent)).toEqual(["Do this later", "Save and continue"]);
  });

  it("uploads the photo and creates a published product", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCreated = vi.fn();

    act(() => {
      root!.render(h(QuickFirstProduct, { sells: "books", onCreated }));
    });

    const titleInput = document.querySelector<HTMLInputElement>("input[maxlength='200']")!;
    const priceInput = document.querySelector<HTMLInputElement>("input[inputmode=decimal]")!;
    const stockInput = document.querySelector<HTMLInputElement>("input[inputmode=numeric]")!;
    await pickPhoto();
    act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "Add a description")!.click());
    const descInput = document.querySelector<HTMLTextAreaElement>("textarea")!;

    await act(async () => {
      const setVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setVal.call(titleInput, "Field Notes");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
      setVal.call(priceInput, "22.50");
      priceInput.dispatchEvent(new Event("input", { bubbles: true }));
      setVal.call(stockInput, "3");
      stockInput.dispatchEvent(new Event("input", { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(descInput, "A short handbook.");
      descInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const form = document.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(upload.uploadBookPhoto).toHaveBeenCalledTimes(1);
    expect(api.createBook).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Field Notes",
        retailPrice: 22.5,
        stockLevel: 3,
        description: "A short handbook.",
        status: "published",
        coverImage: "https://cdn.example/cover.webp",
      }),
    );
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "book-1", status: "published" }));
  });
});
