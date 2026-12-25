// The helper and the rest of a product's page (step 4 of "the Helper does everything", 23 December 2026): the details
// under it, its photos' order, sizes no longer sold, taking it out of the shop, and telling the people who saved or
// bought it. The two that write to people are the owner's own press (admin/helper/finishCatalog.ts).
"use strict";
const { productOptions } = require("../shared/productOptions");
const { parseWeightGrams } = require("../shared/weightGrams");
const { refuse, text, same, variantsOf, given, listed, plural, money, count, day, yes, several, lineFor, lineAt } = require("./common");

const lower = (value) => String(value ?? "").trim().toLowerCase();
const clear = (value) => ["none", "remove", "clear"].includes(lower(value));

// What the AI calls it: the product's own field, what the owner reads, and how it is read. `priv`: kept out of shoppers' sight.
const words = (max) => (value) => text(value, max);
const onOff = (value) => yes(value);
const NAMES = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], CODES = LETTERS.flatMap((a) => LETTERS.map((b) => a + b));
/** A country as its two letters, from those or from its name. */
function country(value) {
  const said = text(value, 60);
  if (/^[a-z]{2}$/i.test(said)) return said.toUpperCase();
  return CODES.find((code) => lower(NAMES.of(code)) === lower(said)) || refuse("Give the country by its name or its two letters, like CA.");
}
const DETAILS = {
  subtitle: ["subtitle", "Line under the name", words(200)], item_code: ["sku", "Item code", words(60)], barcode: ["barcode", "Barcode", words(40)],
  isbn: ["isbn", "ISBN", (v) => { const n = text(v, 30); if (![10, 13].includes(n.replace(/[^0-9Xx]/g, "").length)) refuse("An ISBN is 10 or 13 characters long."); return n; }],
  publisher: ["publisher", "Publisher", words(120)], edition: ["edition", "Edition", words(80)], publish_date: ["publishDate", "Published on", day], pages: ["pageCount", "Pages", (v) => count(v, "Give the pages as a whole number.")],
  language: ["language", "Language", words(60)], material: ["material", "Made of", words(200)], care: ["care", "Care", words(300)], size: ["dimensions", "Measures", words(80)],
  weight: ["weight", "Weight", (v) => { const w = text(v, 20); if (!/[a-z]/i.test(w) || !(parseWeightGrams(w) > 0)) refuse("Give the weight with its unit, like 300 g."); return w; }],
  made_to_order: ["madeToOrderTime", "Made to order in", words(40)], customs: ["customsDescription", "What customs reads", words(100)], customs_code: ["hsTariffNumber", "Customs code", words(20)],
  made_in: ["customsOriginCountry", "Made in", country],
  featured: ["isFeatured", "Featured", onOff], count_stock: ["trackInventory", "Stock is counted", onOff], sell_when_out: ["allowBackorder", "Can be bought when it's out", onOff], tax: ["chargeTax", "Tax is charged", onOff],
  shelf: ["shelfLocation", "Where it's kept", words(60), true], cost: ["costPrice", "What it costs you", (v) => money(v), true],
};

async function detail(ctx, request) {
  const picked = await ctx.products(request.products);
  const what = lower(request.detail).replace(/[\s-]+/g, "_");
  const lines = [];
  if (what === "category") {
    const { data: site } = await ctx.read("settings/website");
    const known = (site.design?.categories || []).map((c) => text(typeof c === "string" ? c : c?.name, 80)).filter(Boolean);
    const wanted = several(request.value).map((name) => known.find((k) => lower(k) === lower(name)) || refuse(known.length ? `There's no category called ${name}. You have ${listed(known, 12)}.` : "Your shop has no categories yet. Make them under Products first."));
    if (!wanted.length) refuse("Say which category.");
    for (const { id, book } of picked) lines.push(lineFor(book, id, "", "categories", wanted, { label: "Category", show: { from: listed(book.categories || []) || "None", to: listed(wanted) } }));
  } else {
    if (!Object.hasOwn(DETAILS, what)) refuse("Change that one on the product's own page.");
    const [field, label, read, priv] = DETAILS[what];
    if (!given(request.value)) refuse(`Say what ${label.toLowerCase()} should be.`);
    if (["sku", "barcode", "isbn"].includes(field) && picked.length > 1) refuse("Each product has its own. Give them one at a time.");
    const off = clear(request.value), to = off ? null : read(request.value);
    if (off && (read === onOff || field === "isbn")) refuse(`Say what ${label} should be.`);
    for (const { id, book } of picked) {
      if (field === "costPrice" && variantsOf(book).length) refuse(`${text(book.title, 200)} comes in several sizes or colours. Change what each costs you on its page.`);
      if (!priv) { lines.push(lineFor(book, id, "", field, to, { label })); continue; }
      const path = `books/${id}/private/admin`;
      lines.push(lineAt(path, (await ctx.read(path)).data, [field], to, { on: text(book.title, 200), label }));
    }
  }
  return { lines: lines.filter((l) => !same(l.from || null, l.to || null)), label: lines[0]?.label || "" };
}

async function photo(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product, { max: 1 });
  const photos = Array.isArray(book.photos) ? book.photos : [], n = count(request.photo, "Say which photo by its number, the main one being 1.");
  if (n < 1 || n > photos.length) refuse(photos.length ? `It has ${plural(photos.length, "photo")}.` : "It has no photos.");
  const gone = lower(request.do) === "remove", one = photos[n - 1], rest = photos.filter((_, i) => i !== n - 1);
  if (gone && !rest.length && book.status === "published") refuse("That's its only photo. Add another one first.");
  const to = gone ? rest : [one, ...rest];
  const words_ = gone ? `Take photo ${n} off` : `Make photo ${n} the main one`;
  return { words: words_, title: text(book.title, 200), lines: same(photos, to) ? [] : [lineFor(book, id, "", "photos", to, { label: "Photos", show: { from: plural(photos.length, "photo"), to: words_ } })] };
}

async function removeChoices(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product, { max: 1 });
  const values = several(request.values, 60).map(lower), own = variantsOf(book), options = productOptions(book), on = text(book.title, 200);
  if (!own.length) refuse(`${on} comes in one version only.`);
  const picksOf = (v) => [v.name ?? v.title, ...(Array.isArray(v.options) ? v.options.map((o) => (typeof o === "string" ? o : o?.value)) : Object.values(v.options || {}))].map(lower);
  const parts = (v) => new Set([...picksOf(v), ...String(v.name ?? v.title ?? "").split(/\s*[/,·]\s*/).map(lower)]);
  const gone = own.filter((v) => values.some((x) => parts(v).has(x)));
  if (!values.length || !gone.length) refuse(`${on} doesn't come in that. It has ${listed(own.map((v) => text(v.name ?? v.title, 60)), 12)}.`);
  if (gone.length === own.length) refuse(`That's everything ${on} comes in. Take the product out of your shop instead.`);
  const path = `books/${id}`, next = options.map((o) => ({ ...o, values: o.values.filter((v) => !values.includes(lower(v))) }));
  return {
    title: on, names: gone.map((v) => text(v.name ?? v.title, 60)),
    lines: [
      ...(options.length && !same(options, next) ? [lineAt(path, book, ["options"], next, { on, label: "Comes in", show: { from: options.map((o) => o.values.join(", ")).join("; "), to: next.map((o) => o.values.join(", ")).join("; ") } })] : []),
      ...gone.map((v) => lineAt(path, book, ["variants", `#${v.id}`], null, { on, label: text(v.name ?? v.title, 60), show: { from: `$${v.price ?? book.retailPrice}, ${v.stockLevel ?? v.stock ?? 0} in stock`, to: "Not sold any more" } })),
    ],
  };
}

// What shoppers, search and parcels need of a product. The page looks: it knows every kind of product's own rules.
const GAPS = { anything: "What your products still need", photos: "Products with no photo", description: "Products with no description", weight: "Products with no weight", isbn: "Books with no ISBN", price: "Products with no price", cost: "Products with no cost written down", barcode: "Products with no barcode", category: "Products in no category", author: "Books with no author" };
function missing(_ctx, request) {
  const what = lower(request.what) || "anything", title = Object.hasOwn(GAPS, what) ? GAPS[what] : refuse(`I can look for ${listed(Object.keys(GAPS), 20)}.`);
  return { tab: "catalog", button: "Open Products", prefill: {}, title, rows: [], finish: { run: "showGaps", args: { what } } };
}

const titled = (picked) => (picked.length === 1 ? text(picked[0].book.title, 200) : plural(picked.length, "product"));

async function takeOut(ctx, request) {
  const picked = (await ctx.products(request.products, { max: 25 })).filter(({ book }) => book.status !== "archived");
  const away = !/draft|hide|hidden/.test(lower(request.how));
  const change = picked.filter(({ book }) => away || book.status === "published");
  if (!change.length) refuse("It isn't in your shop now.");
  return {
    tab: "catalog", button: "Open Products", prefill: { products: { find: change.length === 1 ? text(change[0].book.title, 200) : "" } }, title: `Take ${titled(change)} out of your shop`,
    finish: { run: "takeOut", args: { to: away ? "archived" : "draft", products: change.map(({ id, book }) => ({ id, was: text(book.status, 20) || "draft" })) } },
    rows: [["Which", listed(change.map(({ book }) => text(book.title, 200)), 8)], ["After", away ? "Archived: out of your shop and your lists. Past orders keep it." : "A draft: nobody sees it until you publish it again."]],
  };
}

async function tellSavers(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product, { max: 1 });
  if (book.status !== "published") refuse("Only a product that is in your shop can be told about.");
  const was = given(request.was) ? money(request.was) : book.isOnSale ? Number(book.retailPrice) || 0 : 0;
  if (!(was > 0)) refuse("Say what it cost before, so the email can say how much less it is.");
  return { tab: `products/${id}`, button: "Open the product", prefill: {}, title: "Tell people it's cheaper now", finish: { run: "tellSavers", args: { id, was } }, rows: [["Product", text(book.title, 200)], ["It was", `$${was}`]] };
}

async function tellBuyers(ctx, request) {
  const [{ id, book }] = await ctx.products(request.product, { max: 1 });
  return { tab: `products/${id}`, button: "Open the product", prefill: {}, title: "Tell buyers about a new version", finish: { run: "tellBuyers", args: { id, note: text(request.note, 500) } }, rows: [["Product", text(book.title, 200)], ...(given(request.note) ? [["What you tell them", text(request.note, 500)]] : [])] };
}

/** What a new product can start with: the same details, read the same way. The private ones wait for its own page. */
function newDetails(args) {
  const data = {}, rows = [];
  for (const [said, value] of Object.entries(args || {})) {
    const name = lower(said).replace(/[\s-]+/g, "_").replace(/^(author|maker|brand|by)$/, "subtitle");
    if (!Object.hasOwn(DETAILS, name) || !given(value)) continue;
    const [field, label, read, priv] = DETAILS[name];
    if (priv || read === onOff) continue;
    data[field] = read(value);
    rows.push([field === "subtitle" ? "By" : label, String(data[field])]);
  }
  return { data, rows };
}

module.exports = {
  newDetails, NEW_DETAILS: ["author", ...Object.keys(DETAILS).filter((name) => name !== "subtitle" && !DETAILS[name][3] && DETAILS[name][2] !== onOff)],
  actions: {
    "product.detail": { kind: "words", ai: `products (ids), detail (one of: category, ${Object.keys(DETAILS).join(", ")}), value ("none" empties it; yes or no for featured, count_stock, sell_when_out and tax; date as year-month-day): change one detail of a product. Use this action once for each detail. \"Feature the mug\" is featured: yes; what it costs the owner to make is cost`, plan: detail, summary: (p) => `Change ${p.label.toLowerCase() || "a detail"} on ${plural(new Set(p.lines.map((l) => l.productId || l.path)).size, "product")}` },
    "product.photo": { kind: "words", ai: "product (id), photo (its number, 1 is the main one), do (main or remove): make a photo the main one, or take it off", plan: photo, summary: (p) => `${p.words} on ${p.title}` },
    "product.remove_choices": { kind: "draft", together: true, ai: "product (id), values (sizes, colours or editions it has): stop selling a size, colour or edition", plan: removeChoices, summary: (p) => `Stop selling ${listed(p.names)} of ${p.title}` },
  },
  opens: {
    "product.missing": { ai: `what? (${Object.keys(GAPS).join(", ")}): show which products lack something, or what is still unfinished on them. The products you are shown don't say, so never answer it yourself`, plan: missing },
    "product.take_out": { kind: "publish", ai: "products (ids), how? (draft to keep working on it, else archived): take products out of the shop, hide or archive them. It keeps them; deleting is something else", plan: takeOut },
    "product.tell_savers": { kind: "send", ai: "product (id), was? (the price before): email the people who saved a product that it costs less now", plan: tellSavers },
    "product.tell_buyers": { kind: "send", ai: "product (id), note?: email everyone who bought a download that there's a new version of it. Only for a download: to tell buyers anything else, like a product that is back, use newsletter.draft with to: buyers", plan: tellBuyers },
  },
};
