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
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Give your book a title");
    expect(api.createBook).not.toHaveBeenCalled();
  });

  it("uploads the photo and creates a published product", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCreated = vi.fn();
    (URL as any).createObjectURL = vi.fn(() => "blob:preview");
    (URL as any).revokeObjectURL = vi.fn();

    act(() => {
      root!.render(h(QuickFirstProduct, { sells: "books", onCreated }));
    });

    const titleInput = document.querySelector<HTMLInputElement>("input[type=text]")!;
    const priceInput = document.querySelector<HTMLInputElement>("input[type=number]")!;
    const fileInput = document.querySelector<HTMLInputElement>("input[type=file]")!;
    const descInput = document.querySelector<HTMLTextAreaElement>("textarea")!;

    await act(async () => {
      const setVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setVal.call(titleInput, "Field Notes");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
      setVal.call(priceInput, "22.50");
      priceInput.dispatchEvent(new Event("input", { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(descInput, "A short handbook.");
      descInput.dispatchEvent(new Event("input", { bubbles: true }));
      const file = new File(["img"], "cover.png", { type: "image/png" });
      Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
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
        description: "A short handbook.",
        status: "published",
        coverImage: "https://cdn.example/cover.webp",
      }),
    );
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "book-1", status: "published" }));
  });
});
