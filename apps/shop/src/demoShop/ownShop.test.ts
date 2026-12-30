import { describe, expect, it } from "vitest";
import { STARTER_SITES } from "../app/admin/lookGallery";
import { libraryLook } from "../app/admin/lookGallery";
import { defaultSettings } from "../app/admin/defaultSettings";
import { getSectionMeta } from "../app/admin/ThemeEditorExtensions";
import { applyStarter } from "../app/admin/studio/starterDesign";
import { ownBooks, ownShopState, shelfWords, type OwnLook } from "./ownShop";

const product = (title: string, type: string, price: number | null = 40, was: number | null = null) => ({ title, type, price, was, photos: [`https://own.example/${title.replace(/ /g, "-")}.jpg`], text: "Made here.", soldOut: false });
const LOOK: OwnLook = { name: "Hollow & Pine", about: "Oak furniture, made to order.", host: "own.example", catalogue: "", photos: [],
  products: [product("Oak chair", "Chairs"), product("Round table", "Tables", 90, 120), product("Hall bench", "Benches"), product("Stool", "Chairs"), product("Shelf", "Shelves")] };

/** Every sentence-like string in a design's home page. */
function words(value: any, out: string[] = []): string[] {
  if (typeof value === "string") { if (/[a-z] [a-z]/i.test(value) && !/[(#;{/]/.test(value)) out.push(value.trim()); }
  else if (value && typeof value === "object") for (const [key, v] of Object.entries(value)) if (!/font|family|align|style|size/i.test(key)) words(v, out);
  return out;
}

describe("the visitor's own shop in a starter", () => {
  it.each(STARTER_SITES)("%s says nothing the shop didn't, and shows only its pictures", (id) => {
    const { design, state } = ownShopState(LOOK, id, "") as any;
    const before = (applyStarter(defaultSettings().design, libraryLook(id) as any, getSectionMeta) as any).heroPage;
    const sample = new Set(words((before.sections ?? before).map((s: any) => s.settings)).filter((w) => !["Shop all", "Shop all →", "Shop by category", "In the shop", "See it", "Add to bag", "Added to your bag", "Sold out"].includes(w)));
    // Some home pages are the products themselves, with a few words among them; their pictures are in the shop, not in the design.
    const grid = ({ "starter-mural": "wall", "starter-spectrum": "band", "starter-roster": "rows" } as Record<string, string>)[id];
    expect(sample.size).toBeGreaterThan(grid === "band" ? -1 : grid ? 0 : id === "starter-tableau" ? 2 : 5);
    const home = design.heroPage.sections ?? design.heroPage;
    expect(home.length).toBeGreaterThan(grid && grid !== "band" ? 0 : 1);
    expect(home.flatMap((s: any) => Object.entries(s.settings).flatMap(([k, v]) => words({ [k]: v }).filter((w) => sample.has(w)).map((w) => `${s.type}.${k}: ${w}`)))).toEqual([]);
    expect(JSON.stringify(design)).not.toMatch(/"\/(samples|starters)\/[^"]+\.(webp|jpe?g|png|avif)"/);
    if (grid) expect(home[0].settings).toMatchObject({ gridStyle: grid, productSource: "all", title: grid === "band" ? LOOK.name : LOOK.about });
    expect(JSON.stringify(grid ? state.books : home)).toContain("https://own.example/");
    expect(design.globalSections).toBeUndefined();
  });

  it("keeps sale prices, and leaves out a product that would read as free", () => {
    const books = ownBooks({ ...LOOK, products: [...LOOK.products, product("Mystery", "", null)] });
    expect(books.map((b) => b.title)).not.toContain("Mystery");
    expect(books[1]).toMatchObject({ retailPrice: 120, salePrice: 90, isOnSale: true });
  });

  it("shows no price at all for a shop made from photos", () => {
    const { design } = ownShopState({ ...LOOK, about: "", products: [], photos: ["data:image/jpeg;base64,x", "data:image/jpeg;base64,y"] }, "starter-gallery", "") as any;
    const grid = (design.heroPage.sections ?? design.heroPage).find((s: any) => s.type === "ProductShowcaseGridSection");
    expect(grid.settings.showPrices).toBe(false);
  });

  it("names the shelves", () => {
    expect(shelfWords(["Chairs", "Tables", "Benches"])).toBe("Chairs, tables and benches");
    expect(shelfWords(["Chairs"])).toBe("");
  });

  it("fits the shop's own photos and shelves: a readable name, no list twice, no name twice, no made-up promise", () => {
    const home = (id: string) => { const { design } = ownShopState(LOOK, id, "") as any; return { design, sections: design.heroPage.sections ?? design.heroPage }; };
    const duo = home("starter-duo");
    expect(duo.design.headerOnPhoto).toBe("");
    expect(duo.design.copy.coSlipFooter).toBe("");
    expect(duo.sections.filter((s: any) => s.settings.gridStyle === "halves").map((s: any) => s.settings.title)).toEqual([LOOK.about, "Tables"]);
    const titles = home("starter-tableau").sections.filter((s: any) => s.settings.layout === "scene").map((s: any) => s.settings.title);
    expect(titles[0]).toBe(LOOK.about);
    const said = titles.slice(1).filter(Boolean);
    expect(new Set(said).size).toBe(said.length);
    expect(LOOK.products.map((p) => p.title)).not.toEqual(expect.arrayContaining(said.length ? said : ["none"]));
  });
});
