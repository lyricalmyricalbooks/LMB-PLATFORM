// The work of a move, a part at a time (runMove.ts calls these in order). Every part can be run again: it writes down
// what it is about to make before making it, skips what is already there, and never changes what the shop already had.
import { placeDetails } from "../movedDetails";
import { SHOP_CURRENCY } from "../moneySign";
import { adminApi } from "../api";
import { runPool } from "../aiWriter";
import { bookingsAdmin } from "../bookingsApi";
import { readDiscountFile } from "../discountMove";
import { emailHash } from "../emailHash";
import { batches, readGiftCardFile } from "../giftCardMove";
import { recordMoveStep, type MoveStepId } from "../moveProgress";
import { planPosts, safePostHtml } from "../moveImports";
import { checkOldLinks, linksInPages, pagesToSave } from "../oldLinks";
import { importPastOrders, suggestedRates } from "../oldShopApi";
import { publishWebsite } from "../overview/publishWebsite";
import { shelfRow } from "../overview/openerProducts";
import { mergePastOrderFiles, readPastOrders, readyToSend } from "../pastOrders";
import { sellsBooks, startingKind, typedName } from "../sells";
import { planImport as planServices } from "../serviceImport";
import { addRedirects, fileCurrency, IMPORTED_CONSENT_TEXT, newsletterJoiners, optedOutBy, planCustomerNotes, readCustomerExport, type MovedCustomer } from "../shopMove";
import { normalizeCategories } from "../../features/site/navItems";
import { slugOfName } from "../../features/site/categoryMembership.mjs";
import { normalizePath } from "../../features/site/redirects";
import { productHref } from "../../lib/productHref";
import { postSlug } from "../../../shared/journalPosts";
import { shopDate } from "../../../shared/preorder";
import { readSocialInput } from "../../../shared/socialLinks";
import { madeId } from "./moveIds";
import { planMoveProducts, type MoveProducts } from "./moveProducts";
import type { Found, MoveRecord, PartId } from "./moveTypes";
import { copyPictures } from "./readOld";
import { readStockFile } from "./stockFile";

export interface PartRun {
  move: MoveRecord;
  /** How far along this part is; what was made so far is saved with it. */
  progress: (done: number, of: number) => void;
  /** Writes the record now, before something is made that must be possible to take back. */
  save: () => Promise<void>;
  /** The owner's own words for something the finished page should say. */
  note: (words: string) => void;
}

/** How many products are saved at once: quick for a big catalog, gentle on a slow connection. */
const AT_ONCE = 4;
const CUSTOMERS_AT_ONCE = 40;
const clean = (p: string) => normalizePath(p).toLowerCase();
const filesOf = (move: MoveRecord, kind: string) => move.files.filter((f) => f.kind === kind);

/** Everything the page and the move work out the same way: which products come over, and as what. */
export function productsOf(found: Found | null, files: MoveRecord["files"], shop: { books: any[]; categories: string[]; sells: string | null; broken?: string[]; rate?: number }): MoveProducts {
  const goods = !sellsBooks(shop.sells);
  return planMoveProducts({
    csvs: found?.csvs ?? [], files: files.filter((f) => f.kind === "products"), stock: files.filter((f) => f.kind === "stock").flatMap((f) => readStockFile(f.text) || []), books: shop.books.filter((b) => !b.isExample), categories: shop.categories,
    options: { newKind: goods ? startingKind(shop.sells) : undefined }, keepOptions: goods, broken: shop.broken, rate: shop.rate,
  });
}

/** The currency the old prices are in when it isn't this shop's: what the old shop's address said, else its own listings file. */
export function otherCurrency(found: Found | null, files: MoveRecord["files"]): string {
  const told = found?.currency || files.filter((f) => f.kind === "products").map((f) => fileCurrency(f.text)).find(Boolean) || "";
  return told && told !== SHOP_CURRENCY ? told : "";
}
/** What to multiply the old prices by: 1 when they are this shop's own already, or the owner keeps the numbers. */
export const rateOf = (move: Pick<MoveRecord, "found" | "files" | "prices" | "priceRate">): number =>
  (move.prices !== "keep" && (move.priceRate ?? 0) > 0 && otherCurrency(move.found, move.files) ? move.priceRate! : 1);

export const categoryNamesOf = (settings: any): string[] => {
  const defined = settings?.design?.categories;
  return Array.isArray(defined) ? normalizeCategories(defined).map((c: any) => c?.name).filter(Boolean) : [];
};

// ── Shop details ──

/** The blank settings the old shop can fill. What the owner already wrote always wins. */
export function blankDetails(settings: any, found: Found | null): { name: string; email: string; social: Record<string, string>; logo: string } {
  const d = found?.details;
  const social: Record<string, string> = {};
  for (const [key, value] of Object.entries(d?.social || {})) {
    if (String(settings?.social?.[key] || "").trim()) continue;
    const read = readSocialInput(key, value);
    if (read.url && !read.problem) social[key] = read.url;
  }
  return {
    name: d?.name && !typedName(settings?.info?.name) ? d.name.slice(0, 80) : "",
    email: d?.email && !String(settings?.info?.email || "").trim() ? d.email : "",
    logo: d?.logo && !settings?.design?.logoUrl ? d.logo : "", social,
  };
}

async function details({ move, progress, save }: PartRun) {
  const settings: any = await adminApi.getSettings();
  const fill = blankDetails(settings, move.found);
  progress(0, 1);
  const made = move.made.details;
  const add = (group: "info" | "social" | "design", field: string, value: string) => { if (!made.some((m) => m.group === group && m.field === field)) made.push({ group, field, value }); };
  if (fill.name) add("info", "name", fill.name);
  if (fill.email) add("info", "email", fill.email);
  for (const [k, v] of Object.entries(fill.social)) add("social", k, v);
  if (fill.name || fill.email || Object.keys(fill.social).length) {
    await save();
    await adminApi.updateSettings({
      ...(fill.name || fill.email ? { info: { ...settings.info, ...(fill.name ? { name: fill.name } : {}), ...(fill.email ? { email: fill.email } : {}) } } : {}),
      ...(Object.keys(fill.social).length ? { social: { ...settings.social, ...fill.social } } : {}),
    });
  }
  // Putting the logo up publishes the website, so an open shop's unfinished design is never pushed out for it.
  if (fill.logo && !move.open) {
    const copy = (await copyPictures([fill.logo]))[fill.logo];
    if (copy) {
      add("design", "logoUrl", copy);
      await save();
      await publishWebsite(settings, (d) => (d.logoUrl ? d : { ...d, logoUrl: copy }));
    }
  }
  progress(1, 1);
}

// ── Products ──

async function products({ move, progress, save, note }: PartRun) {
  const [all, settings] = await Promise.all([adminApi.getAllBooks(), adminApi.getPublicSettings().catch(() => null)]);
  const mine = new Set(move.made.products.map((p) => p.id));
  const live = new Set<string>((all as any[]).filter((b) => mine.has(b.id)).map((b) => b.id));
  // Planned against the shop as it was before the move, so what already came over isn't mistaken for the shop's own.
  const plan = productsOf(move.found, move.files, { books: (all as any[]).filter((b) => !mine.has(b.id)), categories: categoryNamesOf(settings), sells: move.sells, broken: move.broken, rate: rateOf(move) });
  const left = new Set(move.left);
  const items = plan.items.filter((i) => !left.has(i.key));
  const idOf = (key: string) => madeId(move.id, "product", key);
  const known = new Map(move.made.products.map((p) => [p.id, p]));
  move.made.here = plan.here;
  move.made.products = items.map((i) => known.get(idOf(i.key)) ?? { id: idOf(i.key), title: i.title, photo: i.photo, price: i.price, noPhoto: i.noPhoto, noPrice: i.noPrice, hidden: i.hidden, old: i.oldPaths });
  let done = items.filter((i) => live.has(idOf(i.key))).length;
  progress(done, items.length);
  await save();
  const waiting = items.filter((i) => !live.has(idOf(i.key)));
  if (!waiting.length) return;
  await adminApi.clearExampleProducts().catch(() => {});
  const made = new Map(move.made.products.map((p) => [p.id, p]));
  const { failed } = await runPool(waiting, AT_ONCE, async (item) => {
    const id = idOf(item.key), row = shelfRow(item, move.each);
    try {
      await adminApi.createBook({ ...(await placeDetails(row.patch)), status: item.needs || item.noPhoto || item.hidden || move.open ? "draft" : "published" }, { quiet: true, id });
      delete made.get(id)!.failed;
      progress(++done, items.length);
    } catch (err) { made.get(id)!.failed = true; throw err; }
  });
  if (plan.unread.length) note(`${plan.unread.length} ${plan.unread.length === 1 ? "product" : "products"} couldn't be read: ${plan.unread.slice(0, 5).map((u) => u.title).join(", ")}${plan.unread.length > 5 ? " and more" : ""}.`);
  if (failed) throw new Error(`${failed.toLocaleString("en")} ${failed === 1 ? "product" : "products"} couldn't be saved.`);
}

/** Every old product address and the product here it now belongs to. */
function productByPath(move: MoveRecord): Map<string, string> {
  const out = new Map<string, string>();
  for (const h of move.made.here) for (const p of h.oldPaths) out.set(clean(p), h.bookId);
  for (const m of move.made.products) if (!m.failed) for (const p of m.old) out.set(clean(p), m.id);
  return out;
}

// ── Collections ──

const NOT_A_COLLECTION = /^(all|all-products|frontpage|home-?page|home|shop|products)$/;

/** The old shop's collections with something in them, or its categories when it has no collections. */
export function collectionsOf(found: Found | null): { name: string; slug: string; description: string; photo: string; old: string; products: string[] }[] {
  const own = (found?.collections ?? []).map((c) => ({ name: c.name, slug: c.slug || slugOfName(c.name), description: c.description, photo: c.photo, old: c.oldPath, products: c.products }));
  const list = own.length ? own : (found?.groups ?? []).map((g) => ({ name: g.name, slug: slugOfName(g.name), description: "", photo: "", old: "", products: g.products }));
  // A page that was really a shelf of products: the page of a collection already in the list, or one of its own.
  for (const s of found?.shelves ?? []) {
    const slug = s.slug || slugOfName(s.name), same = list.find((c) => c.slug === slug || c.slug === slugOfName(s.name));
    if (same) { same.old ||= s.oldPath; same.products = [...new Set([...same.products, ...s.products])]; }
    else list.push({ name: s.name, slug, description: "", photo: "", old: s.oldPath, products: s.products });
  }
  const seen = new Set<string>();
  return list.filter((c) => c.name && c.slug && !NOT_A_COLLECTION.test(c.slug) && c.products.length > 0 && !seen.has(c.slug) && !!seen.add(c.slug));
}

async function collections({ move, progress, save }: PartRun) {
  const settings: any = await adminApi.getSettings();
  const mine = new Set(move.made.collections.map((c) => c.id));
  const taken = new Set([...((settings?.collections || []) as any[]).filter((c) => !mine.has(c.id)).map((c) => c.slug), ...categoryNamesOf(settings).map(slugOfName)]);
  const ids = productByPath(move);
  const list = collectionsOf(move.found).filter((c) => !move.left.includes(leftKey("collection", c.slug))).map((c) => ({ ...c, id: madeId(move.id, "collection", c.slug), productIds: [...new Set(c.products.map((p) => ids.get(clean(p))).filter((x): x is string => !!x))] }))
    .filter((c) => c.productIds.length && !taken.has(c.slug));
  // A category the shop already has under this name: its old address leads there.
  for (const c of collectionsOf(move.found)) if (c.old && taken.has(c.slug)) addLink(move, c.old, `/collections/${c.slug}`);
  progress(0, list.length);
  if (!list.length) return;
  move.made.collections = list.map((c) => ({ id: c.id, slug: c.slug, old: c.old }));
  await save();
  const photos = await copyPictures(list.map((c) => c.photo).filter(Boolean));
  await adminApi.changeCollections((live) => {
    const has = new Set(live.flatMap((c) => [c.id, c.slug])), mine = new Map(list.map((c) => [c.id, c.productIds]));
    // Run again after some products failed the first time: the ones that made it since join their collection.
    return [...live.map((c) => (mine.has(c.id) ? { ...c, productIds: [...new Set([...c.productIds, ...mine.get(c.id)!])] } : c)), ...list.filter((c) => !has.has(c.id) && !has.has(c.slug)).map((c) => ({
      id: c.id, name: c.name.slice(0, 120), slug: c.slug, description: c.description, photoUrl: photos[c.photo] || "", seoTitle: "", seoDescription: "", productIds: c.productIds, hidden: false, rules: null,
    }))];
  }, `Brought ${list.length} collections over from the old shop`);
  for (const c of list) if (c.old) addLink(move, c.old, `/collections/${c.slug}`);
  progress(list.length, list.length);
}

function addLink(move: MoveRecord, from: string, to: string) {
  if (normalizePath(from) !== to && !move.made.links.some((l) => l.from === from)) move.made.links.push({ from, to });
}

// ── Services ──

const quote = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export function servicesOf(found: Found | null, files: MoveRecord["files"], existing: string[] = []) {
  const read = found?.details?.services ?? [];
  const sheets = files.filter((f) => f.kind === "services").map((f) => f.text);
  if (read.length) sheets.push(["Name,Length,Price,Group,Description", ...read.map((s) => [s.name, s.minutes ? `${s.minutes} min` : "", s.price, s.group, s.description].map(quote).join(","))].join("\n"));
  const names = [...existing];
  const services = sheets.flatMap((s) => { const plan = planServices(s, names); names.push(...plan.services.map((x) => x.name)); return plan.services; });
  return services;
}

async function services({ move, progress, save }: PartRun) {
  const list = servicesOf(move.found, move.files);
  progress(0, list.length);
  let done = 0;
  for (const some of batches(list, 50)) {
    const answer = await bookingsAdmin<{ added: { id: string }[] }>("importServices", { services: some, show: true });
    move.made.services.push(...(answer.added || []).map((a) => a.id));
    done += some.length;
    progress(done, list.length);
    await save();
  }
}

// ── Pages and posts ──

async function pages({ move, progress, save }: PartRun) {
  const have = (await adminApi.getPages()) as any[];
  const mine = new Set(move.made.pages), live = new Set(have.map((p) => p.id));
  const plan = pagesToSave((move.found?.pages ?? []).filter((p) => !move.left.includes(leftKey("page", p.path))), have.filter((p) => !mine.has(p.id)));
  for (const r of plan.redirects) addLink(move, r.from, r.to);
  const list = plan.create.map((p) => ({ ...p, id: madeId(move.id, "page", p.slug) }));
  move.made.pages = list.map((p) => p.id);
  let done = list.filter((p) => live.has(p.id)).length;
  progress(done, list.length);
  await save();
  for (const { id, ...page } of list) {
    if (live.has(id)) continue;
    await adminApi.createPage({ ...page, status: move.open ? "draft" : "published" }, { id });
    progress(++done, list.length);
  }
}

/** How a page, post or collection the owner unticked is remembered in `left`. */
export const leftKey = (kind: "page" | "post" | "collection", at: string) => `${kind}:${at}`;

/** The old shop's posts, from its address and from a blog file, as they would be saved here. */
export function postsOf(found: Found | null, files: MoveRecord["files"], taken: string[] = []): { data: Record<string, any>; old: string }[] {
  const have = new Set(taken);
  const out: { data: Record<string, any>; old: string }[] = [];
  for (const p of found?.posts ?? []) {
    const slug = postSlug(p.slug || p.title);
    if (!p.title || have.has(slug)) continue;
    have.add(slug);
    out.push({ old: p.oldPath, data: {
      title: p.title.slice(0, 200), slug, body: safePostHtml(p.html).slice(0, 200_000), excerpt: p.excerpt.slice(0, 500), tags: p.tags, publishedAt: p.date,
      ...(/^https:\/\//i.test(p.cover) ? { coverImage: p.cover } : {}),
    } });
  }
  for (const f of files.filter((x) => x.kind === "posts")) for (const l of planPosts(f.text, have).lines) { have.add(l.slug); out.push({ data: l.data, old: "" }); }
  return out;
}

async function posts({ move, progress, save }: PartRun) {
  const have = await adminApi.getPosts();
  const mine = new Set(move.made.posts), live = new Set(have.map((p) => p.id));
  const list = postsOf(move.found, move.files, have.filter((p) => !mine.has(p.id)).map((p) => p.slug)).filter((p) => !move.left.includes(leftKey("post", p.data.slug))).map((p) => ({ ...p, id: madeId(move.id, "post", p.data.slug) }));
  for (const p of list) if (p.old) addLink(move, p.old, `/journal/${p.data.slug}`);
  move.made.posts = list.map((p) => p.id);
  let done = list.filter((p) => live.has(p.id)).length;
  progress(done, list.length);
  await save();
  for (const p of list) {
    if (live.has(p.id)) continue;
    await adminApi.createPost({ ...p.data, status: move.open ? "draft" : "published" }, { id: p.id });
    progress(++done, list.length);
  }
}

// ── Customers ──

/** Everyone in the customer files, once each. */
export function customersOf(files: MoveRecord["files"]): MovedCustomer[] {
  const out = new Map<string, MovedCustomer>();
  for (const f of files.filter((x) => x.kind === "customers")) for (const c of readCustomerExport(f.text).customers) {
    const was = out.get(c.email);
    // Someone who said no in any of the files said no.
    out.set(c.email, was ? { ...was, acceptsEmail: was.acceptsEmail === false || c.acceptsEmail === false ? false : was.acceptsEmail ?? c.acceptsEmail } : c);
  }
  return [...out.values()];
}

async function customers({ move, progress, save }: PartRun) {
  const people = customersOf(move.files);
  progress(0, people.length);
  if (!people.length) return;
  const [notes, consent] = await Promise.all([adminApi.listCustomerNotes(), adminApi.getMarketingConsent()]);
  const before = new Map(notes.map((n: any) => [String(n.email || "").toLowerCase(), { email: String(n.email || ""), note: n.note || "", tags: n.tags || [], name: n.name || "", place: n.place || "", phone: n.phone || "" }]));
  const ids = new Map(await Promise.all(people.map(async (c) => [c.email, await emailHash(c.email)] as const)));
  const work = planCustomerNotes(people, before, new Date().toISOString().slice(0, 10)).filter((w) => w.action !== "unchanged");
  const joiners = move.consent ? newsletterJoiners(people, consent.subscribed, optedOutBy(consent.optedOutHashes, (email) => ids.get(email))) : [];
  let done = people.length - work.length;
  progress(done, people.length);
  const noted = new Set(move.made.notes.map((n) => n.id));
  for (const some of batches(work, CUSTOMERS_AT_ONCE)) {
    for (const w of some) {
      const id = ids.get(w.email)!;
      if (!noted.has(id)) { noted.add(id); move.made.notes.push({ id, wrote: w.note, before: before.get(w.email) ?? null }); }
    }
    await save();
    const { firstError } = await runPool(some, AT_ONCE, async (w) => {
      await adminApi.saveCustomerNote(ids.get(w.email)!, { email: w.email, note: w.note, tags: w.tags, ...(w.name ? { name: w.name } : {}), ...(w.place ? { place: w.place } : {}), ...(w.phone ? { phone: w.phone } : {}) });
      progress(++done, people.length);
    });
    if (firstError) throw firstError;
  }
  for (const some of batches(joiners, CUSTOMERS_AT_ONCE)) {
    move.made.joiners.push(...some.map((c) => c.email).filter((e) => !move.made.joiners.includes(e)));
    await save();
    const { firstError } = await runPool(some, AT_ONCE, async (c) => { await adminApi.addImportedSubscriber(c.email, IMPORTED_CONSENT_TEXT); });
    if (firstError) throw firstError;
  }
}

// ── Past orders, gift cards, discount codes ──

export const ordersOf = (files: MoveRecord["files"]) => mergePastOrderFiles(files.filter((f) => f.kind === "orders").map((f) => {
  const read = readPastOrders(f.text);
  return { name: f.name, file: { ...read, orders: read.orders.map((o) => ({ ...o, file: f.name })) } };
}));

async function orders({ move, progress, save, note }: PartRun) {
  const file = ordersOf(move.files);
  const missing = Object.keys(file.foreign).filter((c) => !move.rates[c]);
  if (missing.length) {
    const days = file.orders.filter((o) => o.currency && o.currency !== SHOP_CURRENCY).map((o) => o.orderedAt.slice(0, 10)).sort();
    move.rates = { ...move.rates, ...(await suggestedRates(missing, days[0], days[days.length - 1]).catch(() => ({}))) };
  }
  const ready = readyToSend(file, move.rates);
  const waiting = Object.values(ready.waiting).reduce((a, b) => a + b, 0);
  progress(0, ready.orders.length);
  let done = 0;
  for (const some of batches(ready.orders)) {
    const answer = await importPastOrders(some, move.id);
    move.made.orders += answer.added;
    done += some.length;
    progress(done, ready.orders.length);
    await save();
  }
  if (waiting) note(`${waiting.toLocaleString("en")} past ${waiting === 1 ? "order was" : "orders were"} in a currency we have no rate for. Bring ${waiting === 1 ? "it" : "them"} from Orders, where you can type the rate.`);
}

async function giftCards({ move, progress, save, note }: PartRun) {
  const files = filesOf(move, "giftCards").map((f) => readGiftCardFile(f.text, shopDate()));
  const cards = files.flatMap((f) => f.cards.map(({ line: _line, lastChars: _last, ...card }) => card));
  progress(0, cards.length);
  let done = 0;
  for (const some of batches(cards)) {
    const answer = await adminApi.giftCardAdmin("import", { cards: some, sendEmail: false });
    move.made.giftCards.push(...((answer as any).ids || []).filter((id: string) => !move.made.giftCards.includes(id)));
    done += some.length;
    progress(done, cards.length);
    await save();
  }
  const fresh = files.reduce((n, f) => n + f.newCodes, 0);
  if (fresh) note(`${fresh.toLocaleString("en")} gift ${fresh === 1 ? "card has" : "cards have"} a new code, because your old shop hides the whole one. Send ${fresh === 1 ? "it" : "them"} from Gift cards.`);
}

export const discountsOf = (files: MoveRecord["files"], existing: string[]) => {
  const have = [...existing];
  return files.filter((f) => f.kind === "discounts").flatMap((f) => { const read = readDiscountFile(f.text, shopDate(), have); have.push(...read.codes.map((c) => c.code)); return read.codes; });
};

async function discounts({ move, progress, save }: PartRun) {
  const have = (await adminApi.getDiscounts()) as any[];
  const mine = new Set(move.made.discounts), live = new Set(have.map((d) => d.id));
  const list = discountsOf(move.files, have.filter((d) => !mine.has(d.id)).map((d) => d.code).filter(Boolean)).map((d) => ({ d, id: madeId(move.id, "discount", d.code) }));
  move.made.discounts = list.map((x) => x.id);
  let done = list.filter((x) => live.has(x.id)).length;
  progress(done, list.length);
  await save();
  for (const { d, id } of list) {
    if (live.has(id)) continue;
    await adminApi.saveDiscount({
      code: d.code, type: d.type, value: d.value, isActive: true, method: "code", appliesTo: "all", minOrderAmount: d.minOrderAmount, minQuantity: d.minQuantity,
      usageLimit: d.usageLimit, onePerCustomer: d.onePerCustomer, startDate: d.startDate, expiryDate: d.expiryDate, description: "Brought over from your old shop",
    }, { id });
    progress(++done, list.length);
  }
}

// ── Old links ──

async function links({ move, progress, save }: PartRun) {
  const [books, shopPages, settings, redirects] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages(), adminApi.getSettings(), adminApi.getRedirects()]);
  const known = new Map(move.made.links.map((l) => [normalizePath(l.from), l.to]));
  for (const [path, id] of productByPath(move)) known.set(path, productHref(encodeURIComponent(id)));
  // Links inside the pages and posts that came over count too.
  const inside = linksInPages([...(move.found?.pages ?? []).map((p) => p.body), ...(move.found?.posts ?? []).map((p) => p.html)]);
  const paths = [...new Set([...known.keys(), ...(move.found?.links ?? []), ...inside].map((p) => normalizePath(p)).filter(Boolean))];
  progress(0, paths.length);
  const missing = checkOldLinks(paths, { books: books as any[], pages: shopPages as any[], settings, redirects }).filter((l) => l.state === "missing");
  const wanted = missing.map((l) => ({ from: l.path, to: known.get(l.path) ?? known.get(l.path.toLowerCase()) ?? (l.suggestion && l.suggestion.to !== "/" ? l.suggestion.to : "") })).filter((r) => r.to);
  const plan = addRedirects(redirects, wanted);
  if (plan.added.length) {
    move.made.redirects = [...move.made.redirects, ...plan.added];
    await save();
    await adminApi.saveRedirects(plan.items);
  }
  // How many lead somewhere here now, for the finish page.
  progress(paths.length - (missing.length - wanted.length), paths.length);
}

export const RUN_PART: Record<PartId, (run: PartRun) => Promise<void>> = { details, products, collections, services, pages, posts, customers, orders, giftCards, discounts, links };

/** The parts there is something to do for, without the ones the owner left out. */
export function partsOf(move: MoveRecord): PartId[] {
  const { found, files } = move;
  const has = (kind: string) => files.some((f) => f.kind === kind);
  const there: Record<PartId, boolean> = {
    details: !!found?.details, products: !!found?.csvs.length || has("products"), collections: collectionsOf(found).some((c) => !move.left.includes(leftKey("collection", c.slug))),
    services: move.services && (!!found?.details?.services.length || has("services")), pages: !!found?.pages.some((p) => !move.left.includes(leftKey("page", p.path))), posts: !!found?.posts.length || has("posts"),
    customers: has("customers"), orders: has("orders"), giftCards: has("giftCards"), discounts: has("discounts"), links: !!found?.links.length || !!found?.csvs.length,
  };
  return (Object.keys(there) as PartId[]).filter((p) => there[p] && !move.off.includes(p));
}

const STEP_OF: Partial<Record<PartId, MoveStepId>> = { products: "move-books", customers: "move-customers", orders: "move-orders", giftCards: "move-giftcards", links: "move-links" };
/** Ticks Home's "Your move so far" for every part that came over. In setup that list only exists once the page is finished. */
export async function tickSteps(move: MoveRecord): Promise<void> {
  for (const [part, step] of Object.entries(STEP_OF)) if (move.parts[part as PartId]?.state === "done") await recordMoveStep(step);
}
