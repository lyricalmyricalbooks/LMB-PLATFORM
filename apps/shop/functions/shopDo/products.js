// The helper's actions on products and how they are grouped (overnight round, steps 6 and 9, 23 December 2026):
// collections, tags, low-stock points, order limits, what goes well together, launch days, copies, sizes and colours.
// Each is planned here and made, checked again and undone by shopActions.js.
"use strict";
const { productOptions, variantsForOptions, adoptEditions, optionProblems } = require("../shared/productOptions");
const { zonedTime } = require("../shared/bookingTimes");
const { shopTimeZone } = require("../shared/shopTimeZone");
const { refuse, text, isId, same, getAt, variantsOf, given, listed, plural, money, count, day, yes, several, idFrom, dayWords, lineFor, lineAt } = require("./common");

const WEBSITE = "settings/website";
const lower = (value) => String(value ?? "").trim().toLowerCase();
const slugOf = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const titlesOf = (picked) => listed(picked.map(({ book }) => text(book.title, 200)));
const none = (value) => ["none", "no", "off", "0", "remove", "clear"].includes(lower(value));

// ── Collections ──
const collectionsIn = (site) => (Array.isArray(site.collections) ? site.collections.filter((c) => c?.id && c.name) : []);

async function collectionCreate(ctx, request) {
  const name = text(request.name, 80);
  if (!name) refuse("Give the collection a name.");
  const picked = given(request.products) ? await ctx.products(request.products) : [];
  const { data: site } = await ctx.read(WEBSITE);
  const all = collectionsIn(site);
  if (all.some((c) => lower(c.name) === lower(name))) refuse(`There's already a collection called ${name}.`);
  const categories = (site.design?.categories || []).flatMap((c) => (typeof c === "string" ? [c] : [c?.name, ...(c?.aliases || [])])).filter(Boolean).map(slugOf);
  const taken = new Set(["all", ...categories, ...all.map((c) => c.slug || slugOf(c.name))]);
  const base = slugOf(name) || "collection";
  let slug = base;
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
  const id = idFrom("collection", lower(name));
  const made = { id, name, slug, description: text(request.description, 2000), photoUrl: "", seoTitle: "", seoDescription: "", productIds: picked.map((p) => p.id), hidden: false, rules: null };
  const words = [picked.length ? titlesOf(picked) : "No products yet", ...(made.description ? [made.description] : [])].join(". ");
  return { lines: [lineAt(WEBSITE, site, ["collections", `#${id}`], made, { on: `Collection: ${name}`, label: "New collection", show: { from: "Not there", to: words } })], name };
}

/** One of the shop's own, by id or by the name the owner used. */
function findOne(list, wanted, what) {
  const said = lower(wanted);
  if (!said) refuse(`Say which ${what}.`);
  return list.find((item) => item.id === String(wanted).trim()) || list.find((item) => lower(item.name ?? item.title) === said) || refuse(`There's no ${what} called ${text(wanted, 80)}.`);
}

async function collectionChange(ctx, asked) {
  const request = given(asked.add) || given(asked.remove) || !given(asked.products) ? asked : { ...asked, add: asked.products };
  const { data: site } = await ctx.read(WEBSITE);
  const col = findOne(collectionsIn(site), request.collection, "collection");
  const on = `Collection: ${text(col.name, 80)}`;
  const at = (field) => ["collections", `#${col.id}`, field];
  const lines = [];
  if (given(request.add) || given(request.remove)) {
    if (col.rules) refuse(`${col.name} fills itself by its own rules. Change those on its page.`);
    const now = Array.isArray(col.productIds) ? col.productIds : [];
    const adding = given(request.add) ? await ctx.products(request.add) : [];
    const removing = given(request.remove) ? await ctx.products(request.remove) : [];
    const gone = new Set(removing.map((p) => p.id));
    const next = [...now, ...adding.map((p) => p.id).filter((id) => !now.includes(id))].filter((id) => !gone.has(id));
    const fresh = adding.filter((p) => !now.includes(p.id)), out = removing.filter((p) => now.includes(p.id));
    const words = [plural(next.length, "product"), fresh.length ? `adding ${titlesOf(fresh)}` : "", out.length ? `taking out ${titlesOf(out)}` : ""].filter(Boolean).join(", ");
    lines.push(lineAt(WEBSITE, site, at("productIds"), next, { on, label: "Products", show: { from: plural(now.length, "product"), to: words } }));
  }
  if (given(request.name)) lines.push(lineAt(WEBSITE, site, at("name"), text(request.name, 80), { on, label: "Name" }));
  if (given(request.description)) lines.push(lineAt(WEBSITE, site, at("description"), text(request.description, 2000), { on, label: "Description" }));
  if (given(request.hidden)) lines.push(lineAt(WEBSITE, site, at("hidden"), yes(request.hidden), { on, label: "Hidden from your website" }));
  return { lines: lines.filter((l) => !same(l.from, l.to)), name: text(col.name, 80) };
}

// ── Tags ──
const tagsOf = (book) => (Array.isArray(book.tags) ? book.tags : []).map((t) => String(t ?? "").trim()).filter(Boolean);
async function tags(ctx, request) {
  const picked = await ctx.products(request.products);
  const add = several(request.add, 40), remove = several(request.remove, 40).map(lower);
  if (!add.length && !remove.length) refuse("Say which tag.");
  const lines = picked.map(({ id, book }) => {
    const now = tagsOf(book);
    const kept = now.filter((t) => !remove.includes(lower(t)));
    const next = [...kept, ...add.filter((t) => !kept.some((k) => lower(k) === lower(t)))];
    return lineFor(book, id, "", "tags", next, { label: "Tags", show: { from: now.join(", ") || "None", to: next.join(", ") || "None" } });
  }).filter((l) => !same(l.from ?? [], l.to));
  return { lines, words: [add.length ? `Add the tag ${listed(add)}` : "", remove.length ? `Take off the tag ${listed(several(request.remove, 40))}` : ""].filter(Boolean).join(" and ") };
}

// ── Low point, order limit, goes well with, launch day ──
const LIMITS = "Give a whole number, or none.";
async function limits(ctx, request) {
  const picked = await ctx.products(request.products);
  if (!given(request.lowAt) && !given(request.perOrder)) refuse("Give the number to warn at, or the most per order.");
  const lines = [];
  for (const { id, book } of picked) {
    if (given(request.lowAt)) {
      if (book.trackInventory !== true) refuse(`The shop doesn't count stock for ${text(book.title, 200)}.`);
      const to = lower(request.lowAt) === "none" ? null : count(request.lowAt, LIMITS);
      lines.push(lineFor(book, id, "", "lowStockAt", to, { label: "Running low at", show: { from: given(book.lowStockAt) ? String(book.lowStockAt) : "The shop's usual", to: to === null ? "The shop's usual" : String(to) } }));
    }
    if (given(request.perOrder)) {
      const to = none(request.perOrder) ? null : count(request.perOrder, LIMITS);
      lines.push(lineFor(book, id, "", "maxPerOrder", to, { label: "Most per order", show: { from: given(book.maxPerOrder) ? String(book.maxPerOrder) : "No limit", to: to === null ? "No limit" : String(to) } }));
    }
  }
  return { lines: lines.filter((l) => !same(l.from === "" ? null : l.from, l.to)) };
}

async function goesWith(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product ?? request.products, { max: 1 });
  const partners = none(request.with) ? [] : await ctx.products(request.with, { max: 4 });
  if (partners.some((p) => p.id === id)) refuse("A product can't go with itself.");
  const now = Array.isArray(book.relatedBookIds) ? book.relatedBookIds : null;
  const names = now ? await Promise.all(now.map((other) => ctx.product(other).then((b) => text(b.title, 200), () => "a product no longer here"))) : [];
  const line = lineFor(book, id, "", "relatedBookIds", partners.length ? partners.map((p) => p.id) : null, { label: "Goes well with", show: { from: names.length ? listed(names) : "Picked by the shop", to: partners.length ? titlesOf(partners) : "Picked by the shop" } });
  return { lines: same(line.from, line.to) ? [] : [line] };
}

async function launch(ctx, request) {
  const picked = await ctx.products(request.products);
  const clear = none(request.date);
  const on = clear ? "" : day(request.date);
  const time = text(request.time, 5) || "09:00";
  if (!clear && !on) refuse("Give the launch day.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) refuse("Give the launch time like 09:00.");
  const at = clear ? null : new Date(zonedTime(on, time, shopTimeZone())).toISOString();
  if (at && at <= ctx.now.toISOString()) refuse("Pick a launch time still ahead.");
  const lines = picked.flatMap(({ id, book }) => [
    lineFor(book, id, "", "comingSoon", !clear, { label: "Coming soon, not for sale yet" }),
    lineFor(book, id, "", "launchAt", at, { label: "On sale from", show: { from: book.launchAt ? dayWords(book.launchAt) : "Right away", to: at ? `${dayWords(on)}, ${time}` : "Right away" } }),
  ].filter((l) => !same(l.from ?? false, l.to ?? false)));
  return { lines, words: clear ? `Take the launch day off ${plural(picked.length, "product")}` : `Launch ${titlesOf(picked)} on ${dayWords(on)}` };
}

// ── A copy, and new sizes or colours ──
const NOT_COPIED = ["isbn", "isbn13", "sku", "barcode", "slug", "digitalFileUrl", "digitalFilePath", "digitalFileName"];
async function copy(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product ?? request.products, { max: 1 });
  const title = text(request.name, 200) || `${text(book.title, 190)} (copy)`;
  const price = given(request.price) ? money(request.price) : null;
  const data = {
    ...book, ...Object.fromEntries(NOT_COPIED.map((key) => [key, ""])), digitalFiles: [], photos: [], title, stockLevel: 0, isFeatured: false, featured: false, status: "draft", isOnSale: false, comingSoon: false, launchAt: "",
    ...(price === null ? {} : { retailPrice: price }),
    ...(Array.isArray(book.variants) ? { variants: variantsOf(book).map((v, i) => ({ ...v, ...(price === null ? {} : { price }), id: idFrom("copy", id, title, i), sku: "", stock: 0, stockLevel: 0, ...(v.digitalFileName || v.digitalFiles ? { digitalFileName: "", digitalFiles: [] } : {}) })) } : {}),
  };
  for (const key of ["createdAt", "updatedAt", "copiedFrom"]) delete data[key];
  const rows = [["Name", title], ["Copied from", text(book.title, 200)], ...(price === null ? [] : [["Price", `$${price}`]]), ["Left out", "Photos and stock"], ["Shown in your shop", "Not until you publish it"]];
  return { lines: [], make: { type: "copy", data, rows, from: id }, title: text(book.title, 200) };
}

async function addChoices(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product ?? request.products, { max: 1 });
  const values = several(request.values, 40);
  if (!values.length) refuse("Say which size or colour to add.");
  const own = variantsOf(book), options = productOptions(book);
  if (own.length && !options.length) return addEditions(book, id, own, values, request);
  const wanted = text(request.option, 40) || (options.length === 1 ? options[0].name : "");
  if (!wanted) refuse(options.length ? `Say if that's a ${listed(options.map((o) => o.name.toLowerCase())).replace(" and ", " or ")}.` : "Say what it comes in, such as size or colour.");
  if (!own.length && Number(book.stockLevel) > 0 && book.trackInventory === true) refuse(`${text(book.title, 200)} has ${book.stockLevel} in stock without sizes. Add the first sizes on its page, so you can say how many of each.`);
  const known = options.find((o) => lower(o.name) === lower(wanted));
  const fresh = values.filter((v) => !known?.values.some((x) => lower(x) === lower(v)));
  if (!fresh.length) refuse(`${text(book.title, 200)} already comes in ${listed(values)}.`);
  const next = known ? options.map((o) => (o === known ? { ...o, values: [...o.values, ...fresh] } : o)) : [...options, { name: wanted[0].toUpperCase() + wanted.slice(1), values: fresh }];
  if (!known && options.length) refuse(`Add ${wanted.toLowerCase()} on the product's own page: every size needs one.`);
  const problem = optionProblems(next)[0];
  if (problem) refuse(problem);
  const { variants, removed } = variantsForOptions(next, adoptEditions(next, own), (picks) => newOne(book, own, request, [id, picks]));
  if (removed.length) refuse("Some of its sizes don't fit that. Change them on the product's page.");
  const added = variants.filter((v) => !own.some((o) => o.id === v.id));
  const path = `books/${id}`, on = text(book.title, 200), part = known ? known.name : next.at(-1).name;
  return {
    values: fresh, title: on,
    lines: [
      lineAt(path, book, ["options"], next, { on, label: part, show: { from: known ? known.values.join(", ") : "None", to: next.find((o) => o.name === part).values.join(", ") } }),
      ...added.map((v) => addedLine(path, book, on, v)),
    ],
  };
}
function newOne(book, own, request, idParts) {
  const price = given(request.price) ? money(request.price) : Number(own[0]?.price ?? book.retailPrice) || 0;
  if (!(price > 0)) refuse("Give its price.");
  const stock = given(request.stock) ? count(request.stock) : 0;
  return { id: idFrom("size", ...idParts), price, stock, stockLevel: stock, photoUrl: "", sku: "", weight: own[0]?.weight || book.weight || "" };
}
const addedLine = (path, book, on, v) => lineAt(path, book, ["variants", `#${v.id}`], v, { on, label: `New: ${v.name}`, show: { from: "Not there", to: `$${v.price}, ${v.stockLevel} in stock` } });
function addEditions(book, id, own, values, request) {
  const fresh = values.filter((v) => !own.some((o) => lower(o.name) === lower(v)));
  if (!fresh.length) refuse(`${text(book.title, 200)} already comes in ${listed(values)}.`);
  const on = text(book.title, 200);
  return { values: fresh, title: on, lines: fresh.map((name) => addedLine(`books/${id}`, book, on, { ...newOne(book, own, request, [id, name]), name })) };
}

/** Descriptions the AI wrote after looking at each photo (helper/photos.ts asks for them): [{ productId, photoId, alt }]. */
/** Where a website part keeps a photo's description: the photo's own box, or the part's only one (studio/canvasPhoto.ts). */
const wordsBox = (photo, box) => [`${photo}Alt`, `${photo}AltText`, "alt", "imageAlt", "imageAltText"].includes(box);
/** A photo on the website, in the published design and in Studio's own draft where it shows the same photo. */
async function sitePhoto(ctx, item, alt, extra) {
  const at = Array.isArray(item.at) ? item.at.map((k) => String(k)) : [], photo = text(item.photo, 60), box = text(item.box, 60);
  const lines = [];
  for (const [path, root] of [[WEBSITE, "design"], ["themes/workspace", "draft"]]) {
    const { data } = await ctx.read(path);
    const part = at.length && at.length < 24 && wordsBox(photo, box) ? getAt(data, [root, ...at]) : null;
    if (!part || typeof part !== "object" || part[photo] !== item.url) continue;
    const line = lineAt(path, data, [root, ...at, box], alt, { on: text(item.on, 120) || "Website", label: text(item.label, 80) || "Photo", ...extra });
    if (!lines.length) lines.push(line); else if (same(line.from ?? "", lines[0].from ?? "")) lines.push({ ...line, twin: true });
  }
  if (!lines.length) refuse("One of those photos isn't on your website any more. Ask me again.");
  return lines;
}
/** A photo inside a page's or post's words. */
async function pagePhoto(ctx, item, alt, extra) {
  const id = text(item.pageId, 128), { exists, data } = isId(id) ? await ctx.read(`pages/${id}`) : {};
  const at = ["body", `img:${item.url}`];
  if (!exists || getAt(data, at) === false || typeof data.body !== "string") refuse("One of those photos isn't on its page any more. Ask me again.");
  return [lineAt(`pages/${id}`, data, at, alt, { on: text(data.title, 200) || "A page", label: "Photo", ...extra })];
}

async function photoWords(ctx, request) {
  const items = (Array.isArray(request.items) ? request.items : []).slice(0, 40);
  if (!items.length) refuse("There's no photo to describe.");
  const lines = [];
  for (const [i, item] of items.entries()) {
    const url = text(item?.url, 2000), alt = text(item?.alt, 250);
    // Each has a key and its picture, so the owner sees the photo, ticks it and may put their own words (shopActions `picks`).
    const extra = { key: `photo:${i}`, max: 250, ...(/^https:\/\//.test(url) ? { photo: url } : {}) };
    if (item?.at || item?.pageId) {
      lines.push(...(alt ? await (item.at ? sitePhoto : pagePhoto)(ctx, item, alt, extra) : []).filter((l) => !same(l.from ?? "", l.to)));
      continue;
    }
    const book = await ctx.product(text(item?.productId, 128));
    const photos = Array.isArray(book.photos) ? book.photos : [];
    const index = photos.findIndex((p) => p?.id && p.id === item.photoId);
    if (index < 0) refuse(`That photo isn't on ${text(book.title, 200)} any more.`);
    const line = lineAt(`books/${item.productId}`, book, ["photos", `#${item.photoId}`, "altText"], text(item.alt, 250), { on: text(book.title, 200), label: index === 0 ? "Main photo" : `Photo ${index + 1}`, ...extra, photo: text(photos[index].url, 2000) });
    if (line.to && !same(line.from, line.to)) lines.push(line);
  }
  return { lines };
}

/** What the AI is told about how the shop is arranged: ids and names, never what is in every collection. */
async function facts({ read }) {
  const { data: site } = await read(WEBSITE);
  const all = collectionsIn(site).slice(0, 60);
  return all.length ? { collections: all.map((c) => ({ id: c.id, name: text(c.name, 80), ...(c.rules ? { fillsItself: true } : { products: (c.productIds || []).slice(0, 40) }), ...(c.hidden ? { hidden: true } : {}) })) } : {};
}
/** The same, for one product in the list. */
const productFacts = (book) => ({
  ...(tagsOf(book).length ? { tags: tagsOf(book).slice(0, 10) } : {}),
  ...(given(book.lowStockAt) ? { lowAt: book.lowStockAt } : {}), ...(given(book.maxPerOrder) ? { perOrder: book.maxPerOrder } : {}),
  ...(book.comingSoon ? { comingSoon: text(book.launchAt, 10) || true } : {}),
  ...(productOptions(book).length ? { comesIn: productOptions(book).map((o) => o.name) } : {}),
});

/** The photos themselves are looked at by the page, which then asks for "photo.describe". */
async function photosOpen(ctx, request) {
  const picked = given(request.products) ? await ctx.products(request.products, { max: 20 }) : [];
  return { run: "photos", productIds: picked.map((p) => p.id), title: "Describe photos" };
}

/** Publishing is the owner's own press: the product's page opens, with what a shopper would miss said first. */
async function publishOpen(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product, { max: 1 }), title = text(book.title, 200);
  if (book.status === "published") refuse(`${title} is already in your shop.`);
  const missing = [...(Number(book.retailPrice) > 0 || variantsOf(book).some((v) => Number(v.price) > 0) ? [] : ["a price"]), ...(text(book.description, 10) ? [] : ["a description"])];
  return {
    tab: `products/${id}`, title: `Publish ${title}`, button: "Open the product", hint: "It's in your shop once you press Publish there.",
    ...(missing.length ? {} : { finish: { run: "publishProduct", args: { id, was: text(book.status, 20) || "draft" } } }),
    rows: [["Product", title], ...(missing.length ? [["Still missing", listed(missing)]] : [])],
  };
}

const products = (plan) => plural(new Set(plan.lines.map((l) => l.productId || l.path)).size, "product");

module.exports = {
  actions: {
    "collection.create": { kind: "group", ai: "name, products (ids), description?: make a new collection", plan: collectionCreate, summary: (p) => `Make the collection “${p.name}”` },
    "collection.change": { kind: "group", ai: "collection (id), then any of add (product ids), remove (product ids), name, description, hidden (yes or no): change a collection", plan: collectionChange, summary: (p) => `Change the collection “${p.name}”` },
    "product.tags": { kind: "group", ai: "products (ids), add (tags) or remove (tags): private words the owner sorts products by", plan: tags, summary: (p) => `${p.words} on ${products(p)}` },
    "product.limits": { kind: "stock", ai: "products (ids), lowAt (warn when stock falls to this) and/or perOrder (the most one customer may buy at once); none takes it off. For products the owner names; a limit on everything is shop.limits. Only when the owner asks for a limit, never as a step you added", plan: limits, summary: (p) => `Change the limits on ${products(p)}` },
    "product.goes_with": { kind: "group", ai: "product (id), with (up to 4 product ids, or none): what its page suggests beside it", plan: goesWith, summary: (p) => `Change what goes well with ${p.lines[0]?.product}` },
    "product.launch": { kind: "sale", together: true, ai: "products (ids), date (or none), time? (24-hour, like 09:00): show as coming soon, on sale from that moment", plan: launch, summary: (p) => p.words },
    "product.copy": { kind: "draft", ai: "product (id), name?, price?: a hidden copy of a product to finish", plan: copy, summary: (p) => `Copy ${p.title}` },
    "product.add_choices": { kind: "draft", together: true, ai: "product (id), option (like Size or Color), values (the new ones), price?, stock?: add sizes, colours or editions to a product", plan: addChoices, summary: (p) => `Add ${listed(p.values)} to ${p.title}` },
    "photo.describe": { kind: "words", pick: true, plan: photoWords, summary: (p) => `Describe ${plural(p.lines.filter((l) => !l.twin).length, "photo")}` },
  },
  opens: {
    "product.publish": { kind: "publish", ai: "product (id): open a product that isn't in the shop yet, ready to publish; the owner presses Publish", plan: publishOpen },
    "photos.describe": { ai: "products? (ids; leave out for the whole shop): look at photos (products, the website, pages and posts) and write the descriptions they are missing", plan: photosOpen },
  },
  facts, productFacts,
  makes: {
    /** The copy, with the cost price and other private notes the original keeps out of shoppers' reach. */
    copy: {
      collection: "books", log: "catalog",
      async document(make, { at, slug, read }) {
        const kept = await read(`books/${make.from}/private/admin`);
        const { digitalFileUrl, digitalFilePath, variantFiles, variantShelf, legacyInventoryKey, ...own } = kept || {};
        return { data: { ...make.data, slug: slug(make.data.title), createdAt: at, updatedAt: at }, also: Object.keys(own).length ? [["private/admin", own]] : [] };
      },
      undo: (data) => (data.status === "draft" ? { patch: { status: "archived" } } : { left: "It has been published or archived since." }),
    },
  },
  findOne,
};
