// What each choice in Studio › Footer writes, and that the footer a shop already has survives its first change.
import { describe, expect, it } from "vitest";
import { footerLinkGroups, namedGroups } from "../../features/site/footerNavigation";
import {
  addableFooterLinks, addableFooterPieces, addFooterLink, addGroup, editFooterLink, findFooterLink, FOOTER_TILES, footerGroupRows, footerParentView, footerPieces, footerPieceShown, footerPieceSpot, placeFooterPiece,
  footerTile, footerViewOf, moveGroup, moveToGroup, nameGroup, pickFooterTile, removeFooterLink, removeGroup, reorderFooterLinks, setSignupPlace, toggleFooterPiece,
} from "./footerPanel";
import { newMenuItem } from "../../features/site/storeMenu";
import { THEME_LIBRARY } from "./themeLibrary";

const pages = [
  { id: "p1", title: "About", slug: "about", status: "published", showInNav: true },
  { id: "p2", title: "Press", slug: "press", status: "published", showInNav: true },
] as any[];
const settings = { info: { name: "Tern", email: "owner@example.com" }, policies: { returns: "Thirty days." } } as any;
const base = { categories: [{ id: "mugs", name: "Mugs" }], storefront: {} } as any;
const ctx = { settings, pages };
/** The links as the shop draws them. */
const drawn = (d: any, s = settings, p = pages) => footerLinkGroups({ ...s, design: d }, p).map(g => g.items.map(i => i.label));
const rows = (d: any) => footerGroupRows(d, settings, pages).map(g => g.links.map(l => l.label));
const idOf = (d: any, label: string) => footerGroupRows(d, settings, pages).flatMap(g => g.links).find(l => l.label === label)!.id;

describe("layouts", () => {
  it("each picture picks a layout that then reads as that picture", () => {
    for (const { id } of FOOTER_TILES) expect(footerTile(pickFooterTile(base, id))).toBe(id);
  });
  it("trying the Card and going back leaves the sign-up where it was", () => {
    expect(footerPieces(pickFooterTile(base, "card"), settings, 0).find(r => r.id === "signup")?.value).toBe("In the footer");
    expect(footerPieces(pickFooterTile(pickFooterTile(base, "card"), ""), settings, 0).map(r => r.id)).toContain("brand");
    const inside = setSignupPlace(base, true);
    expect(footerPieces(pickFooterTile(inside, "line"), settings, 0).find(r => r.id === "signup")?.value).toBe("In the footer");
  });
  it("every starter opens on one of the six pictures, and picking it again changes nothing", () => {
    for (const theme of THEME_LIBRARY) {
      const design: any = { ...(theme as any).global, storefront: (theme as any).storefront || {} };
      expect(FOOTER_TILES.map(t => t.id), theme.id).toContain(footerTile(design));
      expect(pickFooterTile(design, footerTile(design))).toBe(design);
    }
  });
});

describe("pieces", () => {
  it("adds a piece and takes it out again", () => {
    for (const id of addableFooterPieces(base, settings).filter(i => i !== "social" && i !== "language")) {
      const on = toggleFooterPiece(base, id, true);
      expect(footerPieceShown(on, settings, id), id).toBe(true);
      expect(footerPieces(on, settings, 0).map(r => r.id), id).toContain(id);
      expect(footerPieceShown(toggleFooterPiece(on, id, false), settings, id), id).toBe(false);
    }
  });
  it("hides the name, the links and the policies", () => {
    for (const id of ["brand", "links", "policies", "signup"] as const) expect(footerPieceShown(toggleFooterPiece(base, id, false), settings, id), id).toBe(false);
  });
});

describe("links", () => {
  it("lists exactly what the footer draws, before and after the first change", () => {
    for (const d of [base, { ...base, menus: { footer: [newMenuItem({ label: "Fairs", type: "url", value: "/fairs" })] } }]) {
      expect(rows(d).filter(g => g.length)).toEqual(drawn(d));
      expect(drawn(moveGroup(d, ctx, "nobody", 1))).toEqual(drawn(d));
      const touched = editFooterLink(d, ctx, "nobody", {});
      expect(namedGroups(touched)).toBeTruthy();
      expect(drawn(touched)).toEqual(drawn(d));
    }
  });
  it("keeps the older single column (which StoreFooter draws itself) as one group", () => {
    const d = { ...base, storefront: { footerNavigationLayout: "columns" } }, touched = editFooterLink(d, ctx, "nobody", {});
    expect(rows(d)).toHaveLength(1);
    expect(drawn(touched)).toEqual(rows(d));
    expect(rows(touched)).toEqual(rows(d));
  });
  it("renames, moves, takes out and brings back a page's link", () => {
    const about = idOf(base, "About");
    let d = editFooterLink(base, ctx, about, { label: "Our story" });
    expect(drawn(d).flat()).toContain("Our story");
    d = moveToGroup(d, ctx, about, "connect");
    expect(drawn(d)[1].at(-1)).toBe("Our story");
    d = removeFooterLink(d, ctx, about);
    expect(drawn(d).flat()).not.toContain("Our story");
    const back = addableFooterLinks(d, settings, pages).find(o => o.label === "Our story")!;
    d = addFooterLink(d, ctx, "explore", back.item);
    expect(drawn(d)[0].at(-1)).toBe("Our story");
  });
  it("follows a page that is renamed, and shows a page published later", () => {
    const d = moveToGroup(base, ctx, idOf(base, "Press"), "connect");
    const later = [{ ...pages[0], title: "Who we are" }, pages[1], { id: "p3", title: "Stockists", slug: "stockists", status: "published", showInNav: true }];
    expect(drawn(d, settings, later).flat()).toEqual(expect.arrayContaining(["Who we are", "Stockists"]));
  });
  it("drags across groups", () => {
    const flat = footerGroupRows(base, settings, pages).flatMap(g => g.links.map(l => ({ group: g.id, id: l.id })));
    const first = flat[0].id;
    const d = reorderFooterLinks(base, ctx, [...flat.slice(1), { group: "connect", id: first }]);
    expect(footerGroupRows(d, settings, pages)[1].links.at(-1)?.id).toBe(first);
  });
  it("adds, names, moves and takes out a group; a group without links isn't drawn", () => {
    const { design, id } = addGroup(base, ctx, "New group");
    expect(drawn(design)).toEqual(drawn(base));
    let d = addFooterLink(nameGroup(design, ctx, id, "Visit"), ctx, id, newMenuItem({ label: "Open days", type: "url", value: "/days" }));
    d = moveGroup(moveGroup(d, ctx, id, -1), ctx, id, -1);
    expect(footerLinkGroups({ ...settings, design: d }, pages)[0]).toMatchObject({ heading: "Visit" });
    expect(drawn(d)[0]).toEqual(["Open days"]);
    expect(drawn(removeGroup(d, ctx, id))).toEqual(drawn(base));
  });
  it("puts a link under another", () => {
    const own = newMenuItem({ label: "Visit", type: "url", value: "/visit" }), child = newMenuItem({ label: "Parking", type: "url", value: "/parking" });
    const d = addFooterLink(addFooterLink(base, ctx, "explore", own), ctx, "explore", child, own.id);
    const groups = footerGroupRows(d, settings, pages);
    expect(findFooterLink(groups, child.id)?.parent?.id).toBe(own.id);
    expect(footerParentView(`link:${child.id}`, groups)).toBe(`link:${own.id}`);
    expect(footerParentView(`link:${own.id}`, groups)).toBe("links");
  });
  it("offers a category once, and not the ones already there", () => {
    const offered = addableFooterLinks(base, settings, pages).filter(o => o.label === "Mugs");
    expect(offered).toHaveLength(1);
    expect(addableFooterLinks(addFooterLink(base, ctx, "explore", offered[0].item), settings, pages).some(o => o.label === "Mugs")).toBe(false);
  });
});

it("a click on a part of the footer opens that part", () => {
  expect(footerViewOf({ label: "Footer brand" })).toBe("brand");
  expect(footerViewOf({ label: "Footer", footerView: "links" })).toBe("links");
  expect(footerViewOf({ label: "Header" })).toBeNull();
});

describe("where the bottom line's pieces sit", () => {
  it("reads as the layout draws it until the owner moves one", () => {
    expect([footerPieceSpot(base, "small"), footerPieceSpot(base, "payment"), footerPieceSpot(base, "links")]).toEqual(["left", "right", null]);
    expect(footerPieceSpot(pickFooterTile(base, "centred"), "small")).toBe("middle");
  });
  it("moves only that piece, and icons under the name come down to the line", () => {
    const d = placeFooterPiece(base, "payment", "middle");
    expect([footerPieceSpot(d, "payment"), footerPieceSpot(d, "small")]).toEqual(["middle", "left"]);
    const brand = { ...base, storefront: { footerSocialPlace: "brand" } };
    expect(footerPieceSpot(brand, "social")).toBe("");
    expect(footerPieceSpot(placeFooterPiece(brand, "social", "left"), "social")).toBe("left");
  });
});
