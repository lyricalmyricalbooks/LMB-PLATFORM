import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { libraryLook, STARTER_SITES } from "../lookGallery";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { getCopy, getCopyTemplate } from "../../features/site/storeCopy";
import { applySite, cleanOption, cleanWords, mergeEdits, readSite, working, type SiteAnswer, type SiteEdit } from "./helperEdits";
import { headerTile, menuRows, pieceShown } from "./headerPanel";
import { footerTile } from "./footerPanel";
import { applyStarter, starterForShop } from "./starterDesign";
import { cardsOf, siteFacts, type Ref, type SiteCtx } from "./siteFacts";
import { getSections, type Section } from "./studioModel";
import { shopLayout, shopLook } from "./shopPagePieces";
import shops from "../../../../scripts/siteTasksShops.json";

const books = [
  ...["Bowl", "Jug", "Plate"].map((t) => ({ id: t.toLowerCase(), slug: t.toLowerCase(), title: t, categories: ["Tableware"], stock: 4, status: "published", price: 20 })),
  ...["Blue mug", "Red mug"].map((t) => ({ id: t.toLowerCase().replace(" ", "-"), slug: t.toLowerCase().replace(" ", "-"), title: t, categories: ["Mugs"], stock: 4, status: "published", price: 20 })),
];
const start = (id = "starter-gallery") => applyStarter({}, starterForShop(libraryLook(id) as any, "home"), getSectionMeta as any);
const ctxFor = (design: any, more: Partial<SiteCtx> = {}): SiteCtx => ({
  design, surface: "heroPage", pageName: "Home page",
  templates: [{ id: "heroPage", label: "Home page" }, { id: "productPage", label: "Product page" }, { id: "storefront", label: "Shop page" }],
  pages: [{ id: "about", slug: "about", title: "About us", status: "published" }], books, settings: {}, words: (t) => t.replace(/\bbook(s?)\b/g, "product$1").replace(/\bBook(s?)\b/g, "Product$1"), ...more,
});
const edit = (e: Partial<NonNullable<SiteAnswer["edits"]>[number]>) => ({ do: "", part: "", place: "", value: "", items: [], words: [], ...e });
const ask = (ctx: SiteCtx, answer: (find: (test: (r: Ref) => boolean) => string) => Partial<SiteAnswer>, words = "change it") => {
  const facts = siteFacts(ctx, words), find = (test: (r: Ref) => boolean) => { const hit = [...facts.refs].find(([, r]) => test(r)); if (!hit) throw new Error("not in the facts"); return hit[0]; };
  const read = readSite({ about: "website", ...answer(find) }, facts, ctx);
  return { ...read, facts, after: applySite(ctx.design, read.edits, ctx) };
};
const home = (d: any): Section[] => getSections(d, { kind: "template", id: "heroPage" });
const isPart = (id: string) => (r: Ref) => r.kind === "section" && r.id === id;
const withProducts = (d: any) => home(d).find((s) => getSectionMeta(s.type) && siteFacts(ctxFor(d), "x").text.includes("products shown") && "manualSlugs" in { ...getSectionMeta(s.type).defaults, ...s.settings });

describe("the page as the AI reads it", () => {
  it.each([...STARTER_SITES])("%s fits, and every part has an id", (id) => {
    const design = start(id), facts = siteFacts(ctxFor(design), "make the front page warmer and put mugs first");
    expect(facts.text.length).toBeLessThan(85_000);
    const parts = [...facts.refs.values()].filter((r) => r.kind === "section");
    expect(parts.length).toBeGreaterThanOrEqual(home(design).length);
    expect(facts.text).not.toContain("undefined");
    expect(facts.text).not.toContain("[object Object]");
  });
  it("never shows the long ids the design uses", () => {
    const design = start(), text = siteFacts(ctxFor(design), "x").text;
    for (const s of home(design)) expect(text).not.toContain(s.id);
  });
});

describe("a new colour set", () => {
  const colours = { name: "Soft rose and cream", page: "#faf5f1", words: "#3a2f33", accent: "#a06a7d", band: "#f0e2e4" };
  const footer = (r: Ref) => r.kind === "look" && r.field.key === "footerBg";
  const both = (find: (test: (r: Ref) => boolean) => string) => ({ colours, edits: [edit({ do: "option", part: find(footer), value: "#a01020", words: [{ field: "value", value: "#a01020" }] })] });
  it("drops a colour nobody asked for beside it", () => {
    const { edits, missed } = ask(ctxFor(start()), both, "Make everything calmer and more muted");
    expect([edits.map((e) => e.key), missed]).toEqual([["colours"], 0]);
  });
  it("keeps the one place the owner named", () => {
    for (const words of ["Make it dark, and the footer deep red", "Plus sombre, avec le pied de page rouge foncé"]) expect(ask(ctxFor(start()), both, words).after.footerBg).toBe("#a01020");
  });
});

describe("the AI's answer as edits", () => {
  const design = start(), ctx = ctxFor(design);
  it("puts the product page's photos in a grid, and back", () => {
    // Larder's product page shows its photos one at a time, so a grid is a change.
    const on = ctxFor(start("starter-larder"), { surface: "productPage", pageName: "Product page" });
    const swap = (to: string) => (find: (test: (r: Ref) => boolean) => string) => ({ edits: [edit({ do: "swap", part: find((r) => r.kind === "product-page"), value: to })] });
    const { edits, after, missed } = ask(on, swap("grid"));
    expect([missed, edits.map((e) => e.label)]).toEqual([0, ["Photos in a grid"]]);
    expect(resolveProductDesign(after, "productPage").productImageLayout).toBe("grid");
    expect(resolveProductDesign(ask({ ...on, design: after }, swap("slider")).after, "productPage").productImageLayout).toBe("slider");
  });
  it("puts right a change whose meaning is plain, and never guesses", () => {
    const story = home(design).find((s) => s.type === "ImageWithTextSection")!;
    const side = ask(ctx, (find) => ({ edits: [edit({ do: "option", part: find(isPart(story.id)), value: "text-left" })] }));
    expect([side.missed, home(side.after).find((s) => s.id === story.id)!.settings.layout]).toEqual([0, "text-left"]);
    const plain = { ...design, productImageLayout: "single" };
    const grid = ask(ctxFor(plain, { surface: "productPage" }), (find) => ({ edits: [edit({ do: "option", part: find((r) => r.kind === "product-page"), value: "grid" })] }));
    expect([grid.missed, grid.edits.map((e) => e.label)]).toEqual([0, ["Photos in a grid"]]);
    const word = ask(ctx, (find) => ({ edits: [edit({ do: "words", part: find((r) => r.kind === "menu"), words: [{ field: "label", value: "Pottery" }] })] }));
    const links = [...word.facts.refs.values()].filter((r) => r.kind === "link").length;
    expect([word.missed, word.edits.length]).toEqual(links === 1 ? [0, 1] : [1, 0]);
    const unclear = ask(ctx, (find) => ({ edits: [edit({ do: "option", part: find(isPart(story.id)), value: "sideways" })] }));
    expect([unclear.edits.length]).toEqual([0]);
  });
  it("moves a part to the bottom, also when the last thing on the page is shared by every page", () => {
    // The Catalogue as it was before its redesign: scrolling words, and a newsletter shared by every page.
    const own = applyStarter({}, starterForShop((shops as any)["juniper-catalogue"], "home"), getSectionMeta as any), on = ctxFor(own), id = home(own).find((s) => s.type === "MarqueeSection")!.id, shared = own.globalSections[0].id;
    for (const to of ["bottom", "shared"]) {
      const { after, missed } = ask(on, (find) => ({ edits: [edit({ do: "move", part: find(isPart(id)), place: to === "shared" ? find(isPart(shared)) : to })] }));
      expect([missed, home(after).at(-1)!.id]).toEqual([0, id]);
    }
  });
  it("doesn't call it missed when words this part doesn't have are emptied", () => {
    const hero = home(design)[0], blank = (value: string) => ask(ctx, (find) => ({ edits: [edit({ do: "words", part: find(isPart(hero.id)), words: [{ field: "title", value: "Good things" }, { field: "notHere", value }] })] })).missed;
    expect([blank(""), blank("well made.")]).toEqual([0, 1]);
  });
  it("doesn't call the letters missed when they are said twice", () => {
    const { edits, missed } = ask(ctx, () => ({ letters: "bookish", edits: [edit({ do: "option", part: "look", words: [{ field: "value", value: "bookish" }] })] }));
    expect([missed, edits.map((e) => e.key)]).toEqual([0, ["letters"]]);
  });
  it("does the ask on the plan: warmer, and mugs first", () => {
    const list = withProducts(design)!;
    const { edits, after, missed } = ask(ctx, (find) => ({
      colours: { name: "Warm cream and clay", page: "#fbf3e6", words: "#3a2a20", accent: "#a8482a", band: "#ead9c0" },
      edits: [edit({ do: "products", part: find(isPart(list.id)), items: [find((r) => r.kind === "product" && r.slug === "red-mug"), find((r) => r.kind === "product" && r.slug === "blue-mug")] })],
    }));
    expect(missed).toBe(0);
    expect(edits.map((e) => e.label)).toEqual(["Warm cream and clay", "Mugs come first"]);
    expect(after.backgroundColor.toLowerCase()).toBe("#fbf3e6");
    const slugs = home(after).find((s) => s.id === list.id)!.settings.manualSlugs.split(", ");
    expect(slugs.slice(0, 2)).toEqual(["red-mug", "blue-mug"]);
    expect(design.backgroundColor).toBe(start().backgroundColor);
    // Undo of one leaves the other.
    expect(applySite(design, edits.slice(1), ctx).backgroundColor).toBe(design.backgroundColor);
  });
  it("makes hard-to-read colours readable", () => {
    const { after } = ask(ctx, () => ({ colours: { name: "Fog", page: "#ffffff", words: "#eeeeee", accent: "#fefefe", band: "#dddddd" } }));
    expect(after.textColor.toLowerCase()).not.toBe("#eeeeee");
    expect(after.primaryColor.toLowerCase()).not.toBe("#fefefe");
  });
  it("adds, moves, hides and removes parts of the page, and skips what isn't there", () => {
    const [first, second] = home(design);
    const { edits, after, missed } = ask(ctx, (find) => ({ edits: [
      edit({ do: "add", value: "FAQSection", place: "", words: [{ field: "1.question", value: "Do you wrap gifts?" }, { field: "1.answer", value: "Yes, ask at checkout." }] }),
      edit({ do: "move", part: find(isPart(second.id)), place: "top" }),
      edit({ do: "hide", part: find(isPart(first.id)) }),
      edit({ do: "remove", part: "s99" }), edit({ do: "add", value: "NoSuchPart" }), edit({ do: "add", value: "CustomHTMLSection" }),
    ] }));
    expect(missed).toBe(3);
    expect(edits).toHaveLength(3);
    const now = home(after);
    expect(now[0].id).toBe(second.id);
    expect(now.find((s) => s.id === first.id)!.visible).toBe(false);
    expect(now.at(-1)!.type).toBe("FAQSection");
    expect(cardsOf(now.at(-1)!).map((c) => c.question)).toEqual(["Do you wrap gifts?"]);
    expect(now.at(-1)!.sample).toBeUndefined();
  });
  it("marks a part whose examples aren't the shop's own", () => {
    const { after } = ask(ctx, () => ({ edits: [edit({ do: "add", value: "FAQSection" })] }));
    expect(home(after).at(-1)!.sample).toBe(true);
  });
  it("changes words safely", () => {
    const part = home(design).find((s) => s.settings?.title || s.settings?.headline)!, key = part.settings.title ? "title" : "headline";
    const { after } = ask(ctx, (find) => ({ edits: [edit({ do: "words", part: find(isPart(part.id)), words: [{ field: key, value: "<script>x</script>Hello" }] })] }));
    expect(home(after).find((s) => s.id === part.id)!.settings[key]).toBe("xHello");
  });
  it("changes the header, footer and menu", () => {
    const { after, edits } = ask(ctx, (find) => ({ edits: [
      edit({ do: "swap", part: "header", value: headerTile(design) === "rows" ? "bar" : "rows" }),
      edit({ do: "swap", part: "footer", value: footerTile(design) === "line" ? "centred" : "line" }),
      edit({ do: "words", part: "header.announcement", words: [{ field: "text", value: "Closed on Monday" }] }),
      edit({ do: "add", part: "menu", value: "own", words: [{ field: "label", value: "Studio" }, { field: "address", value: "https://studio.example" }] }),
      edit({ do: "add", part: "menu", value: "own", words: [{ field: "label", value: "Bad" }, { field: "address", value: "javascript:alert(1)" }] }),
      edit({ do: "words", part: find((r) => r.kind === "link"), words: [{ field: "label", value: "Everything" }] }),
    ] }));
    expect(edits).toHaveLength(5);
    expect(headerTile(after)).not.toBe(headerTile(design));
    expect(footerTile(after)).not.toBe(footerTile(design));
    expect(pieceShown(after, {}, "announcement")).toBe(true);
    expect(JSON.stringify(after)).toContain("Closed on Monday");
    const labels = menuRows(after, ctx.pages, getCopy(after, "navShopLabel")).map((r) => r.label);
    expect(labels).toContain("Studio"); expect(labels).toContain("Everything"); expect(labels).not.toContain("Bad");
  });
  it("changes the product page and the shop page", () => {
    const product = ctxFor(design, { surface: "productPage", pageName: "Product page" });
    const now = ask(product, () => ({ edits: [edit({ do: "add", part: "product", value: "text", words: [{ field: "text", value: "Made to order." }] })] }));
    expect(JSON.stringify(resolveProductDesign(now.after, "productPage"))).toContain("Made to order.");
    const shop = ctxFor(design, { surface: "storefront", pageName: "Shop page" });
    const to = shopLayout(shopLook(design)) === "list" ? "ruled" : "list";
    expect(shopLayout(shopLook(ask(shop, () => ({ edits: [edit({ do: "swap", part: "shop", value: to })] })).after))).toBe(to);
  });
  it("changes wording and keeps the gaps the shop fills in", () => {
    const words = "change the add to cart button words";
    const { after, facts } = ask(ctx, (find) => ({ edits: [edit({ do: "words", part: find((r) => r.kind === "label" && !/\{/.test(getCopyTemplate(design, r.key))), words: [{ field: "value", value: "Pop it in the bag" }] })] }), words);
    const key = [...facts.refs.values()].find((r) => r.kind === "label" && !/\{/.test(getCopyTemplate(design, r.key))) as any;
    expect(getCopyTemplate(after, key.key)).toBe("Pop it in the bag");
  });
});

describe("edits that wait", () => {
  const design = start(), ctx = ctxFor(design), [first] = home(design);
  const set = (patch: any, key = `words:${first.id}`): SiteEdit => ({ key, label: "x", where: "", act: { a: "set", id: first.id, patch } });
  it("a later one about the same thing takes its place, and keeps the other words", () => {
    const out = mergeEdits([set({ title: "A", subtitle: "B" })], [set({ title: "C" })]);
    expect(out).toHaveLength(1);
    expect((out[0].act as any).patch).toEqual({ title: "C", subtitle: "B" });
  });
  it("a part added and then taken off again leaves no line", () => {
    const { edits } = ask(ctx, () => ({ edits: [edit({ do: "add", value: "FAQSection", words: [{ field: "title", value: "Questions" }] })] }));
    const id = (edits[0].act as any).section.id;
    const now = { ...ctx, design: applySite(design, edits, ctx) };
    const next = ask(now, (find) => ({ edits: [edit({ do: "remove", part: find(isPart(id)) })] }));
    expect(next.edits).toHaveLength(1);
    expect(mergeEdits(edits, next.edits)).toEqual([]);
  });
  it("drops what no longer does anything", () => {
    expect(working(design, [{ ...set({ title: "A" }), act: { a: "set", id: "gone", patch: { title: "A" } } }], ctx)).toEqual([]);
  });
  it("cleans values", () => {
    expect(cleanWords({ key: "l", label: "", kind: "link" }, "javascript:x")).toBeUndefined();
    expect(cleanWords({ key: "l", label: "", kind: "link" }, "//evil.example")).toBeUndefined();
    expect(cleanWords({ key: "l", label: "", kind: "richtext" }, "Hi <img src=x onerror=alert(1)>")).not.toContain("onerror");
    expect(cleanOption({ kind: "range", min: 1, max: 4 }, "9")).toBe(4);
    expect(cleanOption({ kind: "toggle" }, "maybe")).toBeUndefined();
    expect(cleanOption({ kind: "color" }, "red")).toBeUndefined();
  });
});
