// A real shop's menu after it picks a starter (plan "Starters on a real shop", idea 2): the menu is filled from what the
// shop has, never from the starter's sample shelves. Categories its own products are tagged with become menu categories
// when the shop has none yet, and a shop with no category at all gets the Shop link, so the header always leads to its
// products. Pages (About, Contact…) join the menu by themselves once the owner publishes them.
import { isExampleProduct } from "../exampleProducts";
import { shopLinkMode } from "../../features/site/navItems";
import { STARTING_BOOK_MENUS } from "../../../shared/shopSells";

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "category";

/** The shop's own categories from its live products' tags, in first-seen order ("Featured" is a shelf, not a menu item). */
export function categoriesFromProducts(books: any[]): any[] {
  const names = [...new Set((books || []).filter((b) => b && !isExampleProduct(b)).flatMap((b) => (Array.isArray(b.categories) ? b.categories : []))
    .map((c: unknown) => String(c ?? "").trim()).filter((c: string) => c && c !== "Featured"))];
  const used = new Set<string>();
  return names.map((name) => {
    let id = `cat-${slug(name)}`;
    for (let n = 2; used.has(id); n++) id = `cat-${slug(name)}-${n}`;
    used.add(id);
    return { id, name, description: "", showInNav: true };
  });
}

/** A new shop's starting menu, never touched: only the names it came with, and no product stands under any of them. */
function untouchedStart(categories: any[], own: any[]): boolean {
  const names = categories.map((c) => (typeof c === "string" ? c : ""));
  return STARTING_BOOK_MENUS.some((menu) => menu.length === names.length && menu.every((name, i) => name === names[i]))
    && !own.some((c) => names.includes(c.name.toUpperCase()));
}

/** The design with its menu filled from the shop: unchanged when the shop already has categories of its own. */
export function menuFromShop<T extends Record<string, any>>(design: T, books: any[]): T {
  const own = categoriesFromProducts(books), has = Array.isArray(design?.categories) ? design.categories : [];
  if (has.length && !(own.length && untouchedStart(has, own))) return design;
  if (own.length) return { ...design, categories: own };
  return shopLinkMode(design) === "off" ? { ...design, navShopLink: "link" } : design;
}
