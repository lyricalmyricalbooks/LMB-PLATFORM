// Emails to shops from the control room (24 December 2026): written on the email itself, sent to exactly the shops
// chosen, each in its own time zone, with the owner's name, website and numbers in it. Rules and the words are in
// letterWords.js, the drawing in services/email/letterParts.js, the page in ui/lettersUi.js and ui/letterWriter.js.
//
// Two kinds of email: "shop-news", which an owner can stop (the link at its foot, or the mail app's own Unsubscribe),
// and "shop-notice", a change they must know, which goes to every shop. News is paced: at most DAY_MOST a day, so the
// sign-in codes and order emails that share the mailbox always go first. Results count presses, never opens.
//
// Stored as shopLetters/<id> in the platform project (lettersFakes.js has the in-memory one):
//   { id, start, subject, line, blocks, fr, who: { groups, shopIds }, when: { now } | { day, time }, byEmail, onHome,
//     notice?, takesEffect?, month?, again?, state: draft | waiting | sent | held | gone, list: [shopId],
//     usedBefore: [shopId], to: { [shopId]: { key, at?, tries, skipped? } }, pressed: { [shopId]: at },
//     createdAt, savedAt, by, approvedAt?, finishedAt? }
// Photos are shopLetterPhotos/<hash of the photo> { type, base64, at }. The mailing address the law asks for under news
// is the platform's setting, or the one typed in the writer (platform state "mailingAddress").
//
// Addresses anybody can open (the links in the emails): /n/go, /n/stop, /n/photo, /n/site. A link only ever goes where
// the letter says; nothing in the address decides it. A test counts nothing.
import { createHash, randomBytes } from "node:crypto";
import { ControlError, EASTERN_TIME, adminOf, realTimeZone } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { artFile } from "./artwork.js";
import { SHOP_PLACES } from "./newsArt.js";
import { NOTICE_DAYS, NOTICE_KINDS, reachable } from "./messages.js";
import { START_DOC, shopTypeOf } from "./shopTypes.js";
import { funnelStage } from "./signupFunnel.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";
import { PLANS } from "../setup/steps.js";
import { GROUPS, blocksFor, goesTo, isDue, keepBlocks, keepFrench, keepLine, keepSubject, missing, monthBefore, monthName, monthOrders, personal, reaches, shopClock, startingPoint } from "./letterWords.js";

const DAY = 86_400_000;
/** News emails a day and a run. The mailbox sends about 2,000 a day in all. */
export const DAY_MOST = 800;
export const RUN_MOST = 200;
export const MOST_TRIES = 5;
/** Mail filters open every link the moment an email lands; a press this soon after isn't a person. */
const TOO_SOON = 20_000;
const HOME_DAYS = 30;
const BOTS = /bot|crawl|spider|preview|scan|proofpoint|mimecast|barracuda|curl|wget|python|headless|safelinks/i;
export const ADDRESS_RECORD = "mailingAddress";
const LETTER_ID = /^(?:[a-z0-9]{12}|month-\d{4}-\d{2})$/;
const PHOTO = /^data:(image\/jpeg);base64,([A-Za-z0-9+/]+=*)$/;
const MAX_PHOTO_TEXT = 820_000;
const HTTPS = /^https:\/\/[^\s<>"']+$/;

/** What says a shop uses a page of its admin: one record in this collection. Pages without one can't be told. */
const USES = Object.freeze({ catalog: "books", orders: "orders", customers: "customers", bookings: "bookings", giftCards: "giftCards", discounts: "discounts", newsletter: "newsletterIssues", reviews: "reviews" });
export const canTell = (place) => Object.hasOwn(USES, place ?? "");
const tabHash = (id) => (id === "giftCards" ? "gift-cards" : id);

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const page = (title, inner) => ({ status: 200, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, html: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title><body style="margin:0;background:#f5f2ec;color:#111"><main style="font:17px/1.55 Archivo,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:72px 20px"><p style="margin:0 0 14px"><span style="display:inline-block;padding:7px 14px;border-radius:999px;background:#111;color:#f5f2ec;font-size:14px;font-weight:700">Colophon</span></p><div style="background:#fff;border-radius:28px;padding:32px 30px"><h1 style="margin:0 0 10px;font-size:32px;line-height:1.1;letter-spacing:-0.03em;font-weight:600">${escape(title)}</h1>${inner}</div></main></body></html>` });
const press = (href, words) => `<form method="post" action="${escape(href)}" style="margin:22px 0 0"><button style="font:inherit;font-weight:600;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#111;color:#fff;cursor:pointer">${escape(words)}</button></form>`;

/** The page of the admin a letter is about: where its first button goes, when that can be told. */
export const aboutOf = (letter) => letter.blocks?.find((b) => b.kind === "button" && canTell(b.to))?.to ?? null;

export function createLetters({ store, photos, state, registry, shopData, auditLog, email = null, messages = null, signups = null, activity = null, admins, settings, now = () => new Date(), random = randomBytes, log = console.error }) {
  const nowMs = () => now().getTime();
  const at = () => now().toISOString();
  const site = String(settings.platformUrl ?? "").replace(/\/+$/, "");
  const record = (by, what, detail) => (activity ? activity.record(activityEntry({ at: at(), by, what, detail })) : null);
  const quietly = (read, otherwise = null) => Promise.resolve().then(read).catch(() => otherwise);
  const needsAddress = async () => !settings.mailingAddress && !(await quietly(() => state.get(ADDRESS_RECORD)))?.text;

  /** Every shop a letter can reach, with what the groups and the words need. */
  async function shopsNow() {
    const rows = (await registry.listShops()).filter((row) => reachable(row) && (row.ownerEmail || PLANS[row.plan]?.shop));
    const asked = signups?.list ? await quietly(() => signups.list(), []) : [];
    const owners = new Map(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim().split(/\s+/)[0]]));
    const thisMonth = at().slice(0, 7);
    return Promise.all(rows.map(async (row) => {
      const [start, website, profile] = await Promise.all([quietly(() => shopData.get(row.shopId, START_DOC)), quietly(() => shopData.get(row.shopId, "settings/website")), quietly(() => registry.getProfile(row.shopId))]);
      const sells = shopTypeOf(start, row);
      const open = website?.design?.showUnderConstruction === false || funnelStage(start, website) === "open";
      const sold = Boolean(row.sales?.firstOrderOn || start?.done?.firstSale);
      const language = shopMailLanguage(row);
      const test = row.testShop === true;
      const groups = test ? ["tests"] : ["every", sells !== "services" && "products", sells !== "products" && "bookings", row.billing?.status === "trialing" && "trial", row.billing?.status === "active" && "paying",
        open && !sold && "nosale", !open && !sold && "closed", (row.country ?? "CA") === "CA" && "canada", row.country === "US" && "us", language !== "en" && "french"].filter(Boolean);
      const url = String(profile?.siteUrl ?? "").replace(/\/+$/, "");
      return {
        shopId: row.shopId, name: row.pressName ?? row.shopId, email: row.ownerEmail ?? null, owner: owners.get(row.shopId) ?? null, test, groups, language, home: PLANS[row.plan]?.shop === true,
        zone: realTimeZone(row.timeZone) ?? EASTERN_TIME, stopped: row.newsStoppedAt ?? null, picture: row.sitePictures?.id ?? null, site: HTTPS.test(url) ? url : null, website: row.website ?? null,
        months: Object.fromEntries([thisMonth, monthBefore(thisMonth), monthBefore(thisMonth, 2)].map((key) => [key, monthOrders(row.sales, key)])),
      };
    }));
  }

  /** The shops that use a page of their admin, by the first record they have there. */
  async function usersOf(place, shops) {
    if (!canTell(place)) return [];
    const found = await Promise.all(shops.map((shop) => quietly(async () => (await shopData.find(shop.shopId, USES[place], { limit: 1 })).length > 0, false)));
    return shops.filter((_, i) => found[i]).map((shop) => shop.shopId);
  }

  const isMust = (letter) => letter.start === "must";
  const getsEmail = (letter, shop) => letter.byEmail !== false && Boolean(shop.email) && (isMust(letter) || !shop.stopped);
  const find = async (id) => {
    const letter = LETTER_ID.test(String(id ?? "")) ? await store.get(id) : null;
    if (!letter || letter.state === "gone") throw new ControlError(404, "That email isn’t here any more.");
    return letter;
  };

  /** What a letter is, kept: everything the writer can change, checked. */
  function kept(letter, asked) {
    const blocks = asked.blocks === undefined ? letter.blocks : keepBlocks(asked.blocks);
    const groups = GROUPS.map((g) => g.id).filter((id) => asked.who?.groups?.includes?.(id));
    const day = /^\d{4}-\d{2}-\d{2}$/.test(asked.when?.day ?? "") ? asked.when.day : null;
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(asked.when?.time ?? "") ? asked.when.time : "09:00";
    const must = isMust(letter);
    return {
      ...letter, blocks,
      subject: asked.subject === undefined ? letter.subject : keepSubject(asked.subject), line: asked.line === undefined ? letter.line : keepLine(asked.line),
      fr: asked.fr === undefined ? letter.fr : keepFrench(asked.fr, blocks),
      who: must ? { groups: ["every"], shopIds: [] } : asked.who === undefined ? letter.who : { groups, shopIds: [...new Set((asked.who?.shopIds ?? []).filter((id) => /^[a-z0-9-]{1,64}$/.test(id)))].slice(0, 500) },
      when: asked.when === undefined ? letter.when : day ? { day, time } : { now: true },
      byEmail: must ? true : asked.byEmail === undefined ? letter.byEmail : asked.byEmail === true, onHome: asked.onHome === undefined ? letter.onHome : asked.onHome === true,
      ...(must ? { notice: asked.notice === undefined ? letter.notice ?? null : Object.hasOwn(NOTICE_KINDS, asked.notice ?? "") ? asked.notice : null, takesEffect: asked.takesEffect === undefined ? letter.takesEffect ?? null : /^\d{4}-\d{2}-\d{2}$/.test(asked.takesEffect ?? "") ? asked.takesEffect : null } : {}),
    };
  }

  const picture = (item) => (item.art ? { picture: `${site}/mail/${artFile(item.art, item.tint)}` } : {});
  const target = (to, shop) => (goesTo(to)?.startsWith("https://") ? to : shop?.site ? `${shop.site}/admin#${tabHash(to)}` : `${site}/accounts/`);

  /** The email one shop gets. `key` null is a test: its links go straight there and count nothing. */
  function mail(letter, shop, key) {
    const link = (b, to) => (key ? `${site}/n/go?l=${letter.id}&k=${key}&b=${b.id}` : target(to, shop));
    const draw = (french) => blocksFor(letter, shop, { french, now: now() }).map((b) => {
      if (b.kind === "tile") return { kind: "tile", title: b.title, tint: b.tint, ...picture(b) };
      if (b.kind === "photo") return { kind: "photo", src: `${site}/n/photo?id=${b.photo}`, alt: b.alt };
      if (b.kind === "button") return { kind: "button", words: b.words, link: link(b, b.to) };
      if (b.kind === "two") return { kind: "two", items: b.items.map((item) => ({ title: item.title, text: item.text, tint: item.tint, ...picture(item) })) };
      const web = shop.picture ? `${site}/n/site?s=${shop.shopId}&p=${shop.picture}` : null;
      if (b.kind === "website") return { kind: "website", src: web, text: b.text, ...(shop.site ? { link: key ? link(b) : shop.site } : {}) };
      if (b.kind === "numbers") return { kind: "numbers", figure: b.figure, text: b.text, ...(web ? { src: web } : {}) };
      return { kind: "words", text: b.text };
    });
    const say = (text) => personal(text, { name: shop.owner, shop: shop.name });
    return {
      kind: isMust(letter) ? "shop-notice" : "shop-news", language: letter.fr?.subject ? shop.language : "en",
      data: {
        pressName: shop.name, subject: say(letter.subject), line: say(letter.line), blocks: draw(false), ...(isMust(letter) ? {} : { stop: `${site}/n/stop?l=${letter.id}&k=${key ?? "test"}` }),
        ...(letter.fr?.subject ? { fr: { subject: say(letter.fr.subject), line: say(letter.fr.line), blocks: draw(true) } } : {}),
      },
    };
  }

  /** The same news as a tile on the shops' Home, growing as each shop's turn comes (messages.js). */
  async function toHome(letter, shopIds) {
    if (!messages?.fromLetter || !(letter.onHome || (isMust(letter) && letter.notice))) return;
    const top = letter.blocks.find((b) => b.kind === "tile");
    const two = letter.blocks.find((b) => b.kind === "two")?.items[0];
    const button = letter.blocks.find((b) => b.kind === "button");
    // Home has no name to fill in: the hello goes, and the shop's name reads "your shop".
    const words = personal(letter.blocks.filter((b) => b.kind === "words").map((b) => b.text).join("\n\n"), { name: null, shop: null }).split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^(hello|hi|bonjour),?$/i.test(p));
    await messages.fromLetter({
      id: `letter-${letter.id}`, by: letter.by, shopIds, days: HOME_DAYS, title: top?.title || personal(letter.subject, { name: null, shop: null }), words: words[0] ?? "", picture: top?.art ?? two?.art ?? "letter",
      button: button ? { words: button.words, to: button.to } : null, notice: isMust(letter) && letter.notice ? { kind: letter.notice, takesEffect: `${letter.takesEffect}T12:00:00.000Z` } : null, onHome: letter.onHome,
      emailed: Object.fromEntries(Object.entries(letter.to).filter(([id, to]) => shopIds.includes(id) && to.at && !to.skipped).map(([id, to]) => [id, to.at])),
    });
  }

  let running = null;
  /** Sends what is due, must-know first, inside the day's allowance. Safe to run twice; two runs never overlap here. */
  const run = () => (running ??= sendDue().finally(() => { running = null; }));
  async function sendDue() {
    const all = await store.list();
    const waiting = all.filter((l) => l.state === "waiting").sort((a, b) => Number(isMust(b)) - Number(isMust(a)) || String(a.approvedAt).localeCompare(String(b.approvedAt)));
    if (!waiting.length) return { sent: 0, failed: 0 };
    const since = new Date(nowMs() - DAY).toISOString();
    let room = Math.min(RUN_MOST, DAY_MOST - all.reduce((n, l) => n + Object.values(l.to ?? {}).filter((to) => to.at > since && !to.skipped).length, 0));
    const shops = new Map((await shopsNow()).map((shop) => [shop.shopId, shop]));
    const totals = { sent: 0, failed: 0 };
    for (const letter of waiting) {
      let live = letter;
      let changed = false;
      for (const shopId of letter.list) {
        const was = live.to[shopId];
        if (was?.at || (was?.tries ?? 0) >= MOST_TRIES) continue;
        const shop = shops.get(shopId);
        if (shop && !isDue(letter.when, nowMs(), shop.zone)) continue;
        const skipped = !shop || !getsEmail(letter, shop);
        if (!skipped && room <= 0) continue;
        const key = was?.key ?? random(8).toString("hex");
        // The key is kept before the email goes, so a link in it always works. A letter held meanwhile stops here.
        const mine = await store.update(letter.id, (row) => (row?.state === "waiting" && !row.to[shopId]?.at ? { ...row, to: { ...row.to, [shopId]: { key, tries: (row.to[shopId]?.tries ?? 0) + 1, ...(skipped ? { at: at(), skipped: true } : {}) } } } : null));
        if (!mine) { live = (await store.get(letter.id)) ?? live; if (live.state !== "waiting") break; continue; }
        live = mine;
        changed = true;
        if (skipped) continue;
        room -= 1;
        try {
          await email.sendPlatform({ ...mail(letter, shop, key), to: shop.email, shopId, idempotencyKey: `shop-news/${letter.id}/${shopId}` });
          live = await store.update(letter.id, (row) => ({ ...row, to: { ...row.to, [shopId]: { ...row.to[shopId], at: at() } } }));
          totals.sent += 1;
        } catch (error) {
          totals.failed += 1;
          log(`letter ${letter.id} to ${shopId} failed: ${error?.message ?? error}`);
        }
      }
      if (changed) await quietly(() => toHome(live, Object.keys(live.to).filter((id) => live.to[id].at)));
      const done = (row) => row?.state === "waiting" && row.list.every((id) => row.to[id]?.at || (row.to[id]?.tries ?? 0) >= MOST_TRIES);
      if (done(live)) await store.update(letter.id, (row) => (done(row) ? { ...row, state: "sent", finishedAt: at() } : null));
    }
    return totals;
  }

  /** What's new that reached the shops in a month, newest first, from the updates sent (sendUpdate.js). */
  async function newsIn(month) {
    const runs = registry.listReleases ? await quietly(() => registry.listReleases(), []) : [];
    const seen = new Map();
    for (const one of runs) if (one.kind === "shared-release" && one.ok === true) for (const note of one.notes ?? []) if (note.title && String(note.date ?? "").startsWith(month)) seen.set(note.id, note);
    return [...seen.values()].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((note) => ({ title: String(note.title).slice(0, 48) }));
  }

  const blank = (id, by, start) => ({ id, ...start, state: "draft", list: [], usedBefore: [], to: {}, pressed: {}, createdAt: at(), savedAt: at(), by });
  const newId = () => random(8).toString("hex").slice(0, 12);

  /** The month's email, ready to look over on the 1st to the 3rd. It never goes out by itself. */
  async function monthDraft() {
    const { day } = shopClock(nowMs(), EASTERN_TIME);
    if (Number(day.slice(8)) > 3) return null;
    const month = monthBefore(day.slice(0, 7));
    const id = `month-${month}`;
    if (await store.get(id)) return null;
    if (!(await registry.listShops()).some((row) => reachable(row) && !row.testShop)) return null;
    await store.create(id, blank(id, "colophon", startingPoint("month", { month, news: await newsIn(month) })));
    return id;
  }

  const shown = ({ to = {}, ...letter }) => {
    const got = Object.entries(to).filter(([, t]) => t.at && !t.skipped);
    return { ...letter, got: got.length, failed: letter.list.filter((id) => !to[id]?.at && (to[id]?.tries ?? 0) >= MOST_TRIES).length, left: letter.list.filter((id) => !to[id]?.at).length, firstAt: got.map(([, t]) => t.at).sort()[0] ?? null, pressedCount: Object.keys(letter.pressed ?? {}).length };
  };
  const forPage = ({ email: _email, ...shop }) => ({ ...shop, canEmail: Boolean(_email) });
  const keyOf = async (query) => {
    const letter = LETTER_ID.test(String(query?.l ?? "")) ? await store.get(query.l) : null;
    const shopId = letter && /^[0-9a-f]{16}$/.test(String(query.k ?? "")) ? Object.keys(letter.to).find((id) => letter.to[id].key === query.k) ?? null : null;
    return { letter, shopId };
  };

  return {
    run, monthDraft, shopsNow,
    mailingAddress: async () => (await state.get(ADDRESS_RECORD))?.text ?? "",

    async list(claims) {
      adminOf(claims, admins, nowMs());
      const [all, shops, askAddress] = await Promise.all([store.list(), shopsNow(), needsAddress()]);
      const letters = all.filter((l) => l.state !== "gone").sort((a, b) => String(b.approvedAt ?? b.savedAt).localeCompare(String(a.approvedAt ?? a.savedAt))).map(shown);
      // How many use what each was about now, and didn't before.
      const about = [...new Set(letters.filter((l) => l.approvedAt).map(aboutOf).filter(Boolean))];
      const users = Object.fromEntries(await Promise.all(about.map(async (place) => [place, await usersOf(place, shops)])));
      return {
        letters: letters.map((l) => ({ ...l, ...(l.approvedAt && aboutOf(l) ? { startedCount: users[aboutOf(l)].filter((id) => l.list.includes(id) && !l.usedBefore.includes(id)).length } : {}) })),
        shops: shops.map(forPage), groups: GROUPS, places: SHOP_PLACES, canTell: Object.keys(USES), noticeDays: NOTICE_DAYS, noticeKinds: NOTICE_KINDS, askAddress, canSend: Boolean(email), dayMost: DAY_MOST,
      };
    },

    /** A new letter from one of the four starting points; nothing is kept until something is written. */
    async start(claims, { kind } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const month = monthBefore(shopClock(nowMs(), EASTERN_TIME).day.slice(0, 7));
      return { letter: shown(blank(newId(), by, startingPoint(["new", "month", "tip", "must"].includes(kind) ? kind : "new", { month, news: kind === "month" ? await newsIn(month) : [] }))) };
    },

    async open(claims, { id } = {}) {
      adminOf(claims, admins, nowMs());
      return { letter: shown(await find(id)) };
    },

    async save(claims, asked = {}) {
      const by = adminOf(claims, admins, nowMs());
      const id = String(asked.id ?? "");
      if (!LETTER_ID.test(id)) throw new ControlError(400, "Start a new email first.");
      const begin = blank(id, by, startingPoint(["new", "month", "tip", "must"].includes(asked.start) ? asked.start : "new", { month: /^\d{4}-\d{2}$/.test(asked.month ?? "") ? asked.month : null }));
      const next = await store.update(id, (row) => {
        if (row && row.state !== "draft") throw new ControlError(409, "This one is already on its way, so it can’t be changed.");
        return { ...kept(row ?? begin, asked), ...(row || !LETTER_ID.test(asked.again ?? "") ? {} : { again: asked.again }), savedAt: at() };
      });
      return { letter: shown(next) };
    },

    async photo(claims, { src } = {}) {
      adminOf(claims, admins, nowMs());
      const found = PHOTO.exec(String(src ?? ""));
      if (!found || src.length > MAX_PHOTO_TEXT) throw new ControlError(400, "That photo is too large. Try a smaller one.");
      const id = createHash("sha256").update(found[2]).digest("hex").slice(0, 24);
      if (!(await photos.get(id))) await photos.set(id, { type: found[1], base64: found[2], at: at() });
      return { photo: id };
    },

    async address(claims, { text } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const words = String(text ?? "").replace(/\s*[\r\n]+\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, 200);
      if (words.length < 10) throw new ControlError(400, "Write the whole mailing address. A PO box is fine.");
      await state.set(ADDRESS_RECORD, { text: words, at: at(), by });
      await record(by, "mailing-address-saved", {});
      return { address: words };
    },

    async uses(claims, { place } = {}) {
      adminOf(claims, admins, nowMs());
      return { place, shopIds: await usersOf(place, await shopsNow()) };
    },

    /** The real email to the person writing it, as one shop would get it. */
    async test(claims, { id, shopId } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const problem = missing(letter);
      if (problem) throw new ControlError(400, problem);
      if (!email) throw new ControlError(503, "Emails can’t be sent from here.");
      if (!isMust(letter) && (await needsAddress())) throw new ControlError(400, "Add your mailing address first. It goes at the foot of every news email.");
      const shops = await shopsNow();
      const shop = shops.find((s) => s.shopId === shopId) ?? reaches(letter.who, shops)[0] ?? shops[0] ?? { shopId: "sample", name: "Your shop", owner: null, language: "en", site: null, picture: null, months: {} };
      await email.sendPlatform({ ...mail(letter, shop, null), to: by, idempotencyKey: `shop-news-test/${id}/${nowMs()}`, test: true });
      return { to: by, as: shop.name };
    },

    /** The yes: the shops are fixed now, and it goes at once or on its day. `count` is what the page showed. */
    async send(claims, { id, count } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (letter.state === "waiting" || letter.state === "sent") return { letter: shown(letter), already: true };
      const problem = missing(letter);
      if (problem) throw new ControlError(400, problem);
      if (!letter.byEmail && !letter.onHome) throw new ControlError(400, "Choose at least one way for it to reach them: by email, or on their Home.");
      if (letter.byEmail && !email) throw new ControlError(503, "Emails can’t be sent from here.");
      if (letter.byEmail && !isMust(letter) && (await needsAddress())) throw new ControlError(400, "Add your mailing address first. It goes at the foot of every news email.");
      const today = at().slice(0, 10);
      if (letter.when.day && (letter.when.day < shopClock(nowMs(), EASTERN_TIME).day || letter.when.day > new Date(nowMs() + 90 * DAY).toISOString().slice(0, 10))) throw new ControlError(400, "Choose a day from today to three months away.");
      if (isMust(letter) && letter.notice) {
        if (!letter.takesEffect) throw new ControlError(400, "Give the day the change takes effect.");
        if (Date.parse(letter.takesEffect) < Date.parse(letter.when.day ?? today) + (NOTICE_DAYS + 1) * DAY) throw new ControlError(400, `The terms promise shops ${NOTICE_DAYS} days’ notice. Choose a later day, or send it sooner.`);
      }
      const shops = await shopsNow();
      const about = aboutOf(letter);
      const users = about ? await usersOf(about, shops) : [];
      const list = letter.state === "held" ? letter.list : reaches(letter.who, shops, letter.who.groups?.includes("fresh") ? users : []).map((shop) => shop.shopId);
      if (!list.length) throw new ControlError(400, "No shop fits that choice right now. Change who gets it.");
      if (Number.isInteger(count) && letter.state !== "held" && count !== list.length) throw new ControlError(409, `It’s ${list.length} ${list.length === 1 ? "shop" : "shops"} now, not ${count}. Look again, then send.`);
      const next = await store.update(id, (row) => (["draft", "held"].includes(row?.state) ? { ...row, state: "waiting", list, usedBefore: row.state === "held" ? row.usedBefore : users, approvedAt: row.approvedAt ?? at(), by } : null));
      await record(by, "letter-approved", { id, subject: letter.subject, shops: list.length, when: letter.when.day ?? "now" });
      if (!letter.when.day) await run();
      return { letter: shown((await store.get(id)) ?? next) };
    },

    /** Stops one that hasn't gone, or the rest of one that has begun. */
    async hold(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      await find(id);
      const next = await store.update(id, (row) => {
        if (row?.state !== "waiting") return null;
        const begun = Object.values(row.to).some((to) => to.at || to.tries);
        return begun ? { ...row, state: "held" } : { ...row, state: "draft", list: [], approvedAt: null, savedAt: at() };
      });
      if (!next) throw new ControlError(409, "It has already gone to every shop.");
      await record(by, "letter-held", { id });
      return { letter: shown(next) };
    },

    async remove(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (letter.state !== "draft") throw new ControlError(409, "Only an unfinished one can be thrown away.");
      // The month's own is only marked, so the job doesn't write it again tomorrow.
      if (id.startsWith("month-")) await store.update(id, (row) => ({ ...row, state: "gone" })); else await store.remove(id);
      await record(by, "letter-thrown-away", { id });
      return { gone: true };
    },

    async result(claims, { id } = {}) {
      adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const shops = await shopsNow();
      const about = aboutOf(letter);
      const users = about ? await usersOf(about, shops) : [];
      const by = new Map(shops.map((shop) => [shop.shopId, shop]));
      const rows = letter.list.map((shopId) => {
        const to = letter.to[shopId] ?? {};
        return { shopId, name: by.get(shopId)?.name ?? shopId, got: to.at && !to.skipped ? to.at : null, skipped: to.skipped === true, failed: !to.at && (to.tries ?? 0) >= MOST_TRIES, pressed: letter.pressed[shopId] ?? null, uses: users.includes(shopId) && !letter.usedBefore.includes(shopId), before: letter.usedBefore.includes(shopId) };
      });
      const quiet = rows.filter((row) => row.got && !row.pressed).map((row) => row.shopId);
      return { letter: shown(letter), rows, about, quiet, hasLinks: letter.blocks.some((b) => b.kind === "button" || b.kind === "website"), again: (await store.list()).filter((l) => l.again === id && l.state !== "gone").map((l) => ({ id: l.id, state: l.state, subject: l.subject })) };
    },

    /** The same letter with a new subject, as a draft, only for the shops that haven't pressed. */
    async again(claims, { id, everyone = false } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const quiet = letter.list.filter((shopId) => letter.to[shopId]?.at && !letter.to[shopId].skipped && !letter.pressed[shopId]);
      if (!everyone && !quiet.length) throw new ControlError(409, "Everyone who got it has pressed it.");
      const { start, line, blocks, fr, month } = letter;
      const next = { ...blank(newId(), by, { start: everyone ? start : start === "must" ? "new" : start, line, blocks, fr, ...(month ? { month } : {}), subject: everyone ? letter.subject : "", when: { now: true }, byEmail: true, onHome: false, who: everyone ? letter.who : { groups: [], shopIds: quiet }, ...(everyone && start === "must" ? { notice: letter.notice ?? null, takesEffect: null } : {}) }), ...(everyone ? {} : { again: id }) };
      if (!everyone && next.fr) next.fr = { ...next.fr, subject: "" };
      await store.create(next.id, next);
      return { letter: shown(next) };
    },

    // The links in the emails.
    async go(query, headers = {}) {
      const { letter, shopId } = await keyOf(query);
      const block = letter?.blocks.find((b) => b.id === query.b);
      if (!shopId || !block) return `${site}/`;
      const profile = await quietly(() => registry.getProfile(shopId));
      const url = String(profile?.siteUrl ?? "").replace(/\/+$/, "");
      const shop = { site: HTTPS.test(url) ? url : null };
      const sentAt = letter.to[shopId].at;
      const person = sentAt && nowMs() - Date.parse(sentAt) > TOO_SOON && !BOTS.test(String(headers["user-agent"] ?? ""));
      if (person) {
        const mark = (id) => store.update(id, (row) => (row && !row.pressed?.[shopId] ? { ...row, pressed: { ...row.pressed, [shopId]: at() } } : null));
        await quietly(() => mark(letter.id));
        if (letter.again) await quietly(() => mark(letter.again));
      }
      return block.kind === "website" ? shop.site ?? `${site}/` : target(block.to, shop);
    },

    async stopPage(query) {
      if (query.k === "test") return page("This is a test", "<p style=\"margin:0\">An owner who presses this link can stop news like it. Nothing changes from here.</p>");
      const { shopId } = await keyOf(query);
      const row = shopId ? await registry.getShop(shopId) : null;
      if (!row) return page("This link has run out", "<p style=\"margin:0\">Reply to any of our emails and we’ll stop the news for you.</p>");
      const here = `/n/stop?l=${query.l}&k=${query.k}`;
      if (row.newsStoppedAt) return page("No more news", `<p style="margin:0">${escape(row.pressName ?? "Your shop")} won’t get news from Colophon. Bills and safety notes still come.</p>${press(`${here}&back=1`, "Get the news again")}`);
      return page("Stop the news?", `<p style="margin:0">${escape(row.pressName ?? "Your shop")} won’t get news from Colophon any more. Bills and safety notes still come.</p>${press(here, "Stop the news")}`);
    },
    async stop(query) {
      const { letter, shopId } = await keyOf(query);
      if (shopId) {
        const stopped = query.back !== "1";
        const row = await registry.getShop(shopId);
        if (row && Boolean(row.newsStoppedAt) !== stopped) {
          await registry.updateShop(shopId, { newsStoppedAt: stopped ? at() : null });
          const what = stopped ? "news-stopped" : "news-back";
          const entry = { id: `news-${at()}-${what}`, source: "owner", at: at(), what, letter: letter.id };
          await registry.recordEvent(shopId, entry);
          if (await quietly(() => auditLog.ready(shopId), false)) await auditLog.write(shopId, entry.id, entry);
        }
      }
      if (query.back === "1" && shopId) return page("You’re back on the list", "<p style=\"margin:0\">You’ll get the next news from Colophon.</p>");
      return this.stopPage(query);
    },
    photoFor: async (id) => (/^[0-9a-f]{24}$/.test(String(id ?? "")) ? photos.get(id) : null),
    /** A shop's website, the picture the control room keeps: its Home page is public, so this is too. */
    async sitePicture({ s, p } = {}) {
      if (!/^[a-z0-9-]{1,64}$/.test(String(s ?? "")) || !/^\d{14}$/.test(String(p ?? ""))) return null;
      const row = await registry.getShop(s);
      const id = [row?.sitePictures, ...(row?.sitePictures?.past ?? [])].some((one) => one?.id === p) ? p : row?.sitePictures?.id;
      if (!id) return null;
      const src = (await registry.readPicture(s, id))?.home ?? (await registry.readPicture(s, `${id}-small`))?.src;
      const found = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(src ?? "");
      return found ? { type: found[1], base64: found[2] } : null;
    },
    monthName,
  };
}

const bodyOf = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export function letterRoutes(letters) {
  return {
    "GET /api/control/letters": (claims) => letters.list(claims),
    ...Object.fromEntries(Object.entries({ start: "start", open: "open", save: "save", photo: "photo", address: "address", uses: "uses", test: "test", send: "send", hold: "hold", remove: "remove", result: "result", again: "again" })
      .map(([path, name]) => [`POST /api/control/letters/${path}`, (claims, request) => letters[name](claims, bodyOf(request))])),
  };
}

/** The links in the emails, answered to anybody (site/build.js SERVER_PATHS sends /n/ here). */
export function letterPublicRoutes(letters) {
  const image = async (found) => { if (!found) throw new ControlError(404, "There’s no picture here."); return { image: { type: found.type, base64: found.base64 } }; };
  return {
    "GET /n/go": async (request) => ({ page: { status: 302, headers: { Location: await letters.go(request.query ?? {}, request.headers), "Cache-Control": "no-store" }, html: "" } }),
    "GET /n/stop": async (request) => ({ page: await letters.stopPage(request.query ?? {}) }),
    "POST /n/stop": async (request) => ({ page: await letters.stop(request.query ?? {}) }),
    "GET /n/photo": async (request) => image(await letters.photoFor(request.query?.id)),
    "GET /n/site": async (request) => image(await letters.sitePicture(request.query)),
  };
}
