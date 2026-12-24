// The marketplaces service (ads and channels plan, stage 4, 24 December 2026): a shop lists its products on eBay and Amazon from
// its own admin, and what sells there comes back as an order. The sale, the payment and the refund happen at the
// marketplace, in the owner's own account; money never passes through Colophon. The shop's server calls it with the shop's service key,
// like the ads service. **Off unless MARKETPLACE_PLACES names a place** (config.js).
//
//   market.status                          the places on offer, and every product listed there
//   market.ready { place, country }        what the owner still has to set up at the marketplace, in plain words
//   market.suggest { place, country, words, categoryId? }  its categories for a product, and the details it insists on;
//                                          or, at a place with one shared page for each product, the pages each choice could go on
//   market.list { place, productId, … }    lists a product, or brings its listing up to date (readProduct has the shape)
//   market.end { place, productIds }       takes listings down
//   market.sync { place, products }        each listed product's price and copies now: only what changed is sent on,
//                                          or all of it for one marked `again` (it just sold there, so the marketplace's own count moved).
//                                          `left` names the products there was no time for: send those again
//   market.orders { place, since, mark?, erased? } the paid orders with one of our listings in them, changed since then, and
//                                          the buyers whose details the shop must remove (notices.js).
//                                          `mark` is the driver's own bookmark: kept by the shop, sent back as it came
//   market.ship { place, orderId, lines, carrier?, tracking?, shippedAt, country? }  tells the marketplace it is on its way
//
// The shop keeps its own orders and says where to start reading (`since`), so nothing is lost when either side is down:
// the same orders are simply read again. Shoppers' names and addresses pass through to the shop and are never written
// down here; only a fingerprint of the buyer's member name is kept, to honour a closed account.
//
// A place's driver (ebay.js; fakes.js has a pretend one):
//   maxLines                               the most choices one listing holds
//   ready(row, { country }), suggest(row, { country, words, categoryId })
//   list(row, product, { have, keep })     -> { lines, remote }; safe to run again after half of it worked
//   end(row, listing), update(row, listing, changes) -> { done: [sku], refused: [words] }
//   check?(row, listing)                   -> what the place found wrong with a listing after it said yes, or null
//   orders(row, { since, countries, mark }) -> { orders, until, mark? }; a sale's `fee` is null while the place hasn't said
//   byPage                                 the place has one page for each product that every seller shares: no words,
//                                          photos or category are sent, and each choice names its `page`. suggest gets
//                                          { country, words, title, lines, condition }
//   ship(row, { orderId, lines, carrier, tracking, shippedAt, country })
// A refusal is a MarketError (errors.js).
import { serviceKeyMatches } from "../email/http.js";
import { MarketError } from "./errors.js";
import { PLACES, PLACE_NAMES } from "./config.js";

export class MarketplacesError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = "MarketplacesError";
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const MAX_LISTINGS = 2000;
const LISTING_STALE_MS = 3 * 60 * 1000;
/** A quiet place still writes down that it was read, at most this often. */
const NOTE_EVERY_MS = 60 * 60 * 1000;
/** One call about many listings stops after this long and says what is left, so the shop never gives up waiting. */
const SYNC_MS = 35 * 1000;
/** A place that looks closer after saying yes is asked every hour on the first day, then once a day. */
const CHECK_SOON_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CHECKS_AT_ONCE = 25;
const PAGE = /^[A-Za-z0-9]{6,20}$/;
const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const ORDER_ID = /^[A-Za-z0-9-]{3,60}$/;
const BUYER = /^[0-9a-f]{64}$/;

const bad = (message) => new MarketplacesError(400, "bad_request", message);
const nameOf = (place) => PLACE_NAMES[place] ?? place;
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const isTime = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) && !Number.isNaN(Date.parse(value));

/** What stops a shop from listing, in the owner's words. */
export function readyWords(place, code) {
  const name = nameOf(place);
  return {
    off: `Selling on ${name} isn't available yet.`,
    connect: `Connect ${name} first, from Channels.`,
    lost: `${name} stopped accepting your shop's connection. Connect it again from Channels.`,
    country: `Listing on ${name} from here works for shops in Canada and the United States for now.`,
    policies: `${name} needs to know how you post, how you take returns and how you're paid. Set that up there once.`,
    account: `${name} needs a Professional seller account that is open in your shop's country. Finish that there once.`,
    paused: `${name} has paused this seller account. See why there, then come back.`,
    tracking: `${name} needs a tracking number to mark this sent. Add it to the order.`,
    too_many: `${name} has more orders waiting than we can read at once. We keep trying.`,
  }[code] ?? `${name} can't take products from your shop yet.`;
}
function refusalWords(place, err) {
  const name = nameOf(place);
  if (err.lost) return readyWords(place, "lost");
  if (err.code) return readyWords(place, err.code);
  if (err.status >= 500 || err.status === 429) return `${name} didn't answer. Try again in a few minutes.`;
  // The marketplace's own words name the detail it wants ("The item specific Brand is missing"): the owner needs them.
  return err.said ? `${name} said: ${err.said.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 240)}` : `${name} turned that down.`;
}

export function createMarketplacesService({ drivers, store, registry, auditLog, config, now = () => Date.now() }) {
  const iso = (ms = now()) => new Date(ms).toISOString();
  const offered = (place) => Boolean(config.places.includes(place) && drivers[place]);

  async function log(shopId, place, what, more = {}) {
    const id = `market-${what}-${place}-${now()}-${Math.random().toString(36).slice(2, 8)}`;
    const entry = { id, source: "marketplaces-service", at: iso(), kind: `market.${what}`, place, ...more };
    // The change there is already made; a note that can't be written never undoes it.
    try { await registry.recordEvent(shopId, entry); await auditLog.write(shopId, id, entry); } catch (err) { console.error(`Noting ${id} failed:`, err?.message || err); }
  }

  /** For sale there now: a change that died half-way leaves a listing up, and it must still be kept in step. */
  const up = (l) => l.state === "on" || (l.state === "listing" && l.was === "on");
  /** What a shop sees of a listing: never the marketplace's own ids. */
  const view = (l) => ({
    productId: l.productId, place: l.place, title: l.title, state: up(l) ? "on" : l.state, url: up(l) ? l.remote?.url ?? null : null, problem: l.problem ?? null,
    condition: l.condition, categoryId: l.categoryId, categoryName: l.categoryName ?? "", details: l.details ?? {}, lines: (l.lines ?? []).map((x) => ({ variantId: x.variantId, price: x.price, quantity: x.quantity, ...(x.page ? { page: x.page } : {}) })),
    listedAt: l.listedAt ?? null, changedAt: l.changedAt ?? null,
  });

  const driverOf = (place) => {
    if (!PLACES.includes(place)) throw bad("place must be one of " + PLACES.join(", "));
    if (!offered(place)) throw new MarketplacesError(409, "off", readyWords(place, "off"));
    return drivers[place];
  };
  const countryOf = (args) => {
    if (!/^[A-Z]{2}$/.test(String(args.country ?? ""))) throw bad("country must be a two-letter code");
    return args.country;
  };

  async function status(row) {
    const listings = (await store.list(row.shopId)).filter((l) => l.state !== "ended");
    return { enabled: config.places.length > 0, places: PLACES.filter(offered).map((place) => ({ place, name: nameOf(place) })), listings: listings.map(view) };
  }

  async function ready(row, args) {
    const driver = driverOf(args.place);
    let found;
    try { found = await driver.ready(row, { country: countryOf(args) }); } catch (err) {
      if (err instanceof MarketError && err.code) return { state: err.code, words: readyWords(args.place, err.code) };
      throw err;
    }
    return found.state === "ready" ? found : { ...found, words: readyWords(args.place, found.state) };
  }

  async function suggest(row, args) {
    const categoryId = text(args.categoryId, 20);
    if (categoryId && !/^\d+$/.test(categoryId)) throw bad("categoryId must be a number");
    const driver = driverOf(args.place);
    if (!driver.byPage) return driver.suggest(row, { country: countryOf(args), words: text(args.words, 300), categoryId });
    const lines = (Array.isArray(args.lines) ? args.lines : []).slice(0, driver.maxLines).map((l) => ({ variantId: text(l?.variantId, 64), name: text(l?.name, 100), gtin: codeOf(l), page: PAGE.test(String(l?.page ?? "")) ? l.page : "" }));
    if (!lines.length) throw bad("This product has nothing to sell yet.");
    return driver.suggest(row, { country: countryOf(args), words: text(args.words, 300), title: text(args.title, 200), lines, condition: args.condition === "used" ? "used" : "new" });
  }

  function photo(value) {
    try { const url = new URL(String(value)); return url.protocol === "https:" ? url.toString() : ""; } catch { return ""; }
  }
  const codeOf = (line) => (/^\d{8,14}$/.test(String(line?.gtin ?? "")) ? String(line.gtin) : "");
  function readLine(line) {
    const price = Math.round(Number(line?.price) * 100) / 100;
    const quantity = Number(line?.quantity);
    if (!(price > 0) || price > 100000) throw bad("Every choice needs a price.");
    if (!Number.isInteger(quantity) || quantity < 0) throw bad("quantity must be a whole number");
    const options = line.options && typeof line.options === "object" ? Object.fromEntries(Object.entries(line.options).slice(0, 5).map(([k, v]) => [text(k, 60), text(String(v ?? ""), 100)]).filter(([k, v]) => k && v)) : {};
    return { variantId: text(line.variantId, 64), name: text(line.name, 100), options, price, quantity: Math.min(quantity, 9999), photo: photo(line.photo), gtin: codeOf(line), ...(PAGE.test(String(line.page ?? "")) ? { page: line.page } : {}) };
  }
  function readProduct(args, driver) {
    if (!PRODUCT_ID.test(String(args.productId ?? ""))) throw bad("productId is needed");
    const title = text(args.title, 200);
    if (!title) throw bad("This product needs a name first.");
    const all = (Array.isArray(args.lines) ? args.lines : []).map(readLine);
    if (!all.length) throw bad("This product has nothing to sell yet.");
    // A choice with no page at a place like that isn't sold there; the rest of the product still can be.
    const lines = driver.byPage ? all.filter((l) => l.page) : all;
    if (!lines.length) throw new MarketplacesError(409, "page", `Pick which one it is on ${nameOf(args.place)} first.`);
    if (lines.length > driver.maxLines) throw new MarketplacesError(409, "too_many_choices", `${nameOf(args.place)} takes up to ${driver.maxLines} choices for one product.`);
    const condition = args.condition === "used" ? "used" : "new";
    if (driver.byPage) {
      if (new Set(lines.map((l) => l.page)).size < lines.length) throw new MarketplacesError(409, "same_page", `Two of this product's choices are on the same ${nameOf(args.place)} page. Pick a different one for each.`);
      return { productId: args.productId, title, lines, condition, categoryId: "", categoryName: "", details: {}, country: countryOf(args) };
    }
    const same = (l) => JSON.stringify(Object.keys(l.options).length ? Object.entries(l.options).sort() : l.name);
    if (new Set(lines.map(same)).size < lines.length) throw new MarketplacesError(409, "same_choices", "Two of this product's choices have the same name. Give each its own, then list it.");
    const photos = [...new Set((Array.isArray(args.photos) ? args.photos : []).map(photo).filter(Boolean))].slice(0, 24);
    if (!photos.length) throw new MarketplacesError(409, "photo", "This product needs a photo first.");
    if (!/^\d{1,12}$/.test(String(args.categoryId ?? ""))) throw bad("Choose a category.");
    const details = args.details && typeof args.details === "object" ? Object.fromEntries(Object.entries(args.details).slice(0, 60).map(([k, v]) => [text(k, 65), (Array.isArray(v) ? v : [v]).map((x) => text(String(x ?? ""), 100)).filter(Boolean).slice(0, 10)]).filter(([k, v]) => k && v.length)) : {};
    const from = args.from && typeof args.from === "object" ? args.from : {};
    const address = { postalCode: text(from.postalCode, 16), city: text(from.city, 100), region: text(from.region, 60) };
    if (!address.postalCode && !(address.city && address.region)) throw new MarketplacesError(409, "address", "Add your shop's address in Settings first, so buyers see where it ships from.");
    const policies = args.policies && typeof args.policies === "object" ? Object.fromEntries(["payment", "returns", "shipping"].map((k) => [k, text(args.policies[k], 40)])) : {};
    return {
      productId: args.productId, title, description: text(args.description, 20000), photos, lines, details, condition, book: args.book === true,
      categoryId: String(args.categoryId), categoryName: text(args.categoryName, 200), country: countryOf(args), from: address, policies,
    };
  }

  function refused(place, err) {
    if (err instanceof MarketplacesError) return err;
    if (err instanceof MarketError) return new MarketplacesError(err.lost || err.code ? 409 : err.status >= 500 || err.status === 429 ? 502 : 422, err.lost ? "lost" : err.code ?? "refused", refusalWords(place, err));
    console.error("A marketplace call failed:", err);
    return new MarketplacesError(502, "no_answer", `${nameOf(place)} didn't answer. Try again in a few minutes.`);
  }

  async function list(row, args) {
    const { place } = args;
    const driver = driverOf(place);
    const product = readProduct(args, driver);
    const { policies, from, photos, description, lines, ...kept } = product;
    const claim = await store.claim(row.shopId, place, product.productId, { ...kept, shopId: row.shopId, place, state: "listing", listingAt: iso() }, { staleBefore: iso(now() - LISTING_STALE_MS), most: MAX_LISTINGS });
    if (claim.full) throw new MarketplacesError(409, "full", "Your shop has listed as many products as it can here. Ask us for more room.");
    if (!claim.claimed) throw new MarketplacesError(409, "listing", "This product is being listed right now.");
    const before = claim.existing;
    const patch = (make) => store.patch(row.shopId, place, product.productId, make);
    try {
      const done = await driver.list(row, product, { have: before?.remote ?? {}, keep: (part) => patch((l) => ({ remote: { ...(l.remote ?? {}), ...part } })) });
      // Choices the product no longer has: their old numbers stay on record, so a sale already on its way still finds them.
      const gone = (before?.lines ?? []).filter((l) => l.offerId && !done.lines.some((x) => x.sku === l.sku));
      if (gone.length && !driver.byPage && done.remote.listingId === before.remote?.listingId) await driver.update(row, { ...product, remote: done.remote }, gone.map((l) => ({ ...l, quantity: 0 }))).catch(() => {});
      const after = await patch((l) => ({
        ...kept, state: "on", problem: null, remote: { ...(l.remote ?? {}), ...done.remote }, lines: done.lines, old: [...new Map([...(l.old ?? []), ...gone.map(({ sku, variantId }) => ({ sku, variantId }))].map((x) => [x.sku, x])).values()].slice(-200),
        listedAt: l.listedAt ?? iso(), changedAt: iso(), lookedAt: null,
      }));
      await log(row.shopId, place, before?.state === "on" ? "changed" : "listed", { productId: product.productId });
      return { listing: view(after) };
    } catch (err) {
      const no = refused(place, err);
      // A listing that was already up is still up, with a note; a first try that failed is not one.
      await patch(() => ({ state: before?.state === "on" ? "on" : "failed", problem: no.message, changedAt: iso() }));
      await log(row.shopId, place, "refused", { productId: product.productId, detail: String(err?.message || err).slice(0, 500) });
      throw no;
    }
  }

  const live = (l) => up(l) || Boolean(l.remote?.listingId && l.state !== "ended");

  async function endOne(row, listing) {
    if (live(listing)) await drivers[listing.place].end(row, listing);
    const after = await store.patch(row.shopId, listing.place, listing.productId, (l) => ({ state: "ended", problem: null, endedAt: iso(), remote: { ...(l.remote ?? {}), listingId: null, url: null } }));
    await log(row.shopId, listing.place, "ended", { productId: listing.productId });
    return after;
  }
  async function end(row, args) {
    driverOf(args.place);
    const ids = [...new Set(Array.isArray(args.productIds) ? args.productIds : [])].filter((id) => PRODUCT_ID.test(String(id))).slice(0, 100);
    if (!ids.length) throw bad("productIds is needed");
    for (const id of ids) {
      const listing = await store.get(row.shopId, args.place, id);
      if (!listing || listing.state === "ended") continue;
      try { await endOne(row, listing); } catch (err) { throw refused(args.place, err); }
    }
    return { ended: ids };
  }

  const lookDue = (l) => {
    const age = now() - (Date.parse(l.lookedAt || l.changedAt) || 0);
    return age > (now() - (Date.parse(l.changedAt) || 0) < DAY_MS ? CHECK_SOON_MS : DAY_MS);
  };
  /** Reads what the place thinks of a listing by now. No answer changes nothing: it is asked again next time. */
  async function lookAt(row, driver, listing) {
    let said;
    try { said = await driver.check(row, listing); } catch { return; }
    const problem = said ? refusalWords(listing.place, new MarketError(422, null, said)) : null;
    await store.patch(row.shopId, listing.place, listing.productId, () => ({ problem, lookedAt: iso() }));
  }

  async function sync(row, args) {
    const driver = driverOf(args.place);
    const sent = new Map((Array.isArray(args.products) ? args.products : []).filter((p) => PRODUCT_ID.test(String(p?.productId ?? ""))).map((p) => [p.productId, p]));
    const listings = (await store.list(row.shopId, args.place)).filter(up);
    let updated = 0;
    let looked = 0;
    const problems = [];
    const left = [];
    const started = now();
    for (const listing of listings) {
      const product = sent.get(listing.productId);
      if (!product) continue;
      if (now() - started > SYNC_MS) { left.push(listing.productId); continue; }
      const nowLines = new Map((Array.isArray(product.lines) ? product.lines : []).map((l) => [text(l?.variantId, 64), l]));
      const changes = listing.lines.flatMap((line) => {
        const fresh = nowLines.get(line.variantId);
        // A choice, or a whole product, the shop no longer sells: no copies left to sell there either.
        const quantity = fresh && Number.isInteger(fresh.quantity) ? Math.min(9999, Math.max(0, fresh.quantity)) : 0;
        const price = fresh && Number(fresh.price) > 0 ? Math.round(Number(fresh.price) * 100) / 100 : line.price;
        return product.again !== true && quantity === line.quantity && price === line.price ? [] : [{ ...line, quantity, price }];
      });
      if (!changes.length) {
        if (driver.check && looked < CHECKS_AT_ONCE && lookDue(listing)) { looked += 1; await lookAt(row, driver, listing); }
        continue;
      }
      try {
        const { done, refused: no } = await driver.update(row, listing, changes);
        const problem = no.length ? refusalWords(args.place, new MarketError(422, null, no[0])) : null;
        await store.patch(row.shopId, args.place, listing.productId, (l) => ({ lines: l.lines.map((x) => (done.includes(x.sku) ? changes.find((c) => c.sku === x.sku) : x)), problem, changedAt: iso() }));
        updated += done.length;
        if (problem) problems.push({ productId: listing.productId, words: problem });
      } catch (err) {
        const no = refused(args.place, err);
        // Down for a moment or no longer connected: the same for every other product, so stop here and try next time.
        if (no.status === 502 || no.code === "lost" || no.code === "connect") throw no;
        await store.patch(row.shopId, args.place, listing.productId, () => ({ problem: no.message }));
        problems.push({ productId: listing.productId, words: no.message });
      }
    }
    return { updated, problems, left };
  }

  async function orders(row, args) {
    const { place } = args;
    const driver = driverOf(place);
    if (!isTime(args.since)) throw bad("since must be a time");
    const erased = (Array.isArray(args.erased) ? args.erased : []).filter((b) => BUYER.test(String(b))).slice(0, 200);
    const listings = await store.list(row.shopId, place);
    const mark = args.mark && typeof args.mark === "object" && JSON.stringify(args.mark).length < 60_000 ? args.mark : null;
    let found;
    try { found = await driver.orders(row, { since: args.since, countries: [...new Set(listings.map((l) => l.country).filter(Boolean))], mark }); } catch (err) {
      const no = refused(place, err);
      await store.note(row.shopId, place, (m) => (m.problem === no.message ? null : { problem: no.message, problemAt: iso() }));
      throw no;
    }
    const bySku = new Map(listings.flatMap((l) => [...(l.old ?? []), ...(l.lines ?? [])].map((x) => [x.sku, { productId: l.productId, variantId: x.variantId || "" }])));
    // Sales of things the owner listed there by hand are theirs alone: only orders with one of our listings come over.
    const ours = found.orders.filter((o) => o.lines.some((l) => bySku.has(l.sku))).map((o) => ({ ...o, lines: o.lines.map(({ sku, ...l }) => ({ ...l, ...(bySku.get(sku) ?? {}) })) }));
    for (const buyer of new Set(ours.map((o) => o.buyer).filter(Boolean))) await store.addBuyer(place, buyer, row.shopId);
    const at = now();
    const note = await store.note(row.shopId, place, (m) => {
      const left = (m.erase ?? []).filter((b) => !erased.includes(b));
      const changed = Boolean(m.problem) || ours.length > 0 || left.length !== (m.erase ?? []).length || !(Date.parse(m.readAt) > at - NOTE_EVERY_MS);
      return changed ? { problem: null, problemAt: null, readAt: iso(), erase: left, ...(ours.length ? { orderAt: iso() } : {}) } : null;
    });
    return { orders: ours, until: found.until, ...(found.mark ? { mark: found.mark } : {}), listed: listings.filter(up).map((l) => ({ productId: l.productId })), erase: note?.erase ?? [] };
  }

  async function ship(row, args) {
    const driver = driverOf(args.place);
    if (!ORDER_ID.test(String(args.orderId ?? ""))) throw bad("orderId is needed");
    const lines = (Array.isArray(args.lines) ? args.lines : []).map((l) => ({ lineId: text(l?.lineId, 40), quantity: Number(l?.quantity) })).filter((l) => l.lineId && Number.isInteger(l.quantity) && l.quantity > 0);
    if (!lines.length) throw bad("lines is needed");
    try {
      await driver.ship(row, { orderId: args.orderId, lines, carrier: text(args.carrier, 60), tracking: text(args.tracking, 60), shippedAt: isTime(args.shippedAt) ? args.shippedAt : iso(), country: /^[A-Z]{2}$/.test(String(args.country ?? "")) ? args.country : null });
    } catch (err) { throw refused(args.place, err); }
    return { told: true };
  }

  const OPS = { "market.status": status, "market.ready": ready, "market.suggest": suggest, "market.list": list, "market.end": end, "market.sync": sync, "market.orders": orders, "market.ship": ship };

  /** Every listing of a shop comes down, in one place or all. Answers how many wouldn't. */
  async function endAll(shopId, place = null) {
    const row = await registry.getShop(shopId);
    if (!row) return { ended: 0, stillUp: 0 };
    let ended = 0;
    let stillUp = 0;
    let lost = false;
    for (const listing of (await store.list(shopId, place)).filter(live)) {
      try { await endOne({ ...row, shopId }, listing); ended += 1; } catch (err) {
        stillUp += 1;
        lost = lost || Boolean(err?.lost) || err?.code === "connect";
        await store.patch(shopId, listing.place, listing.productId, () => ({ problem: refusalWords(listing.place, err instanceof MarketError ? err : new MarketError(502)) }));
      }
    }
    return { ended, stillUp, lost };
  }

  return {
    offered, endAll,

    /** Before a place is disconnected its listings come down while Colophon still can, or they would sell copies that aren't there. */
    async beforeDisconnect(shopId, place) {
      const { stillUp, lost } = await endAll(shopId, place);
      if (stillUp && !lost) throw new MarketplacesError(502, "still_listed", `${nameOf(place)} didn't answer, so ${stillUp} of your products ${stillUp === 1 ? "is" : "are"} still for sale there. Try again in a few minutes.`);
    },

    /** The shop's door: `X-Shop-Id` + `Authorization: Bearer <service key>`, body { op, args }. */
    async shopCall({ headers, body } = {}) {
      let place = null;
      try {
        const get = (name) => {
          const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
          return typeof found?.[1] === "string" ? found[1] : "";
        };
        const shopId = get("x-shop-id");
        const row = shopId ? await registry.getShop(shopId) : null;
        // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
        if (!row || !serviceKeyMatches(get("authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) throw new MarketplacesError(401, "unknown_shop", "This shop can't use the platform's marketplaces.");
        const op = body && typeof body === "object" && Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
        if (!op) throw bad("Unknown call.");
        if (row.status === "abandoned") throw new MarketplacesError(403, "shop_closed", "This shop is closed.");
        const args = body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {};
        place = args.place;
        return { status: 200, body: await op({ ...row, shopId }, args) };
      } catch (err) {
        const known = refused(place, err);
        return { status: known.status, body: { error: { code: known.code, message: known.message, ...known.extra } } };
      }
    },

    /** For the control room: a shop's places with what went wrong, and its listings. Never the marketplace's own ids, never a buyer. */
    async controlRoom(shopId) {
      const [listings, marks] = await Promise.all([store.list(shopId), store.notes(shopId)]);
      return PLACES.map((place) => {
        const here = listings.filter((l) => l.place === place);
        const mark = marks.find((m) => m.place === place) ?? {};
        return {
          place, name: nameOf(place), listed: here.filter(up).length, ended: here.filter((l) => l.state === "ended").length,
          problem: mark.problem ?? null, problemAt: mark.problemAt ?? null, readAt: mark.readAt ?? null, orderAt: mark.orderAt ?? null,
          refused: here.filter((l) => l.problem && l.state !== "ended").map((l) => ({ title: l.title, words: l.problem })).slice(0, 20),
        };
      }).filter((p) => p.listed || p.ended || p.problem || p.readAt || p.refused.length);
    },
  };
}
