// @vitest-environment jsdom
import { act, createElement as h, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlockListFieldEditor, SectionFieldEditor } from "../ThemeEditorExtensions";

const mockApi = vi.hoisted(() => ({
  getPosts: vi.fn().mockResolvedValue([]),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
}));

vi.mock("../api", () => ({ adminApi: mockApi }));
vi.mock("../shopHelper", () => ({ useAiWriter: () => false }));
vi.mock("./StudioAiRewrite", () => ({ StudioAiRewrite: () => null }));
vi.mock("../../components/QuillEditor", () => {
  const MockQuillEditor = forwardRef<any, any>(({ onReady, prepare }, ref) => {
    const stateRef = useRef<any>(null);
    if (!stateRef.current) {
      const rootEl = document.createElement("div");
      const img = document.createElement("img");
      img.src = "https://example.com/pic.jpg";
      img.setAttribute("alt", "Store window");
      rootEl.appendChild(img);
      const listeners = new Map<string, Set<(...args: any[]) => void>>();
      const mockCtor = {
        import: (name: string) => (name === "ui/icons" ? {} : class {}),
        register: vi.fn(),
        find: () => ({}),
      };
      const quill = {
        root: rootEl,
        on: (ev: string, fn: (...args: any[]) => void) => {
          if (!listeners.has(ev)) listeners.set(ev, new Set());
          listeners.get(ev)!.add(fn);
        },
        off: (ev: string, fn: (...args: any[]) => void) => listeners.get(ev)?.delete(fn),
        getSelection: () => null,
        getContents: () => ({ ops: [{ insert: { image: "https://example.com/pic.jpg" }, attributes: { alt: "Store window" } }] }),
        getFormat: () => ({}),
        getIndex: () => 0,
        formatText: vi.fn(),
        formatLine: vi.fn(),
        deleteText: vi.fn(),
        focus: vi.fn(),
        setSelection: (index: number, length = 0) => {
          for (const fn of listeners.get("selection-change") || []) fn({ index, length });
        },
      };
      stateRef.current = { rootEl, mockCtor, quill };
    }
    const readySent = useRef(false);
    useImperativeHandle(ref, () => ({ getEditor: () => stateRef.current.quill }));
    useEffect(() => {
      if (readySent.current) return;
      readySent.current = true;
      prepare?.(stateRef.current.mockCtor);
      onReady?.();
    }, [onReady, prepare]);
    return h("div", {
      className: "mock-quill",
      ref: (el: HTMLDivElement | null) => {
        if (el && !el.contains(stateRef.current.rootEl)) el.appendChild(stateRef.current.rootEl);
      },
    });
  });
  return { QuillEditor: MockQuillEditor };
});

import { PageBodyEditor } from "./PageBodyEditor";
import { StudioJournal } from "./StudioJournal";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const mount = async (node: any) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(node); });
  return host;
};

afterEach(async () => {
  await act(async () => { root?.unmount(); });
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
  mockApi.getPosts.mockResolvedValue([]);
});

describe("Round 2 Studio controls polish", () => {
  it("renders SectionFieldEditor inputs with studio-field-input, resize-y, and wired labels", async () => {
    const host = await mount(h("div", null,
      h(SectionFieldEditor, { field: { key: "heading", label: "Heading", kind: "text" }, value: "Hi", onChange: vi.fn() }),
      h(SectionFieldEditor, { field: { key: "note", label: "Note", kind: "textarea" }, value: "Body", onChange: vi.fn() }),
      h(SectionFieldEditor, { field: { key: "count", label: "Count", kind: "number" }, value: 3, onChange: vi.fn() }),
      h(SectionFieldEditor, { field: { key: "when", label: "When", kind: "date" }, value: "", onChange: vi.fn() }),
    ));
    for (const labelText of ["Heading", "Note", "Count", "When"]) {
      const label = [...host.querySelectorAll("label")].find(l => l.textContent === labelText)!;
      expect(label).toBeTruthy();
      const ctrl = host.querySelector(`#${CSS.escape(label.htmlFor)}`)!;
      expect(ctrl).toBeTruthy();
      expect(ctrl.className).toContain("studio-field-input");
      expect(ctrl.className).not.toContain("outline-none");
    }
    const textarea = host.querySelector("textarea")!;
    expect(textarea.className).toContain("resize-y");
    expect(textarea.className).not.toContain("resize-none");
  });

  it("supports aria-expanded, keyboard focal-point adjustment, Reset, sliders, and studio-toggle in ImageStyleControls", async () => {
    const onPatch = vi.fn();
    const record = { hero__focalX: 50, hero__focalY: 50, hero__overlayOpacity: 0.25, hero__zoom: 120, hero__hoverZoom: false };
    const host = await mount(h(SectionFieldEditor, {
      field: { key: "hero", label: "Hero photo", kind: "image" },
      value: "https://example.com/hero.jpg",
      settings: record,
      onChange: vi.fn(),
      onPatch,
    }));

    const toggle = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Image style"))!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await act(async () => { toggle.click(); });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-controls")).toBeTruthy();

    const pad = host.querySelector<HTMLElement>(".studio-focal-pad")!;
    expect(pad).toBeTruthy();
    await act(async () => {
      pad.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    });
    expect(onPatch).toHaveBeenCalledWith({ hero__focalX: 55, hero__focalY: 50 });

    await act(async () => {
      pad.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true, cancelable: true }));
    });
    expect(onPatch).toHaveBeenCalledWith({ hero__focalX: 50, hero__focalY: 49 });

    await act(async () => {
      root!.render(h(SectionFieldEditor, {
        field: { key: "hero", label: "Hero photo", kind: "image" },
        value: "https://example.com/hero.jpg",
        settings: { ...record, hero__focalX: 70, hero__focalY: 30 },
        onChange: vi.fn(),
        onPatch,
      }));
    });
    await act(async () => {
      pad.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    });
    expect(onPatch).toHaveBeenCalledWith({ hero__focalX: 50, hero__focalY: 50 });

    const resetBtn = [...host.querySelectorAll("button")].find(b => b.textContent === "Reset")!;
    expect(resetBtn).toBeTruthy();
    await act(async () => { resetBtn.click(); });
    expect(onPatch).toHaveBeenCalledWith({ hero__focalX: 50, hero__focalY: 50 });

    const sliders = [...host.querySelectorAll<HTMLInputElement>('input[type="range"]')];
    expect(sliders.length).toBe(2);
    expect(sliders.every(s => s.classList.contains("studio-row-slider"))).toBe(true);

    const hoverSwitch = host.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Hover zoom"]')!;
    expect(hoverSwitch.className).toContain("studio-toggle");
    expect(hoverSwitch.getAttribute("aria-checked")).toBe("false");
    await act(async () => { hoverSwitch.click(); });
    expect(onPatch).toHaveBeenCalledWith({ hero__hoverZoom: true });
  });

  it("renders accessible labels, disambiguated Remove buttons, and studio-list-add in BlockListFieldEditor", async () => {
    const onChange = vi.fn();
    const host = await mount(h(BlockListFieldEditor, {
      field: { key: "features", label: "Features", kind: "list", itemLabel: "Feature" },
      value: ["Fast shipping", "Gift wrap"],
      onChange,
    }));

    expect(host.querySelector('input[aria-label="Features 1"]')).toBeTruthy();
    expect(host.querySelector('input[aria-label="Features 2"]')).toBeTruthy();
    expect(host.querySelector('button[aria-label="Remove feature 1"]')).toBeTruthy();
    expect(host.querySelector('button[aria-label="Remove feature 2"]')).toBeTruthy();

    const addBtn = host.querySelector<HTMLButtonElement>(".studio-list-add")!;
    expect(addBtn.textContent).toContain("Add feature");
    await act(async () => { addBtn.click(); });
    expect(onChange).toHaveBeenCalledWith(["Fast shipping", "Gift wrap", ""]);

    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="Remove feature 1"]')!.click();
    });
    expect(onChange).toHaveBeenCalledWith(["Gift wrap"]);
  });

  it("wires structured BlockListFieldEditor labels and add/remove controls", async () => {
    const onChange = vi.fn();
    const host = await mount(h(BlockListFieldEditor, {
      field: {
        key: "links",
        label: "Links",
        kind: "list",
        itemLabel: "Link",
        itemFields: [{ key: "label", label: "Text" }],
      },
      value: [{ label: "Home" }],
      onChange,
    }));
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Link 1 · Text"]')!;
    expect(input.className).toContain("studio-field-input");
    expect(host.querySelector('button[aria-label="Remove link 1"]')?.className).toContain("studio-icon-btn-danger");
    await act(async () => { host.querySelector<HTMLButtonElement>(".studio-list-add")!.click(); });
    expect(onChange).toHaveBeenCalledWith([{ label: "Home" }, { label: "" }]);
  });

  it("validates blank Journal title with alert and focus, switches languages with aria-pressed, and clears search", async () => {
    mockApi.getPosts.mockResolvedValue([
      { id: "p1", title: "Spring books", slug: "spring-books", status: "published", publishedAt: "2026-03-01T12:00:00Z", tags: [] },
    ]);
    const host = await mount(h(StudioJournal, { say: vi.fn(), languages: ["en", "fr"] }));
    await act(async () => { await Promise.resolve(); });

    const search = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "Spring");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const clearBtn = host.querySelector<HTMLButtonElement>(".studio-search-clear")!;
    expect(clearBtn.getAttribute("aria-label")).toBe("Clear search");
    await act(async () => { clearBtn.click(); });
    expect(search.value).toBe("");

    const newBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("New post"))!;
    await act(async () => { newBtn.click(); });

    const langBtns = [...host.querySelectorAll<HTMLButtonElement>(".studio-segments button")];
    expect(langBtns.map(b => b.getAttribute("aria-pressed"))).toEqual(["true", "false"]);
    await act(async () => { langBtns[1].click(); });
    expect(langBtns.map(b => b.getAttribute("aria-pressed"))).toEqual(["false", "true"]);

    const titleLabel = [...host.querySelectorAll("label")].find(l => l.textContent?.includes("Title"))!;
    const titleInput = host.querySelector<HTMLInputElement>(`#${CSS.escape(titleLabel.htmlFor)}`)!;
    expect(titleInput).toBeTruthy();

    const saveBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Save post"))!;
    await act(async () => { saveBtn.click(); });
    const alert = host.querySelector('[role="alert"]')!;
    expect(alert.className).toContain("studio-inline-alert");
    expect(alert.textContent).toContain("Add a title");
    expect(document.activeElement).toBe(titleInput);
    expect(titleInput.getAttribute("aria-invalid")).toBe("true");
  });

  it("shows a styled alert with Retry when Journal posts fail to load", async () => {
    mockApi.getPosts.mockRejectedValueOnce(new Error("offline"));
    const host = await mount(h(StudioJournal, { say: vi.fn() }));
    await act(async () => { await Promise.resolve(); });
    const alert = host.querySelector('[role="alert"]')!;
    expect(alert.className).toContain("studio-inline-alert");
    const retryBtn = [...alert.querySelectorAll("button")].find(b => b.textContent?.includes("Retry"))!;
    expect(retryBtn).toBeTruthy();
  });

  it("keeps Selected picture group role and wires Picture description label in PageBodyEditor", async () => {
    const host = await mount(h(PageBodyEditor, { value: '<img src="https://example.com/pic.jpg" alt="Store window">', onChange: vi.fn() }));
    const img = host.querySelector("img")!;
    await act(async () => { img.dispatchEvent(new MouseEvent("click", { bubbles: true })); });

    const group = host.querySelector('[role="group"][aria-label="Selected picture"]')!;
    expect(group).toBeTruthy();
    const descLabel = [...group.querySelectorAll("label")].find(l => l.textContent?.includes("Picture description"))!;
    const descInput = group.querySelector<HTMLInputElement>(`#${CSS.escape(descLabel.htmlFor)}`)!;
    expect(descInput).toBeTruthy();
    expect(descInput.className).toContain("studio-field-input");
    expect(host.querySelector(".studio-body-stats")).toBeTruthy();
  });
});
