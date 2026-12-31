// Taking one product off a shop's website (control room, 30 December 2026; docs/decisions/2026-12-30-take-down-one-product.md).
// The terms promise it: "We may hide a product or pause a shop that breaks these rules. We tell you why, in writing, and
// how to ask us to look again." Inbox › Reports › Taken down (ui/takeDownsPage.js).
//
//   GET  /api/control/take-downs         { items, look, waiting }: what is down or was, and what the weekly look found
//   POST /api/control/take-downs/find    { q, shopId?, productId? } -> { shop, products } | { shops }: the product somebody means
//   POST /api/control/take-downs/down    { shopId, productId, reason, why, tell, subject, body, reportId? }
//   POST /api/control/take-downs/back    { id, tell, subject, body }
//   POST /api/control/take-downs/again   { id }: a product that got back on sale by itself comes off once more
//
// Where it is held, in this order each time, so a step that fails leaves the product no more on sale than before and
// pressing again finishes it:
//   1. `takeDowns/<shopId>_<productId>` in the platform's own records (never readable from a browser): the decision.
//      { id, shopId, productId, title, address, photo, reason, why, was, state: "down" | "back", at, by, turn, ticketId,
//        reportId, logged, again, copy, back: { at, by, onSale, done }, history: [{ at, by, what }] }
//   2. `platform/takenDown` in the shop's own folder, one line a product, put right again by the daily look: its rules refuse to publish what is listed
//      and its server archives one that a server path published (apps/shop src/shared/takenDown.ts).
//   3. the product itself: archived, or put back as it was.
//   4. the letter to the owner, as a conversation in Inbox › Questions: their answer comes back there.
// Nothing else about the product is touched, and nothing is deleted.
import { createHash } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { hostOf, shopMeant } from "./reports.js";
import { siteUrlOf } from "../services/domains/names.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";

const DAY = 86_400_000;
export const TAKEN_DOWN_DOC = "platform/takenDown";
/** Why a product comes down: the terms' own reasons. The words for each are the page's (ui/takeDownsPage.js). */
export const TAKE_DOWN_REASONS = Object.freeze(["banned", "copied", "untrue", "unsafe", "other"]);
/** Products of one shop looked through for a title, and the most shown. A page's own address is looked up by itself first. */
const PRODUCTS_READ = 2000;
const MOST_SHOWN = 12;
/** Most products checked each time the page opens or the daily look runs. */
const MOST_CHECKED = 200;

const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, most) : "");
const onSale = (book) => Boolean(book) && (book.status || "published") === "published";
const isId = (value) => typeof value === "string" && value.length > 0 && value.length <= 200 && !value.includes("/");
export const takeDownId = (shopId, productId) => `${shopId}_${createHash("sha256").update(productId).digest("hex").slice(0, 16)}`;

/** The product part of a page's address: "https://moth.example/books/red-mug?x" -> "red-mug". */
export function productSlug(address) {
  const [, slug] = /\/(?:[a-z]{2}\/)?(?:books|products|shop)\/([^/?#\s]+)/i.exec(String(address ?? "")) ?? [];
  if (!slug) return "";
  try { return decodeURIComponent(slug); } catch { return slug; }
}

/** The address the storefront gives a product saved without one (apps/shop functions/frontDoorRoutes.js titleSlug). */
export const titleSlug = (title) => String(title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
/** The same product under another name for it: "Knife (copy)" is "Knife". */
const sameTitle = (title) => line(title, 200).toLowerCase().replace(/\s*\((?:copy|copie)(?: \d+)?\)\s*$/i, "");

export function createTakeDowns({ admins, registry, shopData, auditLog, store, inbox = null, tickets = null, takeBackEmail = null, activity = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  const adminBy = (claims) => adminOf(claims, admins, now().getTime());
  const addressOf = (row, id, book) => `${siteUrlOf(row)}/books/${encodeURIComponent(book.slug || titleSlug(book.title) || id)}`;
  const photoOf = (book) => {
    const photo = book.photoUrl || (Array.isArray(book.photos) ? book.photos[0]?.url : null);
    return typeof photo === "string" && /^https:\/\//i.test(photo) ? photo : null;
  };
  const productRow = (row, id, book) => ({ productId: id, title: line(book.title, 160) || "Untitled product", address: addressOf(row, id, book), photo: photoOf(book), onSale: onSale(book), words: line(String(book.description ?? "").replace(/<[^>]*>/g, " "), 400) });

  async function shopOf(shopId) {
    const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
    if (!row || row.status === "deleted") throw new ControlError(404, "There's no shop with that id.");
    if (row.status !== "live") throw new ControlError(409, "This shop isn't open yet, so it has nothing on sale.");
    if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own products right now.");
    return row;
  }

  async function log(shopId, what, detail) {
    const stamp = at();
    const entry = { id: `control-room-${stamp}-${what}-${createHash("sha256").update(JSON.stringify(detail)).digest("hex").slice(0, 8)}`, source: "control-room", at: stamp, what, ...detail };
    await registry.recordEvent(shopId, entry);
    if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
    if (activity) await activity.record(activityEntry({ at: stamp, by: detail.by, what, shopId, detail }));
  }

  /** One product's line on the shop's own list, on or off. The others' lines are never touched, so two presses at once both hold. */
  async function writeLine(item, held) {
    if (!(await shopData.get(item.shopId, TAKEN_DOWN_DOC))) {
      if (!held) return;
      await shopData.create(item.shopId, TAKEN_DOWN_DOC, { items: {} }).catch(async (failure) => { if (!(await shopData.get(item.shopId, TAKEN_DOWN_DOC))) throw failure; });
    }
    await shopData.changeField(item.shopId, TAKEN_DOWN_DOC, "items", (items) => {
      const { [item.productId]: was, ...rest } = items ?? {};
      return held ? { ...rest, [item.productId]: { at: item.at, why: item.why } } : was ? rest : null;
    });
  }
  /** Says whether this is what took it off sale. */
  const archive = async (item) => {
    let mine = false;
    await shopData.changeField(item.shopId, `books/${item.productId}`, "status", (status) => { mine = status !== "archived" && status !== "draft"; return mine ? "archived" : null; });
    return mine;
  };

  /** The letter goes out as a conversation. One that couldn't be sent never undoes what was done: `told` says which. */
  async function letter(claims, item, step, { subject, body }) {
    try {
      const { ticket } = await inbox.write(claims, { shopId: item.shopId, subject, body, requestId: `take-down-${step}-${item.turn}-${createHash("sha256").update(item.id).digest("hex").slice(0, 12)}` });
      return { told: true, ticketId: ticket.id, waits: false, problem: null };
    } catch (failure) {
      // The conversation is kept when only its email failed (inbox.js), and an email that can wait goes by itself later.
      return { told: false, ticketId: failure.ticketId ?? null, waits: Boolean(failure.ticketId), problem: failure.message };
    }
  }
  function letterWords({ tell, subject, body }, row) {
    if (!tell) return null;
    if (row.testShop === true) throw new ControlError(409, "Test shops have no owner to write to. Take it down without an email.");
    if (!inbox) throw new ControlError(503, "The control room can't write to owners right now.");
    const said = { subject: line(subject, 140), body: text(body, 5000) };
    if (!said.subject || said.body.length < 20) throw new ControlError(400, "Write the owner a few words: what it is, why, and how to ask you to look again.");
    return said;
  }

  /** Whether the owner answered since, and whether the product found its way back on sale. */
  async function standing(item) {
    const out = { onSale: null, gone: false, answered: false };
    if (item.state !== "down") return out;
    const [book, ticket] = await Promise.all([
      shopData.get(item.shopId, `books/${item.productId}`).catch(() => undefined),
      item.ticketId && tickets ? tickets.get(item.ticketId).catch(() => null) : null,
    ]);
    if (book !== undefined) { out.gone = !book; out.onSale = onSale(book); }
    const last = ticket?.messages?.at(-1);
    out.answered = Boolean(last && last.from !== "support" && ticket.status !== "closed");
    return out;
  }

  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That product isn't on the list any more."); })();

  /**
   * Holds a product off sale: its line on the shop's list and, with `off`, the product itself. False when it was put
   * back while this ran, and then what this did is undone: a put-back always wins.
   */
  async function hold(item, { off = true } = {}) {
    const isDown = async () => (await store.get(item.id))?.state === "down";
    if (!(await isDown())) return false;
    await writeLine(item, true);
    const archived = off && await archive(item);
    if (await isDown()) return true;
    await writeLine(item, false);
    if (archived && item.was === "published") await shopData.changeField(item.shopId, `books/${item.productId}`, "status", (status) => (status === "archived" ? "published" : null));
    return false;
  }
  const putBackMeanwhile = () => new ControlError(409, "Somebody put it back a moment ago, so it stays on sale.");

  return {
    async read(claims) {
      adminBy(claims);
      const [all, shops] = await Promise.all([store.list(), registry.listShops()]);
      const byId = new Map(shops.filter((row) => row.status !== "deleted").map((row) => [row.shopId, row]));
      const kept = all.filter((item) => byId.has(item.shopId)).sort((a, b) => b.at.localeCompare(a.at));
      const stands = new Map(await Promise.all(kept.filter((item) => item.state === "down").slice(0, MOST_CHECKED).map(async (item) => [item.id, await standing(item)])));
      const items = kept.map((item) => {
        const row = byId.get(item.shopId);
        return { ...item, ...(stands.get(item.id) ?? { onSale: null, gone: false, answered: false }), shopName: row.pressName ?? item.shopId, website: row.website ?? null, testShop: row.testShop === true, french: shopMailLanguage(row) === "fr" };
      });
      // The weekly look (bannedScan.js): products whose words are on the can't-be-sold list, waiting for a person.
      const look = shops.filter((row) => row.status === "live" && row.testShop !== true).flatMap((row) => (row.bannedScan?.flags ?? []).map((flag) => ({
        key: flag.key, shopId: row.shopId, shopName: row.pressName ?? row.shopId, website: row.website ?? null, productId: flag.productId, title: flag.title, at: row.bannedScan.at ?? null,
        found: (flag.found ?? []).map((group) => `${group.group}: ${group.words.join(", ")}`).join("; "),
      })));
      return { items, look, waiting: items.filter((item) => item.onSale || item.copy || item.answered || item.back?.done === false).length + look.length };
    },

    /** The product somebody means: by its page's address, or by its name inside one shop. */
    async find(claims, { q = "", shopId = null, productId = null } = {}) {
      adminBy(claims);
      const typed = line(q, 500);
      const slug = productSlug(typed);
      const shops = (await registry.listShops()).filter((row) => row.status === "live");
      // A pasted address says which shop by itself, whatever was picked before.
      let id = (hostOf(typed) && !productId ? shopMeant(typed, shops) : null) ?? (hostOf(typed) && !productId && slug ? null : shopId);
      if (!id) {
        id = shopMeant(typed, shops);
        if (!id) return { shop: null, products: [], shops: shops.map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null })).sort((a, b) => a.name.localeCompare(b.name)) };
      }
      const row = await shopOf(id);
      const books = productId && isId(productId)
        ? [{ id: productId, data: await shopData.get(id, `books/${productId}`) }].filter((book) => book.data)
        : await shopData.find(id, "books", { limit: PRODUCTS_READ });
      // A shop with more products than are looked through: the one at this address is asked for by name.
      const cut = !productId && books.length >= PRODUCTS_READ;
      if (cut && slug) {
        const byId = isId(slug) ? await shopData.get(id, `books/${slug}`) : null;
        const named = [...await shopData.find(id, "books", { where: [["slug", "==", slug]], limit: 5 }), ...(byId ? [{ id: slug, data: byId }] : [])];
        books.push(...named.filter((one) => !books.some((book) => book.id === one.id)));
      }
      const inSets = (bookId) => books.filter((book) => onSale(book.data) && (book.data?.bundleItems ?? []).some((part) => part?.bookId === bookId)).map((book) => line(book.data.title, 160) || "A set");
      const words = slug || hostOf(typed) || !shopId ? [] : typed.toLowerCase().split(" ").filter(Boolean);
      const match = ({ id: bookId, data }) => (productId ? true : slug ? [data?.slug, titleSlug(data?.title), bookId].includes(slug) : words.every((word) => String(data?.title ?? "").toLowerCase().includes(word)));
      const found = books.filter((book) => book.data && match(book)).sort((a, b) => onSale(b.data) - onSale(a.data) || String(a.data.title ?? "").localeCompare(String(b.data.title ?? "")));
      const down = new Set((await store.list()).filter((item) => item.shopId === id && item.state === "down").map((item) => item.productId));
      const yearAgo = new Date(now().getTime() - 365 * DAY).toISOString();
      const before = (await store.list()).filter((item) => item.shopId === id).reduce((n, item) => n + (item.history ?? []).filter((h) => h.what === "down" && h.at > yearAgo).length, 0);
      return {
        shop: { shopId: id, name: row.pressName ?? id, website: row.website ?? null, testShop: row.testShop === true, french: shopMailLanguage(row) === "fr", before },
        products: found.slice(0, MOST_SHOWN).map((book) => ({ ...productRow(row, book.id, book.data), down: down.has(book.id), sets: inSets(book.id).slice(0, 5) })), more: Math.max(0, found.length - MOST_SHOWN), ...(cut ? { read: PRODUCTS_READ } : {}),
      };
    },

    async down(claims, input = {}) {
      const by = adminBy(claims);
      const { shopId, productId, reason, reportId = null } = input;
      const row = await shopOf(shopId);
      if (!isId(productId)) throw new ControlError(400, "Pick the product.");
      if (!TAKE_DOWN_REASONS.includes(reason)) throw new ControlError(400, "Pick why it comes down.");
      const why = line(input.why, 400);
      if (why.length < 10) throw new ControlError(400, "Say why in a sentence. The owner reads it on the product's page.");
      const tell = input.tell !== false;
      const words = letterWords({ ...input, tell }, row);
      if (!(await auditLog.ready(shopId))) throw new ControlError(409, "The shop's records aren't ready yet.");
      const book = await shopData.get(shopId, `books/${productId}`);
      if (!book) throw new ControlError(404, "That product isn't in the shop any more.");
      const id = takeDownId(shopId, productId);
      const was = await store.get(id);
      // Pressed twice, or a second person: the first decision stands, and any step it missed is finished below.
      const fresh = was?.state !== "down";
      const { title, address, photo } = productRow(row, productId, book);
      const item = fresh ? {
        id, shopId, productId, title, address, photo, reason, why, was: onSale(book) ? "published" : book.status, state: "down", at: at(), by, turn: (was?.turn ?? 0) + 1,
        ticketId: null, reportId: typeof reportId === "string" ? reportId : null, logged: false, again: null, copy: null, back: null, history: [...(was?.history ?? []), { at: at(), by, what: "down" }].slice(-40),
      } : was;
      if (fresh) await store.update(id, () => item);
      if (!(await hold(item))) throw putBackMeanwhile();
      // Written down once, however many presses it took to finish.
      if (!item.logged) {
        if ((row.bannedScan?.flags ?? []).some((flag) => flag.productId === productId)) await registry.updateShop(shopId, { bannedScan: { ...row.bannedScan, flags: row.bannedScan.flags.filter((flag) => flag.productId !== productId) } });
        await log(shopId, "product-taken-down", { by: item.by, productId, title: item.title, reason: item.reason, why: item.why });
        await store.update(id, (now) => (now ? { ...now, logged: true } : null));
      }
      const sent = words && !item.ticketId ? await letter(claims, item, "down", words) : { told: Boolean(item.ticketId), ticketId: item.ticketId, waits: false, problem: null };
      if (sent.ticketId && sent.ticketId !== item.ticketId) await store.update(id, (now) => (now ? { ...now, ticketId: sent.ticketId } : null));
      return { id, state: "down", told: sent.told, waits: sent.waits, problem: sent.problem };
    },

    /** Back as it was. A product the owner has since changed to a draft, or deleted, is left the way they have it. */
    async back(claims, input = {}) {
      const by = adminBy(claims);
      const item = await need(input.id);
      const row = await shopOf(item.shopId);
      const words = letterWords({ ...input, tell: input.tell === true }, row);
      if (item.state !== "down" && item.back?.done !== false) return { id: item.id, state: "back", onSale: Boolean(item.back?.onSale), told: false, waits: false, problem: null };
      if (!(await auditLog.ready(item.shopId))) throw new ControlError(409, "The shop's records aren't ready yet.");
      // Pressed again after it stopped halfway: the same decision, finished.
      if (item.state === "down") await store.update(item.id, (now) => ({ ...now, state: "back", again: null, copy: null, back: { at: at(), by, onSale: false, done: false }, history: [...(now.history ?? []), { at: at(), by, what: "back" }].slice(-40) }));
      await writeLine(item, false);
      let shown = false;
      if (item.was === "published") await shopData.changeField(item.shopId, `books/${item.productId}`, "status", (status) => { shown = status === "archived"; return shown ? "published" : null; });
      shown ||= item.was === "published" && onSale(await shopData.get(item.shopId, `books/${item.productId}`));
      // The first letter, still waiting for email to work, would say the opposite of what is true now.
      if (item.ticketId && takeBackEmail) await takeBackEmail(item.ticketId).catch(() => {});
      await log(item.shopId, "product-put-back", { by, productId: item.productId, title: item.title });
      await store.update(item.id, (now) => ({ ...now, back: { ...now.back, onSale: shown, done: true } }));
      const sent = words ? await letter(claims, item, "back", words) : { told: false, waits: false, problem: null };
      return { id: item.id, state: "back", onSale: shown, told: sent.told, waits: sent.waits, problem: sent.problem };
    },

    async again(claims, { id } = {}) {
      const by = adminBy(claims);
      const item = await need(id);
      if (item.state !== "down") throw new ControlError(409, "You put that product back, so it can be on sale.");
      await shopOf(item.shopId);
      if (!(await hold(item))) throw putBackMeanwhile();
      await store.update(id, (now) => ({ ...now, again: null, history: [...(now.history ?? []), { at: at(), by, what: "again" }].slice(-40) }));
      await log(item.shopId, "product-taken-down", { by, productId: item.productId, title: item.title, again: true });
      return { id, state: "down" };
    },

    /**
     * The daily look, for what is down: is it on sale again (a shop still on older code), is a copy of it, and does the
     * shop's own list still say so? It puts that list right and marks the rest for Today; it never takes a product down.
     * A deleted shop's rows leave with it.
     */
    async check() {
      const shops = new Map((await registry.listShops()).map((row) => [row.shopId, row]));
      const all = await store.list();
      for (const item of all) if (!shops.has(item.shopId) || shops.get(item.shopId).status === "deleted") await store.remove(item.id);
      // The longest unlooked-at first, so with more than one day's worth every one still gets its turn.
      const down = all.filter((item) => item.state === "down" && shops.get(item.shopId)?.status === "live").sort((a, b) => String(a.lookedAt ?? "").localeCompare(String(b.lookedAt ?? ""))).slice(0, MOST_CHECKED);
      const selling = new Map();
      for (const item of down) {
        try {
          await store.update(item.id, (now) => (now?.state === "down" ? { ...now, lookedAt: at() } : null));
          if (!selling.has(item.shopId)) selling.set(item.shopId, await shopData.find(item.shopId, "books", { where: [["status", "==", "published"]], limit: PRODUCTS_READ, select: ["title", "slug", "status"] }));
          if (!Object.hasOwn((await shopData.get(item.shopId, TAKEN_DOWN_DOC))?.items ?? {}, item.productId)) await hold(item, { off: false });
          const { onSale: back } = await standing(item);
          const twin = selling.get(item.shopId).find((book) => book.id !== item.productId && sameTitle(book.data?.title) === sameTitle(item.title));
          const copy = twin ? { productId: twin.id, title: line(twin.data.title, 160) } : null;
          const found = back || copy;
          if (back === null || (Boolean(found) === Boolean(item.again) && copy?.productId === item.copy?.productId)) continue;
          await store.update(item.id, (now) => (now?.state === "down" ? { ...now, again: found ? item.again ?? at() : null, copy } : null));
        } catch (failure) { console.error(`the look at ${item.id} stopped:`, failure?.message ?? failure); }
      }
    },

    /** For Today's list. */
    async waiting() {
      const live = new Map((await registry.listShops()).filter((row) => row.status === "live").map((row) => [row.shopId, row]));
      return (await store.list()).filter((item) => item.state === "down" && item.again && live.has(item.shopId))
        .map((item) => ({ id: item.id, at: item.again, title: item.title, copy: item.copy?.title ?? null, name: live.get(item.shopId).pressName ?? item.shopId }));
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const takeDownRoutes = (desk) => ({
  "GET /api/control/take-downs": (claims) => desk.read(claims),
  "POST /api/control/take-downs/find": (claims, request) => desk.find(claims, body(request)),
  "POST /api/control/take-downs/down": (claims, request) => desk.down(claims, body(request)),
  "POST /api/control/take-downs/back": (claims, request) => desk.back(claims, body(request)),
  "POST /api/control/take-downs/again": (claims, request) => desk.again(claims, body(request)),
});
