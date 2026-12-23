// GENERATED from services/moving/pageData.js by services/moving/sync.mjs. Edit the source, never this copy.
// What a shop page carries inside itself for its own screens: some shop builders put the whole product (every choice with
// its price and stock, the paragraphs, all photos, the collections it is in) in the page as data, far more than the
// short description they give search engines. productPages.js reads this first. Only plain values are taken.
import { escapeHtml, largePhoto, plainText } from "./words.mjs";

const text = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v) => (Array.isArray(v) ? v : []);
const amount = (v) => { const n = typeof v === "number" ? v : text(v) ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };

/** The catalogs a page carries, or []. */
function catalogs(html) {
  const raw = /<script\b[^>]*\bid\s*=\s*["']wix-warmup-data["'][^>]*>([\s\S]*?)<\/script>/i.exec(String(html))?.[1];
  if (!raw) return [];
  let data;
  try { data = JSON.parse(raw); } catch { return []; }
  const out = [];
  for (const app of Object.values(data?.appsWarmupData ?? {})) {
    if (!app || typeof app !== "object") continue;
    for (const part of Object.values(app)) if (part?.catalog && typeof part.catalog === "object") out.push(part.catalog);
  }
  return out;
}

/** A description kept as a tree of paragraphs, lists and marked words, written out as simple HTML. */
function treeHtml(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 20) return "";
  const inside = () => list(node.nodes).map((n) => treeHtml(n, depth + 1)).join("");
  const wrap = (tag) => { const words = inside(); return plainText(words) ? `<${tag}>${words}</${tag}>` : ""; };
  switch (node.type) {
    case "TEXT": {
      const words = escapeHtml(node.textData?.text ?? "");
      const marks = new Set(list(node.textData?.decorations).map((d) => d?.type));
      const strong = marks.has("BOLD") && words.trim() ? `<strong>${words}</strong>` : words;
      return marks.has("ITALIC") && words.trim() ? `<em>${strong}</em>` : strong;
    }
    case "PARAGRAPH": return depth && node.inItem ? inside() : wrap("p");
    case "HEADING": return wrap(Number(node.headingData?.level) > 2 ? "h3" : "h2");
    case "BULLETED_LIST": return wrap("ul");
    case "ORDERED_LIST": return wrap("ol");
    case "LIST_ITEM": { const words = list(node.nodes).map((n) => treeHtml(n?.type === "PARAGRAPH" ? { ...n, inItem: true } : n, depth + 1)).join(""); return plainText(words) ? `<li>${words}</li>` : ""; }
    case "BLOCKQUOTE": return wrap("blockquote");
    default: return inside();
  }
}

/** Its description: a tree of words, or HTML as the shop wrote it. */
function descriptionOf(raw) {
  const words = text(raw);
  if (words.startsWith("{")) { try { return treeHtml(JSON.parse(words)); } catch { /* not a tree: as written */ } }
  return words;
}

/** Stock as this shop's file has it: "0" when sold out, the count when the old shop keeps one, else "". */
function stockOf(item, tracked) {
  const n = Number(item?.quantity);
  if (tracked && Number.isInteger(n) && n > 0) return String(n);
  return item?.status === "out_of_stock" ? "0" : "";
}

/** The product a page carries as data, in the shop's words (see productPages.js), or null. */
export function carriedProduct(html, path, handle) {
  const p = catalogs(html).map((c) => c.product).find((x) => x && text(x.name));
  if (!p || p.isVisible === false) return null;
  const options = list(p.options).filter((o) => text(o?.title) && list(o.selections).length);
  const prices = (price, now) => {
    const full = amount(price), sale = amount(now);
    const onSale = sale !== null && full !== null && sale > 0 && sale < full;
    return { price: onSale ? String(sale) : full === null ? "" : String(full), was: onSale ? String(full) : "" };
  };
  const picksOf = (item) => {
    const chosen = list(item?.optionsSelections).map(Number);
    const picks = options.map((o) => { const s = list(o.selections).find((x) => chosen.includes(Number(x?.id))); return text(s?.description) || text(s?.value); });
    return picks.every(Boolean) ? picks : null;
  };
  const items = list(p.productItems).filter((i) => i && i.isVisible !== false).map((i) => ({ item: i, picks: picksOf(i) })).filter((i) => i.picks?.length);
  const whole = { ...prices(p.price, p.discountedPrice), sku: text(p.sku), stock: p.isInStock === false ? "0" : stockOf(p.inventory, p.isTrackingInventory === true) };
  let versions = [];
  if (options.length && items.length) {
    versions = items.slice(0, 100).map(({ item, picks }) => ({
      picks, sku: text(item.sku), grams: "", stock: stockOf(item.inventory, item.isTrackingInventory === true), ...prices(item.price, item.hasDiscount ? item.comparePrice : null),
    }));
  } else if (options.length === 1) {
    // One set of choices that all cost the same: each choice is a version at the product's own price.
    versions = list(options[0].selections).slice(0, 100).map((s) => ({ picks: [text(s?.description) || text(s?.value)], grams: "", ...whole, sku: "", stock: whole.stock === "0" ? "0" : "" })).filter((v) => v.picks[0]);
  }
  const photos = [...new Set(list(p.media).filter((m) => m?.mediaType !== "VIDEO").map((m) => largePhoto(text(m?.fullUrl))).filter((u) => /^https:\/\//.test(u)))].slice(0, 20);
  // Extra tabs the old page showed (Materials, Care): kept under their own headings.
  const more = list(p.additionalInfo).map((i) => ({ title: plainText(i?.title), words: descriptionOf(i?.description) })).filter((i) => i.title && plainText(i.words)).map((i) => `<h3>${escapeHtml(i.title)}</h3>${/^</.test(i.words) ? i.words : `<p>${escapeHtml(i.words)}</p>`}`).join("");
  const groups = list(p.categories).map((c) => plainText(c?.name)).filter(Boolean);
  const several = versions.length > 0;
  return {
    handle, title: plainText(p.name), html: descriptionOf(p.description) + more, type: groups[0] && !/^all\b/i.test(groups[0]) ? groups[0] : "", tags: [], groups, options: several ? options.map((o) => plainText(o.title)) : [],
    versions: several ? versions : [{ picks: [], grams: "", ...whole }], photos, oldPath: path, currency: text(p.currency),
  };
}

/** The collection a page carries as data: { name, products: [address word] }, or null. */
export function carriedListing(html) {
  const c = catalogs(html).map((x) => x.category).find((x) => x && text(x.name));
  if (!c) return null;
  return { name: plainText(c.name), products: list(c.productsWithMetaData?.list).map((p) => text(p?.urlPart)).filter(Boolean) };
}
