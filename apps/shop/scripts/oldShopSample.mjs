// A made-up old shop, Fern & Pine, as the shop's own server reports it (functions/oldShopRead.js): 48 things for the home
// with a few gaps, collections, pages, posts, and the files only its owner could download. For scripts/move-check.mjs.
const HOST = "fernandpine.example";
const photo = (name) => `https://${HOST}/photos/${name}.webp`;
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const KINDS = [
  ["Mugs and bowls", [["Speckled mug", "home/mug", 28], ["Pair of cups", "home/cups", 42], ["Nesting bowls", "home/bowls", 64], ["Dinner plates", "home/plates", 88]], ["", "Sand", "Moss"]],
  ["Candles", [["Pillar candle", "home/pillar-candle", 24], ["Candle tin", "home/candle-tins", 18]], ["", "Cedar", "Fig", "Rain"]],
  ["Linen", [["Linen napkins", "home/napkins", 36], ["Waffle towels", "home/towels", 48]], ["", "Clay", "Slate"]],
  ["Furniture", [["Oak stool", "made/stool", 180], ["Wall shelf", "made/wall-shelf", 140], ["Entry bench", "made/bench", 420], ["Spindle chair", "made/spindle-chair", 310]], ["", "Walnut"]],
  ["Pantry", [["Olive oil", "food/olive-oil", 26], ["Plum jam", "food/jam", 12], ["Loose tea", "food/loose-tea", 16], ["Dark chocolate", "food/chocolate", 9]], ["", "Large", "Gift box"]],
];
export const PRODUCTS = KINDS.flatMap(([group, things, looks]) => things.flatMap(([title, pic, price]) => looks.map((look, i) => ({ title: look ? `${title}, ${look.toLowerCase()}` : title, photo: photo(pic), price: price + i * 4, group })))).slice(0, 48)
  .map((p, i) => (i === 5 ? { ...p, photo: "" } : i === 12 ? { ...p, photo: "" } : i === 20 ? { ...p, price: 0 } : p));
const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
/** As the shop answers it: a part at a time, in US dollars. */
const PART = 20;
const csvOf = (list) => ["Handle,Title,Body (HTML),Vendor,Type,Tags,Published,Variant Price,Variant Inventory Qty,Image Src,Status", ...list.map((p) =>
  [slug(p.title), p.title, `<p>${p.title}, made in small batches.</p>`, "Fern & Pine", p.group, "home", "true", p.price || "", "", p.photo, "active"].map(cell).join(","))].join("\n");

const path = (p) => `/products/${slug(p.title)}`;
const COLLECTIONS = KINDS.map(([name]) => ({ name, slug: slug(name), description: `Our ${name.toLowerCase()}.`, photo: "", oldPath: `/collections/${slug(name)}`, products: PRODUCTS.filter((p) => p.group === name).map(path) }));
const PAGES = ["About us", "Care guide", "Stockists"].map((title) => ({ path: `/pages/${slug(title)}`, title, html: `<p>${title} at Fern & Pine.</p>`, slug: slug(title) }));
const POSTS = ["A week at the kiln", "How we dye linen"].map((title, i) => ({ title, slug: slug(title), html: "<p>Slow work.</p>", excerpt: "Slow work.", cover: photo("home/story"), tags: [], date: `2026-0${i + 4}-02T10:00:00.000Z`, oldPath: `/blogs/news/${slug(title)}` }));

export const SERVICES = [["Cut and finish", 45, "65"], ["Colour", 120, "140"], ["Blow dry", 30, "40"], ["Fringe trim", 15, "15"]].map(([name, minutes, price]) => ({ name, minutes, price, description: `${name} with a consultation.`, group: "Hair" }));

/** The server's answer to one request from the admin, for this shop; null when it isn't one of these. */
export function oldShopAnswer(body, { salon = false } = {}) {
  if (body.address && !String(body.address).includes(HOST)) return { error: "We couldn't read that address." };
  switch (body.action) {
    case "readOldDetails": return { host: HOST, name: salon ? "Willow Hair" : "Fern & Pine", about: "", logo: "", email: "hello@fernandpine.example", phone: "", social: { instagram: "https://www.instagram.com/fernandpine" }, feeds: [], services: salon ? SERVICES : [] };
    case "readOldLinks": return { host: HOST, notes: [], paths: ["/", ...(salon ? ["/about"] : [...PRODUCTS.map(path), ...COLLECTIONS.map((c) => c.oldPath), ...PAGES.map((p) => p.path), ...POSTS.map((p) => p.oldPath)])] };
    case "readOldShop": return salon ? { error: "There are no products at that address." } : (() => {
      const from = Number(body.cursor) || 0, list = PRODUCTS.slice(from, from + PART), next = from + PART;
      return { host: HOST, csv: csvOf(list), notes: [], groups: [], stockShown: false, products: list.length, of: PRODUCTS.length, currency: "USD", next: next < PRODUCTS.length ? String(next) : "" };
    })();
    case "exchangeRates": return { rates: { USD: 1.3712 }, from: body.from, to: body.to };
    case "readOldCollections": return { collections: salon ? [] : COLLECTIONS };
    case "readOldPages": return { host: HOST, pages: salon ? [{ ...PAGES[0], path: "/about" }] : PAGES.filter((p) => body.paths.includes(p.path)), skipped: [] };
    case "readOldPosts": return { posts: salon ? [] : POSTS };
    case "copyOldPictures": return { copies: {} };
    default: return null;
  }
}
export const isOldPhoto = (url) => url.startsWith(`https://${HOST}/photos/`);
export const photoFile = (url) => url.replace(`https://${HOST}/photos/`, "");

const people = Array.from({ length: 212 }, (_, i) => ({ first: ["Ada", "Bo", "Cleo", "Dov", "Eira", "Finn"][i % 6], last: `Sample ${i + 1}`, email: `reader${i + 1}@example.com`, yes: i < 188 }));
/** The files its owner would download, by the names their old shop gives them. */
export const OLD_FILES = {
  "customers_export.csv": ["First Name,Last Name,Email,Accepts Email Marketing,Total Spent,Total Orders", ...people.map((p) => [p.first, p.last, p.email, p.yes ? "yes" : "no", "48.00", "1"].join(","))].join("\n"),
  "orders_export.csv": ["Name,Email,Financial Status,Paid at,Fulfillment Status,Currency,Subtotal,Shipping,Taxes,Total,Lineitem quantity,Lineitem name,Lineitem price,Created at,Billing Name", ...Array.from({ length: 36 }, (_, i) =>
    [`#${1001 + i}`, people[i].email, "paid", "2026-03-02 10:00:00 -0500", "fulfilled", "CAD", "28.00", "0.00", "0.00", "28.00", "1", "Speckled mug", "28.00", "2026-03-02 10:00:00 -0500", `${people[i].first} ${people[i].last}`].join(","))].join("\n"),
  "inventory_export.csv": ["Handle,Title,Option1 Name,Option1 Value,SKU,Location,Available", ...PRODUCTS.map((p, i) => [slug(p.title), p.title, "Title", "Default Title", `FP-${i + 1}`, "Shop", String(4 + (i % 9))].map(cell).join(","))].join("\n"),
};
/** A maker's own list: no old shop, columns in their own words. */
export const OWN_SHEET = ["What it is,Cost to buy,Left,Notes to self", "Blue vase,45,3,window", "Small dish,18,12,", "Tall jug,60,2,chip on one"].join("\n");
