// GENERATED from services/moving/siteStore.js by services/moving/sync.mjs. Edit the source, never this copy.
// A shop whose own screens read their products from a public address on the shop itself, found from two numbers its
// front page carries (its owner's and its site's). The address answers everything the page shows: every choice with its
// price, its stock and its code, photos, paragraphs and collections. No sign-in, no key: it is what any visitor's
// browser asks for. Read by oldShop.js (products) and oldCollections.js is not needed: each product names its groups.
import { largePhoto, plainText } from "./words.mjs";

export const SITE_PAGE = 50;
const text = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const amount = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? String(Math.round(v * 100) / 100) : "");

/** The shop's product address, from its front page, or "". */
export function siteStoreAt(html, origin) {
  const page = String(html ?? "");
  if (!/editmysite\.com|__BOOTSTRAP_STATE__/.test(page)) return "";
  const number = (name) => new RegExp(`\\b${name}["']?\\s*:\\s*["'](\\d{5,25})["']`).exec(page)?.[1] ?? "";
  const owner = number("user_id"), site = number("site_id");
  return owner && site ? `${origin}/app/store/api/v28/editor/users/${owner}/sites/${site}` : "";
}

export const siteStorePage = (at, page) => `${at}/products?page=${page}&per_page=${SITE_PAGE}&include=images,options,skus,categories`;

/** The logo at the top of such a shop, from its front page, or "". */
export function siteStoreLogo(html, origin) {
  const at = siteStoreAt(html, origin) && /"logo":"(\\?\/uploads(?:[^"\\]|\\\/)+)"/.exec(String(html))?.[1];
  return at ? `${origin}${at.replace(/\\\//g, "/")}` : "";
}

/** What a choice says ("X-Small"); a colour carries its swatch after its name. Its `name` is sometimes the option's own. */
const nameOf = (choice) => plainText(text(choice?.choice).replace(/<#[0-9a-f]+>$/i, "") || text(choice?.name));

/** The products of one answer, in this shop's words (see oldShop.js). */
export function fromSiteStore(items) {
  return items.filter((p) => p && text(p.name) && text(p.site_link) && p.visibility !== "hidden").map((p) => {
    const options = [...list(p.options)].sort((a, b) => (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0)).filter((o) => text(o?.name));
    const skus = [...list(p.skus)].sort((a, b) => (Number(a?.display_order) || 0) - (Number(b?.display_order) || 0));
    const oneSku = (s) => {
      const regular = amount(s?.price?.regular), sale = amount(s?.price?.sale);
      const onSale = Number(sale) > 0 && Number(sale) < Number(regular);
      const count = Number(s?.inventory);
      const picks = options.map((o) => nameOf(list(s?.option_choices).find((c) => c?.option_set_id === o.id)));
      return {
        picks: options.length && picks.every(Boolean) ? picks : skus.length > 1 ? [plainText(s?.name) || "Regular"] : [], sku: text(s?.sku), grams: "",
        stock: s?.sold_out === true ? "0" : s?.inventory_tracking_enabled === true && Number.isInteger(count) && count >= 0 ? String(count) : "",
        price: onSale ? sale : regular || amount(s?.price?.current), was: onSale ? regular : "",
      };
    };
    let versions = skus.slice(0, 100).map(oneSku);
    // Every version needs the same number of choices; a shop that mixes them keeps each one's own name instead.
    const whole = options.length && versions.every((v) => v.picks.length === options.length);
    if (!whole && versions.length > 1) versions = versions.map((v, i) => ({ ...v, picks: [plainText(skus[i]?.name) || `Choice ${i + 1}`] }));
    if (!versions.length) {
      const now = amount(p.price?.low), regular = amount(p.price?.regular_low);
      versions = [{ picks: [], sku: "", grams: "", stock: p.badges?.out_of_stock === true ? "0" : "", price: now, was: Number(regular) > Number(now) ? regular : "" }];
    }
    const groups = list(p.categories).map((c) => plainText(c?.name)).filter(Boolean);
    const link = `/${text(p.site_link).replace(/^\/+/, "")}`;
    const several = versions.some((v) => v.picks.length);
    return {
      handle: link.split("/").filter(Boolean).slice(1).join("-").toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 100) || text(p.id).toLowerCase(),
      title: plainText(p.name), html: text(p.short_description), type: groups[0] || "", tags: [], groups,
      options: !several ? [] : whole ? options.map((o) => plainText(o.name)) : ["Option"], versions,
      photos: list(p.images).map((i) => largePhoto(text(i?.absolute_url) || text(i?.url))).filter((u) => /^https:\/\//.test(u)).slice(0, 20), oldPath: link,
    };
  });
}
