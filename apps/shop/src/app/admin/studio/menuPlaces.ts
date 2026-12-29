// Which links in the website's two menus lead to a page, collection or product (29 December 2026, Julian: "continue cross
// connecting the main app and the shop designer"). Read by the page editor, by the admin's "On your website" cards and by
// Online store, so all of them agree with the lists in "Header and menu" and "Footer". Pure.
import { getCopy } from "../../features/site/storeCopy";
import type { MenuAddress } from "../../lib/studioLocation";
import { pageLinkTo } from "./pageRename";
import { menuRows, pieceShown, type MenuRow } from "./headerPanel";
import { footerGroupRows, footerPieceShown, type FooterLinkRow } from "./footerPanel";

export type MenuAt = "top" | "bottom";
/** One link of a menu. `key` opens it in the panel; `to` is the address it leads to. */
export type MenuPlace = { at: MenuAt; key: string; label: string; to: string; /** Its whole menu is hidden on the website for now. */ off?: true };
type Shop = { design: any; settings?: any; pages: any[] };

export const MENU_NAMES: Record<MenuAt, string> = { top: "Menu at the top", bottom: "Links at the bottom" };

/** Two addresses of one page compare as one: no ending, no last slash, and a product under its older address too.
 * Capitals stay: a product without an address of its own is found by its id, which has them. */
export const plainAddress = (to: string): string => {
  const path = String(to || "").trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
  return path.replace(/^\/books\//, "/products/") || "/";
};

/** Every link of both menus, in order. A hidden menu keeps its links, marked `off`: they come back when it is shown again. */
export function menuPlaces({ design, settings, pages }: Shop): MenuPlace[] {
  const off = { top: !pieceShown(design, settings, "links"), bottom: !footerPieceShown(design, settings, "links") };
  const walk = (at: MenuAt, rows: (MenuRow | FooterLinkRow)[]): MenuPlace[] => rows.flatMap((r) => [
    { at, key: "key" in r ? r.key : r.id, label: r.label, to: r.to, ...(off[at] ? { off: true as const } : {}) }, ...walk(at, r.children)]);
  return [
    ...walk("top", menuRows(design, pages, getCopy(design, "navShopLabel"))),
    ...walk("bottom", footerGroupRows(design, settings, pages).flatMap((g) => g.links)),
  ];
}

export const linksTo = (places: MenuPlace[], to: string): MenuPlace[] => places.filter((p) => p.to.startsWith("/") && plainAddress(p.to) === plainAddress(to));

/** Where a page's link shows, in the few words its row has room for. */
export function menuWords(links: MenuPlace[]): string {
  const top = links.some((l) => l.at === "top" && !l.off), bottom = links.some((l) => l.at === "bottom" && !l.off);
  return top && bottom ? "In header & footer" : top ? "In the header" : bottom ? "In the footer" : "Not in menus";
}

/** What "Add a link" offers, with the one that was asked for on top. */
export const wantedFirst = <T,>(list: T[], to: (item: T) => string | undefined, wanted?: string): T[] =>
  wanted ? [...list].sort((a, b) => Number(to(b) === wanted) - Number(to(a) === wanted)) : list;

/** What a link of a menu leads to, so its panel can open that: one of the shop's pages, collections or products. */
export type LeadsTo = { kind: "page"; slug: string } | { kind: "collection"; id: string } | { kind: "product"; id: string } | { kind: "category" };
export function leadsTo(to: string, shop: { pages: any[]; collections: any[]; categories: string[]; productId: (slug: string) => string | undefined }): LeadsTo | null {
  const page = pageLinkTo(to);
  if (page) return shop.pages.some((p) => p?.slug === page) ? { kind: "page", slug: page } : null;
  const [, area, slug] = plainAddress(to).match(/^\/(collections|products)\/([^/]+)$/) || [];
  if (!slug) return null;
  if (area === "products") { const id = shop.productId(slug); return id ? { kind: "product", id } : null; }
  const collection = shop.collections.find((c) => c?.slug === slug);
  return collection ? { kind: "collection", id: collection.id } : shop.categories.includes(slug) ? { kind: "category" } : null;
}

/** A shop's own collection has a category's kind of address: its row says what it is. */
export function namedKind(row: { kind: string; to: string }, collections: any[]): string {
  return row.kind === "Category" && collections.some((c) => c?.slug && `/collections/${c.slug}` === plainAddress(row.to)) ? "Collection" : row.kind;
}

/** The lines of an admin page's "On your website": the menu links to this address, and a menu it could join. */
export function menuLines(places: MenuPlace[], to: string, { offer = false } = {}): { label: string; to: { leftTab: "sections"; menu: MenuAddress } }[] {
  const mine = linksTo(places, to);
  return (["top", "bottom"] as const).flatMap((at) => {
    const link = mine.find((l) => l.at === at), open = { leftTab: "sections" as const, menu: `${at}:${to}` as MenuAddress };
    // The menu itself, where it can be shown again.
    if (link?.off) return [{ label: `${MENU_NAMES[at]}, hidden for now`, to: { leftTab: "sections" as const, menu: at } }];
    if (link) return [{ label: `${MENU_NAMES[at]}, as “${link.label}”`, to: open }];
    return offer && at === "top" ? [{ label: "Put it in the menu at the top", to: open }] : [];
  });
}

/** Online store's two rows: each menu with its first few links by name. Pages still being written are not in them yet. */
export function menuRowsFor(shop: Shop): { at: MenuAt; name: string; links: string; count: number }[] {
  const live = { ...shop, pages: shop.pages.filter((p) => p?.status !== "draft") }, places = menuPlaces(live);
  return (["top", "bottom"] as const).map((at) => {
    if (places.some((p) => p.at === at && p.off)) return { at, name: MENU_NAMES[at], count: 0, links: "Hidden on your website" };
    const names = [...new Set(places.filter((p) => p.at === at).map((p) => p.label).filter(Boolean))];
    return { at, name: MENU_NAMES[at], count: names.length, links: names.length > 4 ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more` : names.join(", ") };
  });
}
