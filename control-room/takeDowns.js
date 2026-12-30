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
//        reportId, again, back: { at, by, onSale }, history: [{ at, by, what }] }
//   2. `platform/takenDown` in the shop's own folder, rebuilt from 1 each time: its rules refuse to publish what is listed
//      and its server archives one that a server path published (apps/shop src/shared/takenDown.ts).
//   3. the product itself: archived, or put back as it was.
//   4. the letter to the owner, as a conversation in Inbox › Questions: their answer comes back there.
// Nothing else about the product is touched, and nothing is deleted.
import { createHash } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { hostOf, shopMeant } from "./reports.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";

const DAY = 86_400_000;
export const TAKEN_DOWN_DOC = "platform/takenDown";
/** Why a product comes down: the terms' own reasons. The words for each are the page's (ui/takeDownsPage.js). */
export const TAKE_DOWN_REASONS = Object.freeze(["banned", "copied", "untrue", "unsafe", "other"]);
/** Products of one shop looked through for a title, and the most shown. */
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

export function createTakeDowns({ admins, registry, shopData, auditLog, store, inbox = null, tickets = null, activity = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  const adminBy = (claims) => adminOf(claims, admins, now().getTime());
  const website = (row) => (row.website ? `https://${String(row.website).replace(/^https?:\/\//i, "").replace(/\/+$/, "")}` : null);
  const addressOf = (row, id, book) => (website(row) ? `${website(row)}/books/${encodeURIComponent(book.slug || id)}` : null);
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

  /** The shop's own list, always written whole from the decisions here, so a step missed once is put right by the next. */
  async function writeList(shopId) {
    const down = (await store.list()).filter((item) => item.shopId === shopId && item.state === "down");
    await shopData.set(shopId, TAKEN_DOWN_DOC, { items: Object.fromEntries(down.map((item) => [item.productId, { at: item.at, why: item.why }])) });
  }
  const archive = (item) => shopData.changeField(item.shopId, `books/${item.productId}`, "status", (status) => (status === "archived" || status === "draft" ? null : "archived"));

  /** The letter goes out as a conversation. One that couldn't be sent never undoes what was done: `told` says which. */
  async function letter(claims, item, step, { subject, body }) {
    try {
      const { ticket } = await inbox.write(claims, { shopId: item.shopId, subject, body, requestId: `take-down-${step}-${item.turn}-${createHash("sha256").update(item.id).digest("hex").slice(0, 12)}` });
      return { told: true, ticketId: ticket.id, problem: null };
    } catch (failure) {
      return { told: false, ticketId: null, problem: failure.message };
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
      return { items, look, waiting: items.filter((item) => item.onSale || item.answered).length + look.length };
    },

    /** The product somebody means: by its page's address, or by its name inside one shop. */
    async find(claims, { q = "", shopId = null, productId = null } = {}) {
      adminBy(claims);
      const typed = line(q, 500);
      const slug = productSlug(typed);
      let id = shopId;
      if (!id) {
        const shops = (await registry.listShops()).filter((row) => row.status === "live");
        id = hostOf(typed) || slug ? shopMeant(typed, shops) : null;
        if (!id) return { shop: null, products: [], shops: shops.map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null })).sort((a, b) => a.name.localeCompare(b.name)) };
      }
      const row = await shopOf(id);
      const books = productId && isId(productId)
        ? [{ id: productId, data: await shopData.get(id, `books/${productId}`) }].filter((book) => book.data)
        : await shopData.find(id, "books", { limit: PRODUCTS_READ });
      const words = slug || hostOf(typed) ? [] : typed.toLowerCase().split(" ").filter(Boolean);
      const match = ({ id: bookId, data }) => (productId ? true : slug ? data?.slug === slug || bookId === slug : words.every((word) => String(data?.title ?? "").toLowerCase().includes(word)));
      const found = books.filter((book) => book.data && match(book)).sort((a, b) => onSale(b.data) - onSale(a.data) || String(a.data.title ?? "").localeCompare(String(b.data.title ?? "")));
      const down = new Set((await store.list()).filter((item) => item.shopId === id && item.state === "down").map((item) => item.productId));
      const yearAgo = new Date(now().getTime() - 365 * DAY).toISOString();
      const before = (await store.list()).filter((item) => item.shopId === id).reduce((n, item) => n + (item.history ?? []).filter((h) => h.what === "down" && h.at > yearAgo).length, 0);
      return {
        shop: { shopId: id, name: row.pressName ?? id, website: row.website ?? null, testShop: row.testShop === true, french: shopMailLanguage(row) === "fr", before },
        products: found.slice(0, MOST_SHOWN).map((book) => ({ ...productRow(row, book.id, book.data), down: down.has(book.id) })), more: Math.max(0, found.length - MOST_SHOWN),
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
        ticketId: null, reportId: typeof reportId === "string" ? reportId : null, again: null, back: null, history: [...(was?.history ?? []), { at: at(), by, what: "down" }].slice(-40),
      } : was;
      if (fresh) await store.update(id, () => item);
      await writeList(shopId);
      await archive(item);
      if (fresh) {
        if ((row.bannedScan?.flags ?? []).some((flag) => flag.productId === productId)) await registry.updateShop(shopId, { bannedScan: { ...row.bannedScan, flags: row.bannedScan.flags.filter((flag) => flag.productId !== productId) } });
        await log(shopId, "product-taken-down", { by, productId, title, reason, why });
      }
      const sent = words && !item.ticketId ? await letter(claims, item, "down", words) : { told: Boolean(item.ticketId), ticketId: item.ticketId, problem: null };
      if (sent.ticketId && sent.ticketId !== item.ticketId) await store.update(id, (now) => (now ? { ...now, ticketId: sent.ticketId } : null));
      return { id, state: "down", told: sent.told, problem: sent.problem };
    },

    /** Back as it was. A product the owner has since changed to a draft, or deleted, is left the way they have it. */
    async back(claims, input = {}) {
      const by = adminBy(claims);
      const item = await need(input.id);
      const row = await shopOf(item.shopId);
      const words = letterWords({ ...input, tell: input.tell === true }, row);
      if (item.state !== "down") return { id: item.id, state: "back", onSale: Boolean(item.back?.onSale), told: false, problem: null };
      if (!(await auditLog.ready(item.shopId))) throw new ControlError(409, "The shop's records aren't ready yet.");
      await store.update(item.id, (now) => ({ ...now, state: "back", again: null, back: { at: at(), by, onSale: false }, history: [...(now.history ?? []), { at: at(), by, what: "back" }].slice(-40) }));
      await writeList(item.shopId);
      let shown = false;
      if (item.was === "published") await shopData.changeField(item.shopId, `books/${item.productId}`, "status", (status) => { shown = status === "archived"; return shown ? "published" : null; });
      if (shown) await store.update(item.id, (now) => ({ ...now, back: { ...now.back, onSale: true } }));
      await log(item.shopId, "product-put-back", { by, productId: item.productId, title: item.title });
      const sent = words ? await letter(claims, item, "back", words) : { told: false, problem: null };
      return { id: item.id, state: "back", onSale: shown, told: sent.told, problem: sent.problem };
    },

    async again(claims, { id } = {}) {
      const by = adminBy(claims);
      const item = await need(id);
      if (item.state !== "down") throw new ControlError(409, "You put that product back, so it can be on sale.");
      await shopOf(item.shopId);
      await writeList(item.shopId);
      await archive(item);
      await store.update(id, (now) => ({ ...now, again: null, history: [...(now.history ?? []), { at: at(), by, what: "again" }].slice(-40) }));
      await log(item.shopId, "product-taken-down", { by, productId: item.productId, title: item.title, again: true });
      return { id, state: "down" };
    },

    /** The daily look: a product that got back on sale by itself (a shop still on older code) is said on Today. It only reads. */
    async check() {
      const shops = new Set((await registry.listShops()).filter((row) => row.status === "live").map((row) => row.shopId));
      for (const item of (await store.list()).filter((row) => row.state === "down" && shops.has(row.shopId)).slice(0, MOST_CHECKED)) {
        const { onSale: selling } = await standing(item);
        if (selling === null || selling === Boolean(item.again)) continue;
        await store.update(item.id, (now) => (now?.state === "down" ? { ...now, again: selling ? at() : null } : null));
      }
    },

    /** For Today's list. */
    async waiting() {
      const found = (await store.list()).filter((item) => item.state === "down" && item.again);
      return Promise.all(found.map(async (item) => ({ id: item.id, at: item.again, title: item.title, name: (await registry.getShop(item.shopId))?.pressName ?? item.shopId })));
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
