// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioProductPart } from "./StudioProductPart";
import { StudioOutline } from "./StudioOutline";
import { productPageSections } from "../../features/site/pageParts";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let latest: any;
const notice = vi.fn();
function Harness({ initial, surface, type, text }: { initial: any; surface: string; type: string; text: string }) {
  const [design, setDesign] = useState(initial);
  const [piece, setPiece] = useState<string | null>(null);
  latest = design;
  const section = productPageSections(design, surface).find(s => s.type === type) as any;
  return h(StudioProductPart, {
    section, blockId: piece, design, surface, device: "desktop", scope: "all", pageLabel: "Product", onScope() {},
    change: (fn: any) => setDesign((d: any) => fn(d)), onNotice: notice, onPick: setPiece, readText: () => text, readKey: design,
    inside: [], onOpenInside() {}, renderField: ({ field }: any) => h("div", { key: field.key, "data-field": field.key }, field.label),
    onCopy() {}, onToggle() {}, onBack() {}, backLabel: "Product page", onClose() {},
  } as any);
}
async function mount(initial: any = {}, { surface = "productPage", type = "ProductMainSection", text = "" } = {}) {
  const el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  await act(async () => root!.render(h(Harness, { initial, surface, type, text })));
  return el;
}
const click = (n: Element | null | undefined) => act(async () => (n as HTMLElement).click());
const rows = (el: HTMLElement) => [...el.querySelectorAll("[data-studio-pieces] [data-piece-row]")].map(n => n.getAttribute("data-piece-row"));
const labelled = (el: HTMLElement, label: string) => [...el.querySelectorAll("[aria-label]")].find(n => n.getAttribute("aria-label") === label);
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; notice.mockClear(); });

describe("Photos and buying", () => {
  it("opens on its layouts and its pieces, with Add to bag always shown", async () => {
    const el = await mount();
    expect(el.querySelector("h2")?.textContent).toBe("Photos and buying");
    expect(el.querySelector("[data-layout=left]")?.getAttribute("aria-pressed")).toBe("true");
    expect(rows(el)).toEqual(["tag", "heading", "price", "divider", "formats", "buy", "divider", "details"]);
    expect(labelled(el, "Hide Category label")).toBeDefined();
    expect(labelled(el, "Hide Add to bag")).toBeUndefined();
    expect(labelled(el, "Hide Title")).toBeUndefined();
  });
  it("switches layout in one press, keeping the pieces", async () => {
    const el = await mount();
    await click(el.querySelector("[data-layout=top]"));
    expect(latest.productContentPosition).toBe("below");
    expect(el.querySelector("[data-layout=top]")?.getAttribute("aria-pressed")).toBe("true");
    expect(latest.productPage?.productInfoBlocks).toBeUndefined();
  });
  it("hides a piece and puts the standard order back", async () => {
    const el = await mount();
    await click(labelled(el, "Hide Category label"));
    expect(latest.productPage.productInfoBlocks.find((b: any) => b.type === "tag").hidden).toBe(true);
    expect(el.querySelector("[data-piece-row=tag]")?.textContent).toContain("Hidden");
    await click([...el.querySelectorAll("button")].find(b => b.textContent === "Back to the standard order"));
    expect(latest.productPage.productInfoBlocks).toBeUndefined();
  });
  it("adds a short note and opens its own fields; one back button leads up", async () => {
    const el = await mount();
    await click(el.querySelector(".studio-piece-add"));
    expect(el.querySelectorAll("[data-add-piece]")).toHaveLength(8);
    await click(el.querySelector("[data-add-piece=text]"));
    expect(el.querySelector("h2")?.textContent).toBe("Short note");
    expect(labelled(el, "Soft box behind it")?.getAttribute("aria-checked")).toBe("true");
    await click(labelled(el, "Soft box behind it"));
    expect(latest.productPage.productInfoBlocks.find((b: any) => b.type === "text").settings.box).toBe(false);
    await click(el.querySelector(".studio-back-pill"));
    expect(el.querySelector("h2")?.textContent).toBe("Photos and buying");
    expect(rows(el)).toContain("text");
  });
  it("the size guide and When it ships switch on what the shop already has instead of adding a second one", async () => {
    const el = await mount();
    await click(el.querySelector(".studio-piece-add"));
    await click(el.querySelector("[data-add-piece=shipBy]"));
    expect(latest.showPdpShipBy).toBe(true);
    expect(latest.productPage?.productInfoBlocks).toBeUndefined();
    expect(el.querySelector("h2")?.textContent).toBe("Add to bag");
    expect(notice).toHaveBeenCalled();
  });
  it("a second product page follows the main one until its pieces change, and can follow it again", async () => {
    const design = { alternateTemplates: { productPage: [{ id: "poetry", name: "Poetry" }] }, productPage: { productInfoBlocks: [{ id: "b", type: "buy" }, { id: "heading", type: "heading" }] } };
    const el = await mount(design, { surface: "productPage~poetry" });
    expect(rows(el)[0]).toBe("buy");
    await click(labelled(el, "Hide Price and stock") || labelled(el, "Show Price and stock"));
    expect(latest["productPage~poetry"].productInfoBlocks[0].type).toBe("buy");
    expect(latest.productPage.productInfoBlocks).toHaveLength(2);
    await click([...el.querySelectorAll("button")].find(b => b.textContent === "Use the main product page's pieces"));
    expect(latest["productPage~poetry"]?.productInfoBlocks).toBeUndefined();
  });
  it("You may also like opens in the same panel, with its short settings first", async () => {
    const el = await mount({}, { type: "ProductRelatedSection" });
    expect(el.querySelector("h2")?.textContent).toBe("You may also like");
    expect(el.querySelector("[data-layout]")).toBeNull();
    expect(el.querySelector("[data-field=relatedByArtist]")).not.toBeNull();
  });
});

describe("the page's built-in parts in the list", () => {
  it("Photos and buying is locked; the others hide and move, and none can be copied or removed", async () => {
    const el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
    const sections = [...productPageSections({}, "productPage"), { id: "own", type: "RichTextSection", visible: true, settings: {} }] as any;
    const no = () => {};
    await act(async () => root!.render(h(StudioOutline, { sections, selectedId: null, blockId: null, onSelect: no, onReorder: no, onPatch: no, onAdd: no, onAddBlock: no, onDuplicate: no, onDelete: no, onToggle: no, onRename: no, notes: { "pdp-reviews": "Shown with the description" } } as any)));
    const row = (name: string) => [...el.querySelectorAll(".studio-tree-row")].find(r => r.querySelector("strong")?.textContent === name)!;
    expect(row("Photos and buying").querySelector("[aria-label='Always on this page']")).not.toBeNull();
    expect(row("Photos and buying").querySelector("[aria-label='Hide section']")).toBeNull();
    expect(row("You may also like").querySelector("[aria-label='Hide section']")).not.toBeNull();
    expect(row("Reviews").textContent).toContain("Shown with the description");
    for (const name of ["Photos and buying", "You may also like", "Reviews", "Recently viewed"]) expect(row(name).textContent, name).not.toMatch(/Duplicate|Remove/);
    expect(el.textContent).toMatch(/Duplicate/);
  });
});
