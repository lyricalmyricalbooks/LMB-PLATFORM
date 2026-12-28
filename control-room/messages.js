// Messages to presses (code plan 19.14): a short note from the control room shown at the top of every shop admin it
// reaches (every shop, the shops on one plan, or one shop), from a start to an end date. An "important" one is also
// emailed once to each press's owner. The status page's note (the run book) stays for outages.
//
// How a message reaches a shop: the platform writes the admin-only `platform/messages` document into the shop's own
// database, the same way billing writes `platform/plan` (services/billing/shopPlan.js). The shop admin follows that
// document and shows a banner (apps/shop/src/app/admin/platformMessages.ts); the storefront never reads it, and the
// shop's rules let only its admins read it and no browser write it. Not the shop profile: /shop-profile.js is public
// (anyone can read it), and changing it means putting the shop's pages live again.
//
// The document holds every message for the shop that hasn't ended yet, upcoming ones included, so a message starts and
// ends on time with no new write; the admin's banner checks the dates itself. `sweep()` rewrites every shop's document
// (nightly, beside the self-checks): it drops ended messages and reaches shops made after a message was added.
//
// Stored as pressMessages/<id> in the platform project (messagesFakes.js has the in-memory one):
//   { id, words, level, audience, startsAt, endsAt, by, reason, createdAt, endedAt?, endedBy?, endReason?,
//     emailed: { [shopId]: at } }
//
// News (24 December 2026): a message can carry a `card`: a headline, a picture and perhaps a button. It shows as a tile
// on the shop's Home until the owner closes it, and only a notice the terms promise is a banner over every page. The
// shop keeps what its owner saw, pressed and closed in its own `adminSecrets/colophonNews`, which list() counts. A
// congratulations card (week.js) is a message to one shop with `card.kind` "congrats".
//
// Clients passed in:
//   store      get(id); set(id, row); list() -> every row
//   registry   listShops(); getShop(shopId); getProfile(shopId); recordEvent(shopId, entry)
//   auditLog   ready(shopId) (whether the shop's database exists yet); write(shopId, id, entry)
//   shopData   get(shopId, path); set(shopId, path, data): the shop's own database (clients/shop.js)
//   email      optional: sendPlatform({ kind, to, data, idempotencyKey, shopId }) (services/email); without it an
//              important message is refused, so nobody thinks the presses were emailed
//   activity   optional: the activity log (activity.js)
import { createHash } from "node:crypto";
import { ControlError, adminOf, noteOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { PLANS } from "../setup/steps.js";
import { SHOP_PLACES, newsPicture } from "./newsArt.js";
import { START_DOC, shopTypeOf } from "./shopTypes.js";
import { dateText } from "../services/billing/billing.js";

/** Where a shop's messages are written in its own database (admin-only, like platform/plan). */
export const MESSAGES_DOC = "platform/messages";
/** What the owner did with the news on Home, written by the shop's own admin: { seen, pressed, closed: { [id]: at } }. */
export const NEWS_DOC = "adminSecrets/colophonNews";
export const MAX_TITLE = 70;
/** How long a congratulations card stays on Home when nobody closes it. */
export const CARD_DAYS = 14;
const MOST_CARDS = 3;
export const MAX_WORDS = 400;
/** A message can run at most this long from now: a longer note belongs on the help pages. */
export const MAX_DAYS = 60;
export const LEVELS = Object.freeze(["info", "important"]);
export const AUDIENCE_PLANS = Object.freeze(["shop", "stockroom", "both"]);

/**
 * Notices the terms promise (terms/terms.js CHANGE_NOTICE_DAYS, legal review of 3 November 2026): a price rise, a new
 * helper company or a change to the terms is told to presses by email at least this many days before it takes effect.
 * A notice is an important message with a `notice: { kind, takesEffect }`; the control room refuses one that is late.
 */
export const NOTICE_DAYS = 30;
export const NOTICE_KINDS = Object.freeze({ "price-rise": "a price rise", "new-helper": "a new helper company", "terms-change": "a change to the terms" });

/**
 * Whether presses were told in time about a change of this kind taking effect at `effectiveAt`: a notice of the kind
 * that was emailed to at least one owner, taking effect no later than that, whose message started at least
 * NOTICE_DAYS before it.
 */
export function noticeOnRecord(messages, kind, effectiveAt) {
  const when = ms(effectiveAt);
  return (messages ?? []).some((m) => m.notice?.kind === kind && Object.keys(m.emailed ?? {}).length > 0 && ms(m.notice.takesEffect) <= when
    && ms(m.startsAt) <= ms(m.notice.takesEffect) - NOTICE_DAYS * DAY);
}

/**
 * The proof that promised notices went out, newest first: what changed, when it was sent, when it takes effect, how
 * many days' notice that gave and how many owners were emailed (each address and time stays on the message).
 */
export function noticesSent(messages) {
  return (messages ?? []).filter((m) => m.notice)
    .map((m) => ({
      id: m.id, kind: m.notice.kind, words: m.words, sentAt: m.startsAt, takesEffect: m.notice.takesEffect,
      daysNotice: Math.floor((ms(m.notice.takesEffect) - ms(m.startsAt)) / DAY),
      emailed: Object.keys(m.emailed ?? {}).length, endedAt: m.endedAt ?? null,
    }))
    .sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)));
}

function noticeOf(notice, takesEffect, startMs) {
  if (notice === undefined || notice === null || notice === "") return null;
  if (!Object.hasOwn(NOTICE_KINDS, notice)) throw new ControlError(400, "Choose what the notice is about: a price rise, a new helper company or a change to the terms.");
  const effect = ms(takesEffect);
  if (!Number.isFinite(effect)) throw new ControlError(400, "Give the day the change takes effect.");
  if (effect < startMs + NOTICE_DAYS * DAY) {
    throw new ControlError(400, `The terms promise presses ${NOTICE_DAYS} days' notice: ${NOTICE_KINDS[notice]} can take effect on ${dateText(new Date(startMs + NOTICE_DAYS * DAY).toISOString())} at the earliest.`);
  }
  return { kind: notice, takesEffect: new Date(effect).toISOString() };
}

const DAY = 86_400_000;
const ms = (time) => (typeof time === "string" ? Date.parse(time) : NaN);
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/** A shop a message can reach: live, and not deleted. */
export const reachable = (row) => row?.status === "live" && row?.closing?.stage !== "deleted";

/** Whether a message is meant for this shop (its audience), whatever the dates. */
export function messageReaches(message, row) {
  const audience = message?.audience ?? {};
  if (audience.all === true) return true;
  if (typeof audience.plan === "string") return row?.plan === audience.plan;
  if (typeof audience.shopId === "string") return row?.shopId === audience.shopId;
  if (Array.isArray(audience.shopIds)) return audience.shopIds.includes(row?.shopId);
  if (audience.tests === true) return row?.testShop === true;
  // `sellsType` is put on the row by withTypes below.
  if (typeof audience.sells === "string") return row?.sellsType === audience.sells || row?.sellsType === "both";
  return false;
}

/** "showing" (between its dates), "upcoming" or "ended" (ended by hand, or past its end date). */
export function messageState(message, nowMs) {
  if (message.endedAt || nowMs >= ms(message.endsAt)) return "ended";
  return nowMs < ms(message.startsAt) ? "upcoming" : "showing";
}

/**
 * What a shop's `platform/messages` document holds: every message for it that hasn't ended, important first, then by
 * start. Only what the banner shows: no author, reason or audience.
 */
export function messagesForShop(row, messages, nowMs) {
  const mine = messages.filter((m) => messageReaches(m, row) && messageState(m, nowMs) !== "ended");
  // Pictures take room, so a shop holds the three newest cards; Home shows them one at a time anyway.
  // An older one that is also a bar across the top keeps its bar, without its card.
  const cards = mine.filter((m) => m.card && !m.notice).sort((a, b) => ms(b.startsAt) - ms(a.startsAt)).slice(MOST_CARDS);
  return mine.filter((m) => !cards.includes(m) || m.bar).map((m) => (cards.includes(m) ? { ...m, card: undefined } : m))
    .sort((a, b) => (a.level === b.level ? 0 : a.level === "important" ? -1 : 1) || ms(a.startsAt) - ms(b.startsAt) || a.id.localeCompare(b.id))
    .map(({ id, words, level, startsAt, endsAt, card, notice, bar }) => ({ id, words, level, startsAt, endsAt, ...(card ? { card: cardForShop(card) } : {}), ...(card && (notice || bar) ? { banner: true } : {}) }));
}

/** The part of a card the shop's Home draws. */
const cardForShop = ({ kind, title, story, line, picture, tint, button, name, photo }) => Object.fromEntries(Object.entries({ kind, title, story, line, picture, tint, button, name, photo }).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/** A headline, a picture and perhaps a button, checked. */
function cardOf(card) {
  if (card === undefined || card === null) return null;
  const title = typeof card.title === "string" ? card.title.replace(/\s+/g, " ").trim() : "";
  if (!title) throw new ControlError(400, "Write a headline.");
  if (title.length > MAX_TITLE) throw new ControlError(400, `Keep the headline to ${MAX_TITLE} letters.`);
  if (/<\/?[a-z!?][^>]*>/i.test(title)) throw new ControlError(400, "Write the headline as plain words.");
  const found = newsPicture(card.picture);
  if (!found) throw new ControlError(400, "Choose a picture. Your own can be a photo of up to 150 KB.");
  let button = null;
  if (card.button?.to) {
    const to = String(card.button.to);
    const words = String(card.button.words ?? "").replace(/\s+/g, " ").trim() || "Have a look";
    if (words.length > 24) throw new ControlError(400, "Keep the button to 24 letters.");
    let web = null;
    try { web = new URL(to); } catch { /* a place in the admin */ }
    if (SHOP_PLACES.some((p) => p.id === to)) button = { words, tab: to };
    else if (web?.protocol === "https:") button = { words, url: web.href };
    else throw new ControlError(400, "The button opens a page of their admin, or a web address that starts with https://.");
  }
  return { kind: "news", title, ...found, ...(button ? { button } : {}) };
}

/** The audience in one shape, or a refusal in plain words. */
function audienceOf(audience) {
  if (!audience || typeof audience !== "object" || Array.isArray(audience)) throw new ControlError(400, "Choose who sees it: every shop, the shops on one plan, or one shop.");
  const keys = Object.keys(audience).filter((k) => audience[k] !== undefined && audience[k] !== null && audience[k] !== false && audience[k] !== "");
  if (keys.length !== 1) throw new ControlError(400, "Choose one audience: every shop, the shops on one plan, or one shop.");
  if (keys[0] === "all" && audience.all === true) return { all: true };
  if (keys[0] === "plan" && AUDIENCE_PLANS.includes(audience.plan)) return { plan: audience.plan };
  if (keys[0] === "tests" && audience.tests === true) return { tests: true };
  if (keys[0] === "sells" && ["products", "services"].includes(audience.sells)) return { sells: audience.sells };
  if (keys[0] === "shopIds" && Array.isArray(audience.shopIds)) {
    const shopIds = [...new Set(audience.shopIds.filter((id) => typeof id === "string" && id))].slice(0, 500);
    if (!shopIds.length) throw new ControlError(400, "Tick the shops that see it.");
    return { shopIds };
  }
  if (keys[0] === "shopId" && typeof audience.shopId === "string") return { shopId: audience.shopId.trim() };
  throw new ControlError(400, "Choose who sees it: every shop, the shops on one plan (shop, stockroom or both), or one shop.");
}

/** One card for each moment: its id says which. */
export const cardId = (momentId) => `card-${hash(momentId).slice(0, 20)}`;

/** The words, plain text only: no tags, at most 400 characters. */
function wordsOf(words) {
  const text = typeof words === "string" ? words.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim() : "";
  if (!text) throw new ControlError(400, "Write the message.");
  if (text.length > MAX_WORDS) throw new ControlError(400, `Keep the message to ${MAX_WORDS} characters (it has ${text.length}).`);
  if (/<\/?[a-z!?][^>]*>/i.test(text) || /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(text)) throw new ControlError(400, "Write the message as plain words, without page markup.");
  return text;
}

/** Start and end, checked: the end is required, after the start and after now, and at most 60 days away. */
function datesOf({ startsAt, endsAt }, nowMs) {
  const start = startsAt === undefined || startsAt === null || startsAt === "" ? nowMs : ms(startsAt);
  const end = ms(endsAt);
  if (!Number.isFinite(start)) throw new ControlError(400, "The start date isn't a date.");
  if (!Number.isFinite(end)) throw new ControlError(400, "Choose when the message ends.");
  if (end <= start || end <= nowMs) throw new ControlError(400, "The message must end after it starts, and after now.");
  if (end > nowMs + MAX_DAYS * DAY) throw new ControlError(400, `A message can run at most ${MAX_DAYS} days from today.`);
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
}

/** How many shops each choice on the page reaches. */
const reachOf = (rows) => Object.fromEntries([["all", { all: true }], ["products", { sells: "products" }], ["services", { sells: "services" }], ["tests", { tests: true }]].map(([id, audience]) => [id, rows.filter((row) => messageReaches({ audience }, row)).length]));

const reasonOf = (reason) => noteOf(reason);

export function createPressMessages({ store, registry, auditLog, shopData, email, activity, admins, now = () => new Date() }) {
  const at = () => now().toISOString();
  const nowMs = () => now().getTime();

  /** Logged in the activity log, and for a one-shop message in that shop's history and audit log too. */
  async function log(what, message, detail) {
    const stamp = at();
    if (activity) await activity.record(activityEntry({ at: stamp, by: detail.by, what, shopId: message.audience.shopId ?? null, detail: { id: message.id, ...detail } }));
    const shopId = message.audience.shopId;
    if (!shopId) return;
    const entry = { id: `control-room-${stamp}-${what}-${hash({ id: message.id, ...detail }).slice(0, 8)}`, source: "control-room", at: stamp, what, message: message.id, ...detail };
    await registry.recordEvent(shopId, entry);
    if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
  }

  /** The rows with what each shop sells (products, services or both), read only when a message asks for it. */
  async function withTypes(rows, messages) {
    return messages.some((m) => m.audience?.sells && messageState(m, nowMs()) !== "ended") ? typesOf(rows) : rows;
  }
  async function typesOf(rows) {
    return Promise.all(rows.map(async (row) => ({ ...row, sellsType: shopTypeOf(await shopData.get(row.shopId, START_DOC).catch(() => null), row) })));
  }

  /** The shops a message reaches now: live, in its audience. */
  async function targets(message) {
    return (await withTypes((await registry.listShops()).filter(reachable), [message])).filter((row) => messageReaches(message, row));
  }

  /**
   * Writes one shop's messages into its database, when it has a shop admin and its database exists. Unchanged
   * messages are not written again. Returns whether the shop now has them.
   */
  async function publishShop(row, all) {
    if (!PLANS[row.plan]?.shop || !(await auditLog.ready(row.shopId))) return false;
    const typed = row.sellsType ? row : (await withTypes([row], all))[0];
    const messages = messagesForShop(typed, all, nowMs());
    const saved = await shopData.get(row.shopId, MESSAGES_DOC);
    if (saved && JSON.stringify(saved.messages ?? []) === JSON.stringify(messages)) return true;
    await shopData.set(row.shopId, MESSAGES_DOC, { messages, updatedAt: at() });
    return true;
  }

  /** Emails the owner once for an important message that is showing or about to (one key per message and shop). */
  async function emailOnce(message, row) {
    // A letter emails its own words (letters.js); this is only its tile on Home.
    if (message.letter || message.level !== "important" || messageState(message, nowMs()) === "ended" || message.emailed?.[row.shopId]) return false;
    if (!row.ownerEmail) return false;
    const profile = await registry.getProfile(row.shopId);
    const site = typeof profile?.siteUrl === "string" && /^https:\/\/[^\s<>"']+$/.test(profile.siteUrl) ? profile.siteUrl.replace(/\/+$/, "") : null;
    await email.sendPlatform({
      kind: "press-message", to: row.ownerEmail, shopId: row.shopId, idempotencyKey: `press-message/${message.id}/${row.shopId}`,
      data: { pressName: row.pressName ?? row.shopId, ...(message.card ? { title: message.card.title } : {}), words: message.words, endsOn: dateText(message.endsAt), link: site && PLANS[row.plan]?.shop ? `${site}/admin` : null },
    });
    return true;
  }

  /** Puts a message in front of every shop it reaches; important ones are emailed. Safe to repeat. */
  async function deliver(asked) {
    let message = asked;
    const all = await store.list();
    let shops = 0;
    let emailed = 0;
    const failed = [];
    for (const row of await targets(message)) {
      // One shop's failure never stops the rest; the hourly sweep tries the failed ones again.
      try {
        // Read again for each shop: a message ended meanwhile stops here, and stays ended.
        message = (await store.get(message.id)) ?? message;
        if (message.endedAt) break;
        if (await publishShop(row, all)) shops += 1;
        if (await emailOnce(message, row)) {
          emailed += 1;
          // Recorded after each email, so a run that stops half-way never emails a press twice.
          message = (await store.get(message.id)) ?? message;
          await store.set(message.id, { ...message, emailed: { ...message.emailed, [row.shopId]: at() } });
        }
      } catch (error) {
        failed.push(row.shopId);
        console.error(`press message ${message.id} to ${row.shopId} failed: ${error?.message ?? error}`);
      }
    }
    return { shops, emailed, failed };
  }

  const shown = (message) => ({ ...message, state: messageState(message, nowMs()) });

  return {
    /** Every message, newest first, with its state and how many shops it reaches now. */
    async list(claims) {
      adminOf(claims, admins, nowMs());
      const messages = (await store.list()).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const live = (await registry.listShops()).filter(reachable);
      // What each sells is read for everyone, so the page can say how many shops a choice reaches before it is sent.
      const rows = await typesOf(live);
      const typed = rows.filter((row) => PLANS[row.plan]?.shop);
      // What each owner did with the news on their Home: one read a shop, and only when there is news.
      const did = new Map(await Promise.all((messages.some((m) => m.card) ? rows.filter((row) => PLANS[row.plan]?.shop) : []).map(async (row) => [row.shopId, await shopData.get(row.shopId, NEWS_DOC).catch(() => null)])));
      const count = (m, what) => [...did.values()].filter((doc) => doc?.[what]?.[m.id]).length;
      return { reach: reachOf(typed), messages: messages.map((m) => ({ ...shown(m.card?.kind === "congrats" ? { ...m, card: { ...m.card, picture: null } } : m), reaches: rows.filter((row) => messageReaches(m, row)).length, ...(m.card ? { seen: count(m, "seen"), pressed: count(m, "pressed"), closed: count(m, "closed") } : {}) })), places: SHOP_PLACES, notices: noticesSent(messages), maxWords: MAX_WORDS, maxDays: MAX_DAYS };
    },

    /**
     * Adds a message: { words, level, audience, startsAt?, endsAt, reason }. Logged, written to every shop it reaches,
     * and emailed once to each owner when important. Adding the same message again changes nothing and finishes any
     * delivery a first run didn't.
     */
    async add(claims, { words, level = "info", audience, startsAt, endsAt, reason, notice, takesEffect, card: asked } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const who = audienceOf(audience);
      const dates = datesOf({ startsAt, endsAt }, nowMs());
      // A promised notice is always emailed, and says the day the change takes effect.
      const promised = noticeOf(notice, takesEffect, ms(dates.startsAt));
      if (promised) level = "important";
      const plain = String(words ?? "").trim();
      const text = wordsOf(promised && plain && !plain.includes(dateText(promised.takesEffect)) ? `${plain} This takes effect on ${dateText(promised.takesEffect)}.` : words);
      if (!LEVELS.includes(level)) throw new ControlError(400, "Choose info or important.");
      const why = reasonOf(reason);
      const card = cardOf(asked);
      if (who.shopId && !(await registry.getShop(who.shopId))) throw new ControlError(404, "There's no shop with that id.");
      if (level === "important" && !email) throw new ControlError(503, "The control room can't email presses here, so the important message wasn't added.");
      // With no start date given, "now" is left out of the id, so sending the same message again after a failure
      // finishes the first one instead of making a second message (and emailing presses twice).
      const startGiven = !(startsAt === undefined || startsAt === null || startsAt === "");
      const id = `msg-${hash({ words: text, level, audience: who, startsAt: startGiven ? dates.startsAt : null, endsAt: dates.endsAt, by, ...(promised ? { notice: promised } : {}), ...(card ? { card } : {}) }).slice(0, 20)}`;
      let message = await store.get(id);
      const added = !message;
      if (!message) {
        message = { id, words: text, level, audience: who, ...dates, by, reason: why, createdAt: at(), endedAt: null, emailed: {}, ...(promised ? { notice: promised } : {}), ...(card ? { card } : {}) };
        // Logged before any shop sees it.
        await log("press-message-added", message, { by, reason: why, level, audience: who, endsAt: dates.endsAt });
        await store.set(id, message);
      }
      if (message.endedAt) return { message: shown(message), added: false, shops: 0, emailed: 0, failed: [] };
      const { shops, emailed, failed } = await deliver(message);
      return { message: shown((await store.get(id)) ?? message), added, shops, emailed, failed };
    },

    /**
     * A congratulations card for one shop, for a moment week.js found: emailed to the owner and on the shop's Home for
     * CARD_DAYS. One card a moment: sending it again only finishes what a first try didn't.
     */
    async congratulate(claims, { moment, line, picture = null, pictureUrl = () => null }) {
      const by = adminOf(claims, admins, nowMs());
      const own = String(line ?? "").trim() ? wordsOf(line) : "";
      if (!email) throw new ControlError(503, "The control room can't email shops here, so the card wasn't sent.");
      const row = await registry.getShop(moment.shopId);
      if (!reachable(row)) throw new ControlError(400, "That shop isn't open, so the card has nowhere to go.");
      const id = cardId(moment.id);
      let message = await store.get(id);
      if (!message) {
        message = {
          id, words: [`${moment.title}. ${moment.story}`, own].filter(Boolean).join("\n\n").slice(0, MAX_WORDS * 2), level: "info", audience: { shopId: row.shopId }, startsAt: at(),
          endsAt: new Date(nowMs() + CARD_DAYS * DAY).toISOString(), by, reason: "", createdAt: at(), endedAt: null, emailed: {},
          card: { kind: "congrats", moment: moment.id, title: moment.title, story: moment.story, line: own, tint: moment.tint, picture, name: row.pressName ?? row.shopId },
        };
        await log("shop-card-sent", message, { by, reason: "", moment: moment.id });
        await store.set(id, message);
      }
      const onHome = await publishShop(row, await store.list());
      if (!message.emailed?.[row.shopId] && row.ownerEmail) {
        const profile = await registry.getProfile(row.shopId);
        const site = typeof profile?.siteUrl === "string" && /^https:\/\/[^\s<>"']+$/.test(profile.siteUrl) ? profile.siteUrl.replace(/\/+$/, "") : null;
        await email.sendPlatform({
          kind: "shop-card", to: row.ownerEmail, shopId: row.shopId, idempotencyKey: `shop-card/${id}`,
          data: { pressName: row.pressName ?? row.shopId, moment: moment.kind, n: moment.n ?? null, domain: moment.domain ?? null, line: message.card.line, picture: message.card.picture ? pictureUrl(id) : null, link: onHome && site ? `${site}/admin` : null },
        });
        message = { ...message, emailed: { [row.shopId]: at() } };
        await store.set(id, message);
      }
      return { sentAt: message.createdAt, emailed: Boolean(message.emailed?.[row.shopId]), onHome };
    },

    /**
     * The tile on Home for an email to shops (letters.js), or the banner and the record of a promised notice. Called as
     * each shop's turn comes: `shopIds` only grows, and a shop that has it already isn't written again.
     */
    async fromLetter({ id, by, shopIds, days, title, words, picture, button, notice, onHome, onBar = false, emailed }) {
      const before = await store.get(id);
      if (before?.endedAt) return;
      const startsAt = before?.startsAt ?? at();
      const card = onHome ? cardOf({ title: String(title).slice(0, MAX_TITLE), picture, button: button ? { ...button, words: String(button.words).slice(0, 24) } : null }) : null;
      const text = String(words || title).slice(0, MAX_WORDS);
      const message = {
        id, letter: true, words: notice && !text.includes(dateText(notice.takesEffect)) ? `${text.slice(0, MAX_WORDS - 60)} This takes effect on ${dateText(notice.takesEffect)}.` : text, level: notice ? "important" : "info", audience: { shopIds: [...new Set([...(before?.audience?.shopIds ?? []), ...shopIds])] },
        startsAt, endsAt: notice && before?.endsAt ? before.endsAt : [before?.endsAt, shopIds.some((one) => !before?.audience?.shopIds?.includes(one)) ? new Date(nowMs() + days * DAY).toISOString() : null].filter(Boolean).sort().at(-1), by, reason: "", createdAt: before?.createdAt ?? at(), endedAt: null, emailed, ...(notice ? { notice } : {}), ...(card ? { card } : {}), ...(onBar ? { bar: true } : {}),
      };
      await store.set(id, message);
      const all = await store.list();
      const added = new Set(shopIds.filter((shopId) => !before?.audience?.shopIds?.includes(shopId)));
      for (const row of (await registry.listShops()).filter((r) => added.has(r.shopId) && reachable(r))) {
        await publishShop(row, all).catch((error) => console.error(`press message ${id} to ${row.shopId} failed: ${error?.message ?? error}`));
      }
    },

    /** The website's picture on a card, for the email (public: a shop's home page is). Null when there is none. */
    async cardPicture(id) {
      const message = /^card-[0-9a-f]{20}$/.test(String(id ?? "")) ? await store.get(id) : null;
      const found = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(message?.card?.kind === "congrats" ? message.card.picture ?? "" : "");
      return found ? { type: found[1], base64: found[2] } : null;
    },

    /** Ends a message now, with a reason: it leaves every shop's admin. Ending it twice changes nothing. */
    async end(claims, { id, reason } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const why = reasonOf(reason);
      const message = typeof id === "string" ? await store.get(id) : null;
      if (!message) throw new ControlError(404, "There's no message with that id.");
      if (message.endedAt) return { message: shown(message), ended: false };
      const ended = { ...message, endedAt: at(), endedBy: by, endReason: why };
      await log("press-message-ended", message, { by, reason: why });
      await store.set(id, ended);
      const all = await store.list();
      // One shop that can't be written keeps nobody else's up: the hourly sweep takes it off there.
      for (const row of await targets(message)) await publishShop(row, all).catch((error) => console.error(`press message ${id} couldn't leave ${row.shopId}: ${error?.message ?? error}`));
      return { message: shown(ended), ended: true };
    },

    /** One shop's messages written again (a new shop, or a check). */
    async publish(shopId) {
      const row = await registry.getShop(shopId);
      if (!reachable(row)) return { shopId, written: false };
      return { shopId, written: await publishShop(row, await store.list()) };
    },

    /**
     * The nightly sweep: every live shop's messages written again (ended ones drop off, new shops get theirs), and an
     * important message still showing is emailed to an owner who hasn't had it. One shop's trouble doesn't stop the rest.
     */
    async sweep() {
      const every = await registry.listShops();
      // A shop deleted for good takes its picture with it.
      const here = new Set(every.filter((row) => row.closing?.stage !== "deleted").map((row) => row.shopId));
      for (const m of await store.list()) if (m.card?.kind === "congrats" && m.card.picture && !here.has(m.audience?.shopId)) await store.set(m.id, { ...m, card: { ...m.card, picture: null } });
      const all = await store.list();
      const results = [];
      for (const row of every.filter(reachable)) {
        try {
          results.push({ shopId: row.shopId, written: await publishShop(row, all) });
        } catch (error) {
          results.push({ shopId: row.shopId, error: error.message });
        }
      }
      if (email) {
        for (const message of all.filter((m) => m.level === "important" && messageState(m, nowMs()) !== "ended")) {
          try {
            await deliver(message);
          } catch (error) {
            results.push({ message: message.id, error: error.message });
          }
        }
      }
      return results;
    },
  };
}

/** The control room's calls for messages (added to the web door beside controlRoutes). Platform admins only. */
export function messageRoutes(messages) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/messages": (claims) => messages.list(claims),
    "POST /api/control/messages/add": (claims, request) => messages.add(claims, body(request)),
    "POST /api/control/messages/end": (claims, request) => messages.end(claims, body(request)),
  };
}

/** The public address a card's email takes its picture from. */
export const cardPictureRoutes = (messages) => ({
  "GET /api/card-picture": async (request) => {
    const image = await messages.cardPicture(request.query?.id);
    if (!image) throw new ControlError(404, "There's no picture here.");
    return { image };
  },
});
