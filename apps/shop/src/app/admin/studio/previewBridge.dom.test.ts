// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PREVIEW_BRIDGE_SOURCE } from "./previewBridge";

// Runs the real bridge string in a page and checks what it reports to Studio.
const sent: any[] = [];
beforeAll(() => {
  (window as any).requestAnimationFrame ??= (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0);
  Element.prototype.scrollIntoView = () => {};
  vi.spyOn(window, "postMessage").mockImplementation(((d: any) => { sent.push(d); }) as any);
  document.body.innerHTML = `
    <div data-studio-target="style:colors" data-studio-label="Page background">
      <header data-studio-target="style:header|copy:Header" data-studio-label="Header"><span data-studio-target="style:logo" data-studio-label="Logo">L</span></header>
      <section data-fm-section="hero"><h1>Hello</h1></section>
      <div data-studio-target="style:products" data-studio-label="Product grid"></div>
      <footer data-store-region="footerPanel" data-studio-target="style:footer|copy:Footer" data-studio-label="Footer"></footer>
    </div>`;
  new Function(PREVIEW_BRIDGE_SOURCE)();
});
afterEach(() => { sent.length = 0; });
afterAll(async () => { await new Promise(r => setTimeout(r, 0)); window.dispatchEvent(new Event("pagehide")); });
const fromStudio = (data: any) => window.dispatchEvent(new MessageEvent("message", { data, origin: location.origin, source: window }));

describe("preview bridge page structure", () => {
  it("reports every section and built-in part in page order, with its zone", () => {
    fromStudio({ type: "SCAN_STRUCTURE" });
    const msg = sent.find(m => m.type === "STRUCTURE");
    expect(msg).toBeTruthy();
    expect(msg.nodes.map((n: any) => [n.key, n.zone])).toEqual([
      ["t:style:colors|Page background", "main"],
      ["t:style:header|copy:Header|Header", "header"],
      ["t:style:logo|Logo", "header"],
      ["s:hero", "main"],
      ["t:style:products|Product grid", "main"],
      ["r:footerPanel", "footer"],
    ]);
    expect(msg.nodes[2].parent).toBe("t:style:header|copy:Header|Header");
  });

  it("opens a pop-over on request", () => {
    const seen: any[] = [];
    window.addEventListener("fm:studio-open-overlay", (e: any) => seen.push(e.detail.overlay));
    fromStudio({ type: "OPEN_OVERLAY", overlay: "cart" });
    fromStudio({ type: "OPEN_OVERLAY", overlay: "<script>" });
    expect(seen).toEqual(["cart"]);
  });

  it("reports which part the pointer is over, once per change", () => {
    const logo = document.querySelector("[data-studio-label=Logo]")!;
    logo.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    logo.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(sent.filter(m => m.type === "NODE_HOVER").map(m => m.key)).toEqual(["t:style:logo|Logo"]);
  });

  it("hides the hover outline when the part under it leaves the page", async () => {
    const extra = document.createElement("div");
    extra.setAttribute("data-studio-target", "style:newsletter");
    extra.setAttribute("data-studio-label", "Newsletter description");
    document.body.appendChild(extra);
    extra.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const outline = () => Array.from(document.querySelectorAll<HTMLElement>("[data-studio-overlay]"))
      .find(n => n.textContent?.includes("Newsletter description"));
    expect(outline()?.style.display).toBe("block");
    extra.remove();
    // The bridge redraws on the next animation frame after the DOM change; wait for it, however busy the machine is.
    await vi.waitFor(() => expect(outline()?.style.display).toBe("none"), { timeout: 2000, interval: 10 });
  });

  it("selects a built-in part on click and reports its text, without a pop-up menu", () => {
    document.querySelector("[data-studio-label=Logo]")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    const msg = sent.find(m => m.type === "STUDIO_ELEMENT");
    expect(msg).toMatchObject({ key: "t:style:logo|Logo", label: "Logo", target: "style:logo", text: "L" });
    expect(document.querySelector("[role=menu]")).toBeNull();
    expect(sent.some(m => m.type === "STUDIO_TARGET")).toBe(false);
  });

  it("selects a part Studio asks for and answers with its details", () => {
    fromStudio({ type: "SELECT_NODE", key: "r:footerPanel" });
    expect(sent.find(m => m.type === "ELEMENT_INFO")).toMatchObject({ key: "r:footerPanel", region: "footerPanel", label: "Footer" });
  });

  it("ignores messages from other origins", () => {
    window.dispatchEvent(new MessageEvent("message", { data: { type: "SCAN_STRUCTURE" }, origin: "https://evil.example", source: window }));
    expect(sent.some(m => m.type === "STRUCTURE")).toBe(false);
  });
});

describe("preview bridge block drag between sections", () => {
  it("reports a block dropped into another section", () => {
    document.body.insertAdjacentHTML("beforeend", `
      <section data-fm-section="s1"><div data-fm-block="k1">one</div></section>
      <section data-fm-section="s2"><div data-fm-block="k2">two</div></section>`);
    const dt = { setData() {}, effectAllowed: "", dropEffect: "" };
    const fire = (type: string, el: Element) => { const ev: any = new Event(type, { bubbles: true, cancelable: true }); ev.dataTransfer = dt; el.dispatchEvent(ev); };
    fire("dragstart", document.querySelector("[data-fm-block=k1]")!);
    fire("drop", document.querySelector("[data-fm-block=k2]")!);
    expect(sent.find(m => m.type === "BLOCK_MOVE_TO")).toMatchObject({ fromSectionId: "s1", blockId: "k1", toSectionId: "s2", beforeId: "k2" });
  });
});

describe("preview bridge add-a-section line", () => {
  it("shows + Add section at a section's edge and asks Studio to add one there", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    hero.getBoundingClientRect = () => ({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300, x: 0, y: 100, toJSON() {} }) as DOMRect;
    const btn = document.querySelector("[data-studio-gap-add]") as HTMLButtonElement;
    expect(btn.getAttribute("aria-label")).toBe("Add a section here");
    hero.querySelector("h1")!.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientY: 250 }));
    expect(btn.style.display).toBe("none");
    hero.querySelector("h1")!.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientY: 395 }));
    expect(btn.style.display).toBe("inline-flex");
    btn.click();
    expect(sent).toContainEqual({ type: "INSERT_AT", sectionId: "hero", position: "after" });
    expect(btn.style.display).toBe("none");
  });

  it("never shows it while trying links", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    const btn = document.querySelector("[data-studio-gap-add]") as HTMLButtonElement;
    fromStudio({ type: "STUDIO_MODE", mode: "browse" });
    hero.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientY: 102 }));
    expect(btn.style.display).toBe("none");
    fromStudio({ type: "STUDIO_MODE", mode: "edit" });
  });
});

describe("preview bridge photo tools", () => {
  it("offers Replace, Focus and Description on a section's own photo, and replaces it on double-click", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    const img = document.createElement("img");
    img.setAttribute("src", "https://example.com/a.jpg");
    img.style.objectFit = "cover";
    hero.appendChild(img);
    img.getBoundingClientRect = () => ({ top: 100, bottom: 400, left: 0, right: 600, width: 600, height: 300, x: 0, y: 100, toJSON() {} }) as DOMRect;
    fromStudio({ type: "SET_PHOTO_MAP", items: [{ sectionId: "hero", blockId: null, key: "imageUrl", url: "https://example.com/a.jpg", label: "Image", altKey: "imageAlt", alt: "", focalX: 50, focalY: 50 }] });
    img.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 150 }));
    const bar = document.querySelector("[data-studio-photo-bar]") as HTMLElement;
    expect(bar).toBeTruthy();
    expect(Array.from(bar.querySelectorAll("button")).map(b => b.getAttribute("aria-label"))).toEqual(["Replace photo", "Focus point", "Photo description"]);
    (bar.querySelector("[aria-label='Photo description']") as HTMLButtonElement).click();
    expect(sent).toContainEqual({ type: "PHOTO_ALT", sectionId: "hero", blockId: null, key: "imageUrl", alt: "" });
    img.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: 10, clientY: 150 }));
    expect(sent).toContainEqual({ type: "PHOTO_REPLACE", sectionId: "hero", blockId: null, key: "imageUrl" });
    img.remove();
  });

  it("ignores photos Studio didn't list (a product's own photo)", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    const img = document.createElement("img");
    img.setAttribute("src", "https://example.com/product.jpg");
    hero.appendChild(img);
    document.querySelector("[data-studio-photo-bar]")?.remove();
    img.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(document.querySelector("[data-studio-photo-bar]")).toBeNull();
    img.remove();
  });
});

describe("preview bridge typing hints", () => {
  it("shows the type-here hint on words found by their text, and takes it off when trying links", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    const p = document.createElement("p");
    p.textContent = "Baked the night before";
    hero.appendChild(p);
    fromStudio({ type: "SET_EDIT_MAP", items: [{ sectionId: "hero", blockId: null, key: "body", label: "Body", text: "Baked the night before", editable: true }] });
    p.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(p.getAttribute("data-studio-text-editable")).toBe("true");
    fromStudio({ type: "STUDIO_MODE", mode: "browse" });
    expect(p.hasAttribute("data-studio-text-editable")).toBe(false);
    expect(p.hasAttribute("tabindex")).toBe(false);
    fromStudio({ type: "STUDIO_MODE", mode: "edit" });
    p.remove();
  });
  it("a double-click in the gap of a two-part heading types in the nearest part", () => {
    const hero = document.querySelector("[data-fm-section=hero]") as HTMLElement;
    const h = document.createElement("h2");
    h.innerHTML = '<span data-theme-field="title">Carried well,</span><br><i data-theme-field="accentWord">made to last.</i>';
    hero.appendChild(h);
    const box = (top: number) => () => ({ top, bottom: top + 40, left: 0, right: 300, width: 300, height: 40, x: 0, y: top, toJSON() {} }) as DOMRect;
    (h.children[0] as HTMLElement).getBoundingClientRect = box(100);
    (h.children[2] as HTMLElement).getBoundingClientRect = box(160);
    fromStudio({ type: "SET_EDIT_MAP", items: [
      { sectionId: "hero", blockId: null, key: "title", label: "Title", text: "Carried well,", editable: true },
      { sectionId: "hero", blockId: null, key: "accentWord", label: "Accent words", text: "made to last.", editable: true },
    ] });
    h.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: 50, clientY: 152 }));
    expect(h.children[2].getAttribute("contenteditable")).toBeTruthy();
    expect(h.children[0].getAttribute("contenteditable")).toBeNull();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    h.children[2].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    h.remove();
  });
});

describe("showing a picked part", () => {
  it("scrolls a part taller than the screen to its top and a smaller one to the middle, and drops the outline left by the pointer", async () => {
    const section = document.querySelector<HTMLElement>("[data-fm-section=hero]")!;
    const middle = vi.spyOn(Element.prototype, "scrollIntoView"), top = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const box = (height: number) => vi.spyOn(section, "getBoundingClientRect").mockReturnValue({ top: 300, left: 0, width: 400, height, right: 400, bottom: 300 + height, x: 0, y: 300, toJSON() {} } as DOMRect);
    const show = async (instanceId: string | null) => { fromStudio({ type: "HIGHLIGHT_SECTION", instanceId, blockId: null, scroll: true }); await new Promise(r => setTimeout(r, 40)); };
    box(120); await show("hero");
    expect(middle).toHaveBeenCalledTimes(1); expect(top).not.toHaveBeenCalled();
    await show(null);
    box(3000); await show("hero");
    expect(top).toHaveBeenCalledWith(expect.objectContaining({ top: 276 }));
    expect(middle).toHaveBeenCalledTimes(1);
    await show(null);
  });
});
