// What a marketplace listing says about a product (marketplaceLink.js uses it): whether it can be listed at all, its
// choices with their price and copies, the words and photos, and the details a category asks for that the shop already
// knows. Pure: books come in, nothing is read or written. The price is the shop's own price today (sales included) plus
// the owner's uplift for that marketplace, so it can never drift from what the website charges.
const { catalogUnitPrice } = require("./catalogPrice");
const { purchaseProblem } = require("./paymentGuards");
const { bundleAvailable, bundleComponents, isGiftCardProduct } = require("./shared/promotions");
const { preorderActive, isDigitalLine } = require("./shared/preorder");
const { soldAmount } = require("./shared/soldByAmount");
const { approvalTypeOf, mayPublish } = require("./shared/typeApproval");
const { takenDownOf } = require("./shared/takenDown");
const { descriptionPlainText } = require("./shared/descriptionText");

/** A product whose copies the shop doesn't count is offered this many at a time; the next look fills it up again. */
const UNCOUNTED = 10;
const MAX_MARKUP = 200;
const text = (value, max = 200) => (typeof value === "string" || typeof value === "number" ? String(value).replace(/\s+/g, " ").trim().slice(0, max) : "");

const madeChoices = book => (Array.isArray(book?.variants) ? book.variants : []).filter(v => v && v.id && v.notMade !== true);
const isDownload = (book, variant) => variant ? variant.digital === true || variant.isDigital === true || isDigitalLine({ format: variant.format || variant.name })
  : book.digital === true || book.isDigital === true || book.kind === "ebook" || isDigitalLine({ format: book.format });

/** Why a product can't be sold on a marketplace, in the owner's words ("" = it can). `getBook` finds the parts of a set. */
function whyNot(book, { getBook = () => undefined, approvals = {}, takenDown = {}, nowISO } = {}) {
  if (!book) return "It isn't in your products any more";
  if (isGiftCardProduct(book)) return "Gift cards are only sold on your website";
  const choices = madeChoices(book);
  if (book.isExample === true) return "It's an example product";
  if (preorderActive(book)) return "It's a pre-order";
  const problem = purchaseProblem(book, choices[0]?.id, nowISO);
  if (problem) return "It isn't for sale on your website";
  if (approvalTypeOf(book) && !mayPublish(book, approvals)) return "It isn't for sale on your website";
  if (soldAmount(book)) return "It's sold by length or weight";
  if (choices.length ? choices.every(v => isDownload(book, v)) : isDownload(book)) return "It's a download";
  for (const part of bundleComponents(book)) {
    const inside = getBook(part.id);
    if (takenDownOf(part.id, takenDown)) return "Something in the set isn't for sale";
    if (!inside || preorderActive(inside)) return "Something in the set isn't for sale yet";
  }
  if (!linesOf(book, { getBook }).length) return "It has no price";
  return "";
}

/** The price there: the website's price today plus the owner's uplift. */
const priceThere = (price, markup) => Math.round(price * (100 + (Number(markup) || 0))) / 100;

/** Each choice that can be sold there: [{ variantId, name, options, price, quantity, photo, gtin }]. A choice with no price is left out. */
function linesOf(book, { getBook = () => undefined, markup = 0 } = {}) {
  const parts = bundleComponents(book);
  const photos = (Array.isArray(book.photos) ? book.photos : []).filter(p => p && p.url && !p.videoUrl && p.type !== "video");
  const choices = madeChoices(book);
  return (choices.length ? choices : [null]).flatMap(variant => {
    if (isDownload(book, variant)) return [];
    const price = catalogUnitPrice(book, variant);
    if (!Number.isFinite(price) || price <= 0) return [];
    // A set holds as many as its parts allow; a product whose copies aren't counted is offered a few at a time.
    const copies = parts.length ? bundleAvailable(book, getBook)
      : !book.trackInventory ? UNCOUNTED : Number(variant ? variant.stock ?? variant.stockLevel : book.stockLevel) || 0;
    const options = variant?.options && typeof variant.options === "object" ? Object.fromEntries(Object.entries(variant.options).map(([k, v]) => [text(k, 60), text(v, 100)]).filter(([k, v]) => k && v)) : {};
    const picked = Object.values(options);
    const own = variant && (variant.photoUrl || photos.find(p => typeof p.choice === "string" && picked.includes(p.choice))?.url);
    return [{
      variantId: variant?.id || "", name: text(variant?.name, 100), options, price: priceThere(price, markup),
      quantity: Math.max(0, Math.floor(Number.isFinite(copies) ? copies : UNCOUNTED)), photo: own || "", gtin: codeOf(book, variant),
    }];
  });
}

/** A barcode with a correct last digit, or "". */
function gtinOf(value) {
  const digits = String(value ?? "").replace(/[\s-]/g, "");
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)) return "";
  const sum = [...digits.slice(0, -1)].reverse().reduce((t, c, i) => t + Number(c) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1)) ? digits : "";
}
const isBook = book => !book?.kind || book.kind === "book";
const codeOf = (book, variant) => {
  if (isBook(book)) return [variant?.isbn, book.isbn].map(gtinOf).find(c => /^97[89]\d{10}$/.test(c)) || "";
  // One barcode stands for one thing: a product with choices only sends a choice's own.
  return gtinOf(variant ? variant.barcode || variant.isbn : book.barcode || book.isbn);
};

const languageName = value => { const v = text(value, 60); try { return /^[a-z]{2}$/i.test(v) ? new Intl.DisplayNames("en", { type: "language" }).of(v.toLowerCase()) : v; } catch { return v; } };
const facet = (book, handle) => (Array.isArray(book?.kindFacets?.[handle]?.values) ? book.kindFacets[handle].values.map(v => text(Array.isArray(v) ? v[1] : "", 100)).filter(Boolean) : []);
/** What the shop already knows, under the names marketplaces use for it (lower case). */
function factsOf(book, { shopName = "" } = {}) {
  const facts = new Map();
  const put = (names, ...values) => { const known = values.flat().map(v => text(v, 100)).filter(Boolean); if (known.length) for (const n of names) if (!facts.has(n)) facts.set(n, [...new Set(known)]); };
  if (isBook(book)) {
    put(["book title", "title"], book.title);
    put(["author", "artist"], String(book.subtitle || book.authorName || "").split(/\s*(?:,|;|&|\sand\s)\s*/i).filter(Boolean));
    put(["publisher"], book.publisher || shopName);
    put(["publication year"], /^\d{4}/.exec(String(book.publishDate || ""))?.[0]);
    put(["language"], languageName(book.language));
    put(["isbn"], codeOf(book, null));
    put(["format"], book.format);
    put(["type"], "Book");
  }
  put(["brand"], book.publisher || shopName);
  put(["material"], book.material, facet(book, "material"), facet(book, "fabric"));
  put(["colour", "color", "main colour", "main color"], facet(book, "color"));
  put(["pattern"], facet(book, "pattern"));
  const who = { female: "Women", male: "Men", unisex: "Unisex Adults" }[book.googleGender || book.kindFacets?.["target-gender"]?.values?.[0]?.[0]];
  if (who) put(["department"], who);
  // Every other ready-made detail goes by its own name (Occasion, Shape, Scent...).
  for (const handle of Object.keys(book.kindFacets && typeof book.kindFacets === "object" ? book.kindFacets : {})) {
    const name = text(book.kindFacets[handle]?.name, 60).toLowerCase();
    if (name) put([name], facet(book, handle));
  }
  return facts;
}

/**
 * The details a category insists on, each filled in when the shop knows the answer. One that differs from choice to
 * choice (Size, Colour) is left out: every choice says its own. `value` is "" when the owner has to say.
 */
function filledIn(asks, book, options) {
  const facts = factsOf(book, options);
  const byChoice = new Set(linesOf(book, options).flatMap(l => Object.keys(l.options)).map(k => k.toLowerCase()));
  return (Array.isArray(asks) ? asks : []).filter(a => a && a.name && !byChoice.has(a.name.toLowerCase())).map(a => {
    const values = Array.isArray(a.values) ? a.values : [];
    const known = facts.get(a.name.toLowerCase()) || [];
    const listed = known.map(k => values.find(v => v.toLowerCase() === k.toLowerCase())).filter(Boolean);
    return { name: a.name, own: a.own !== false, values, value: listed[0] || (a.own !== false ? known[0] || "" : values.length === 1 ? values[0] : "") };
  });
}

/** The words and pictures of a listing. `site` makes a relative photo address whole. */
function listingOf(book, { site = "", getBook, markup = 0 } = {}) {
  const whole = url => { try { return (site ? new URL(url, `${site}/`) : new URL(url)).toString(); } catch { return ""; } };
  const photos = [...new Set([...(Array.isArray(book.photos) ? book.photos : []).filter(p => p && p.url && !p.videoUrl && p.type !== "video").map(p => p.url), book.photoUrl].filter(Boolean).map(whole).filter(u => u.startsWith("https://")))];
  return {
    title: text(book.title), description: descriptionPlainText(String(book.description || "")).slice(0, 20000) || text(book.metaDescription, 2000), photos, book: isBook(book),
    lines: linesOf(book, { getBook, markup }).map(l => ({ ...l, photo: l.photo ? whole(l.photo) : "" })),
  };
}

module.exports = { MAX_MARKUP, UNCOUNTED, whyNot, linesOf, listingOf, filledIn, gtinOf, partsOf: book => bundleComponents(book).map(p => p.id) };
