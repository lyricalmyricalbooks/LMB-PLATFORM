// Messages from the control room (24 December 2026; the waiting list, news only to those who asked, a few first, five
// minutes to stop, questions and emails that send themselves, 28 December): written on the email itself, sent to exactly
// the people chosen, each in their own time zone, with the owner's name, website and numbers in it. Rules and the words
// are in letterWords.js, who it can reach in letterPeople.js, a question's answers in letterAnswers.js, the drawing in
// services/email/letterParts.js, the page in ui/lettersUi.js and ui/letterWriter.js.
//
// Three kinds of email. "shop-news" goes only to owners who asked for news (accounts/news.js) and carries a way to stop
// it. "shop-notice" is about their shop or a change they must know, so it goes whatever they chose about news.
// "waitlist-news" goes to people on the waiting list, who asked to hear from us about their place, and carries the same way
// to stop. A letter can also show in a shop's admin: a tile on Home, or a bar across the top of every page.
//
// Kept slow and safe on purpose: nothing leaves for UNDO_MS after the yes; a big one can go to a few first and wait for
// a second yes; news is at most DAY_MOST a day in all, and at most `letterPace.most` a week to one owner; and
// `letterPause` stops every message at once. Results count presses, never opens.
//
// Stored as shopLetters/<id> in the platform project (lettersFakes.js has the in-memory one):
//   { id, start, subject, line, blocks, fr, who: { groups, shopIds }, when: { now } | { day, time }, byEmail, onHome,
//     onBar, homeDays, first, auto?: { when, days, since? }, notice?, takesEffect?, month?, again?,
//     state: draft | waiting | sent | held | auto | gone, list: [shopId], few?: [shopId], goAt?, usedBefore: [shopId],
//     to: { [shopId]: { key, at?, tries, takenAt?, nextAt?, who?, skipped?, why? } }, pressed: { [shopId]: at },
//     answers: { [shopId]: { [blockId]: { i, words, at } } }, pastBlocks?: [the questions and buttons of emails sent before a change], createdAt, savedAt, by, approvedAt?, finishedAt? }
// `shopId` is a shop's, or "w-…" for someone on the waiting list. An email that sends itself stays "auto" while it is on:
// its list grows as each shop's day comes, and it never writes about anything from before it was switched on.
// Photos are shopLetterPhotos/<hash of the photo> { type, base64, at }. The mailing address the law asks for under news
// is the platform's setting, or the one typed in the writer (platform state "mailingAddress").
//
// Addresses anybody can open (the links in the emails): /n/go, /n/stop, /n/answer, /n/photo, /n/site. A link only ever
// goes where the letter says; nothing in the address decides it. A test counts nothing.
import { createHash, randomBytes } from "node:crypto";
import { ControlError, EASTERN_TIME, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { shopEnded } from "./closure.js";
import { artFile } from "./artwork.js";
import { SHOP_PLACES } from "./newsArt.js";
import { NOTICE_DAYS, NOTICE_KINDS, reachable } from "./messages.js";
import { createLetterPeople, isPerson } from "./letterPeople.js";
import { answerOf, answerPages, answersOf } from "./letterAnswers.js";
import { newsChoice, setNews } from "../accounts/news.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";
import { ALONE, GROUPS, HOME_DAYS, aboutPlace, blocksFor, goesTo, isDue, isService, keepBlocks, keepFrench, keepLine, keepSubject, leftOut, missing, momentDue, momentNamed, monthBefore, monthName, personal, reaches, readyLetter, shopClock, startingPoint, toWaiting } from "./letterWords.js";

const DAY = 86_400_000;
/** News emails a day and a run. The mailbox sends about 2,000 a day in all. */
export const DAY_MOST = 800;
export const RUN_MOST = 200;
export const MOST_TRIES = 5;
/** The parts of an email somebody can press. */
const PRESSABLE = ["ask", "button", "website"];
/** Minutes before an email that failed is tried again: a bad hour, or a day's limit, loses nobody's. */
const TRY_AGAIN = [10, 60, 360, 1200];
/** Another server that took this one less than this long ago is still sending it. */
const TAKEN_FOR = 3 * 60_000;
/** Mail filters open every link the moment an email lands; a press this soon after isn't a person. */
const TOO_SOON = 20_000;
/** After the yes, nothing leaves for this long, so a mistake can be stopped before anybody reads it. */
export const UNDO_MS = 5 * 60_000;
/** "A few first": this share of the list, at least FEW_LEAST, and only when the list is longer than FEW_FROM. */
const FEW_SHARE = 0.1;
const FEW_LEAST = 2;
export const FEW_FROM = 5;
/** News emails one owner gets in seven days, until the control room says otherwise. */
export const WEEK_MOST = 2;
export const PAUSE_RECORD = "letterPause";
export const PACE_RECORD = "letterPace";
export const QUEUE_RECORD = "letterQueue";
/** The run that is sending now, on whichever server: { by, until }. One at a time, so what one owner had is counted once. */
export const RUN_RECORD = "letterRun";
const RUN_FOR = 3 * 60_000;
/** An email that sends itself goes out in the daytime, in the shop's own time zone. */
const AUTO_HOURS = ["09:00", "17:00"];
const BOTS = /bot|crawl|spider|preview|scan|proofpoint|mimecast|barracuda|curl|wget|python|headless|safelinks/i;
export const ADDRESS_RECORD = "mailingAddress";
const LETTER_ID = /^(?:[a-z0-9]{12}|month-\d{4}-\d{2})$/;
const PHOTO = /^data:(image\/jpeg);base64,([A-Za-z0-9+/]+=*)$/;
const MAX_PHOTO_TEXT = 820_000;
const HTTPS = /^https:\/\/[^\s<>"']+$/;
const STARTS = ["new", "month", "tip", "must", "service"];

/** What says a shop uses a page of its admin: one record in this collection. Pages without one can't be told. */
const USES = Object.freeze({ catalog: "books", orders: "orders", customers: "customers", bookings: "bookings", giftCards: "giftCards", discounts: "discounts", newsletter: "newsletterIssues", reviews: "reviews" });
export const canTell = (place) => Object.hasOwn(USES, place ?? "");
const tabHash = (id) => (id === "giftCards" ? "gift-cards" : id);

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const page = (title, inner) => ({ status: 200, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, html: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title><body style="margin:0;background:#f5f2ec;color:#111"><main style="font:17px/1.55 Archivo,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:72px 20px"><p style="margin:0 0 14px"><span style="display:inline-block;padding:7px 14px;border-radius:999px;background:#111;color:#f5f2ec;font-size:14px;font-weight:700">Colophon</span></p><div style="background:#fff;border-radius:28px;padding:32px 30px"><h1 style="margin:0 0 10px;font-size:32px;line-height:1.1;letter-spacing:-0.03em;font-weight:600">${escape(title)}</h1>${inner}</div></main></body></html>` });
const press = (href, words) => `<form method="post" action="${escape(href)}" style="margin:22px 0 0"><button style="font:inherit;font-weight:600;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#111;color:#fff;cursor:pointer">${escape(words)}</button></form>`;

/** Whose address an email went to, without keeping it: a link in it is only theirs while the shop still is. */
const readerKey = (email) => (email ? createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex").slice(0, 16) : null);
const aboutOf = (letter) => aboutPlace(letter.blocks, Object.keys(USES));

export function createLetters({ store, photos, state, registry, shopData, auditLog, email = null, messages = null, signups = null, waitlist = null, invites = null, activity = null, admins, settings, undoMs = UNDO_MS, now = () => new Date(), random = randomBytes, log = console.error }) {
  const nowMs = () => now().getTime();
  const at = () => now().toISOString();
  const site = String(settings.platformUrl ?? "").replace(/\/+$/, "");
  const record = (by, what, detail) => (activity ? activity.record(activityEntry({ at: at(), by, what, detail })) : null);
  const quietly = (read, otherwise = null) => Promise.resolve().then(read).catch(() => otherwise);
  const needsAddress = async () => !settings.mailingAddress && !(await quietly(() => state.get(ADDRESS_RECORD)))?.text;

  const people = createLetterPeople({ registry, shopData, state, signups, waitlist, invites, now });
  const { shopsNow, waitingNow } = people;
  /** Everybody this letter could go to: the waiting list is only read for a letter to it. */
  const readersOf = async (letter) => (toWaiting(letter) ? waitingNow() : shopsNow());

  /** The shops that use a page of their admin, by the first record they have there. */
  async function usersOf(place, shops) {
    if (!canTell(place)) return [];
    const found = await Promise.all(shops.map((shop) => quietly(async () => (await shopData.find(shop.shopId, USES[place], { limit: 1 })).length > 0, false)));
    return shops.filter((_, i) => found[i]).map((shop) => shop.shopId);
  }

  const isMust = (letter) => letter.start === "must";
  const getsEmail = (letter, shop) => letter.byEmail !== false && !leftOut(letter, shop);
  const inAdmin = (letter) => letter.onHome || letter.onBar || (isMust(letter) && letter.notice);
  const find = async (id) => {
    const letter = LETTER_ID.test(String(id ?? "")) ? await store.get(id) : null;
    if (!letter || letter.state === "gone") throw new ControlError(404, "That email isn’t here any more.");
    return letter;
  };

  /** What a letter is, kept: everything the writer can change, checked. */
  function kept(letter, asked) {
    const blocks = asked.blocks === undefined ? letter.blocks : keepBlocks(asked.blocks);
    const picked = GROUPS.map((g) => g.id).filter((id) => asked.who?.groups?.includes?.(id));
    const alone = ALONE.find((id) => picked.includes(id));
    const groups = alone ? [alone] : picked;
    const moment = asked.auto === undefined ? letter.auto ?? null : momentNamed(asked.auto?.when);
    const auto = asked.auto === undefined || !moment ? moment : { when: moment.id, days: Math.min(moment.most, Math.max(0, Math.round(Number(asked.auto.days)) || 0)) };
    const day = /^\d{4}-\d{2}-\d{2}$/.test(asked.when?.day ?? "") ? asked.when.day : null;
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(asked.when?.time ?? "") ? asked.when.time : "09:00";
    const must = isMust(letter);
    const yes = (field) => (asked[field] === undefined ? letter[field] === true : asked[field] === true);
    const next = {
      ...letter, blocks,
      subject: asked.subject === undefined ? letter.subject : keepSubject(asked.subject), line: asked.line === undefined ? letter.line : keepLine(asked.line),
      fr: asked.fr === undefined ? letter.fr : keepFrench(asked.fr, blocks),
      who: must ? { groups: ["every"], shopIds: [] } : asked.who === undefined ? letter.who : { groups, shopIds: [...new Set((asked.who?.shopIds ?? []).filter((id) => /^[a-z0-9-]{1,64}$/.test(id)))].slice(0, 500) },
      when: asked.when === undefined ? letter.when : day ? { day, time } : { now: true },
      byEmail: must ? true : asked.byEmail === undefined ? letter.byEmail : asked.byEmail === true, onHome: yes("onHome"), onBar: yes("onBar"), first: yes("first"),
      homeDays: HOME_DAYS.includes(asked.homeDays) ? asked.homeDays : letter.homeDays ?? 30,
      ...(must ? { notice: asked.notice === undefined ? letter.notice ?? null : Object.hasOwn(NOTICE_KINDS, asked.notice ?? "") ? asked.notice : null, takesEffect: asked.takesEffect === undefined ? letter.takesEffect ?? null : /^\d{4}-\d{2}-\d{2}$/.test(asked.takesEffect ?? "") ? asked.takesEffect : null } : {}),
      ...(auto && !must ? { auto } : {}),
    };
    // One that sends itself is an email to whoever's day has come; the waiting list has no shop to show anything in.
    if (next.auto) {
      const waiting = next.auto.when === "waiting";
      const kept = next.who.groups.filter((id) => id !== "fresh" && (waiting ? id === "waiting" : id !== "waiting"));
      Object.assign(next, { who: { groups: waiting ? ["waiting"] : kept.length ? kept : ["every"], shopIds: [] }, when: { now: true }, byEmail: true, first: false });
    }
    if (next.auto || toWaiting(next)) Object.assign(next, { byEmail: true, onHome: false, onBar: false });
    return next;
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
      if (b.kind === "ask") return { kind: "ask", text: b.text, answers: b.answers.map((a) => ({ words: a.words, link: `${site}/n/answer?l=${letter.id}&k=${key ?? "test"}&b=${b.id}&a=${a.i}` })) };
      if (b.kind === "two") return { kind: "two", items: b.items.map((item) => ({ title: item.title, text: item.text, tint: item.tint, ...picture(item) })) };
      const web = shop.picture ? `${site}/n/site?s=${shop.shopId}&p=${shop.picture}` : null;
      if (b.kind === "website") return { kind: "website", src: web, text: b.text, ...(shop.site ? { link: key ? link(b) : shop.site } : {}) };
      if (b.kind === "numbers") return { kind: "numbers", figure: b.figure, text: b.text, ...(web ? { src: web } : {}) };
      return { kind: "words", text: b.text };
    });
    const say = (text) => personal(text, { name: shop.owner, shop: shop.name });
    return {
      kind: toWaiting(letter) ? "waitlist-news" : isService(letter) ? "shop-notice" : "shop-news", language: letter.fr?.subject ? shop.language : "en",
      data: {
        pressName: shop.name, subject: say(letter.subject), line: say(letter.line), blocks: draw(false), ...(isService(letter) ? {} : { stop: `${site}/n/stop?l=${letter.id}&k=${key ?? "test"}` }),
        ...(letter.fr?.subject ? { fr: { subject: say(letter.fr.subject), line: say(letter.fr.line), blocks: draw(true) } } : {}),
      },
    };
  }

  /** The same news as a tile on the shops' Home, growing as each shop's turn comes (messages.js). */
  async function toHome(letter, shopIds) {
    if (!messages?.fromLetter || !inAdmin(letter) || letter.takenDownAt || !shopIds.length) return;
    const top = letter.blocks.find((b) => b.kind === "tile");
    const two = letter.blocks.find((b) => b.kind === "two")?.items[0];
    const button = letter.blocks.find((b) => b.kind === "button");
    // Home has no name to fill in: the hello goes, and the shop's name reads "your shop".
    const words = personal(letter.blocks.filter((b) => b.kind === "words").map((b) => b.text).join("\n\n"), { name: null, shop: null }).split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^(hello|hi|bonjour),?$/i.test(p));
    await messages.fromLetter({
      id: `letter-${letter.id}`, by: letter.by, shopIds, days: letter.homeDays ?? 30, title: top?.title || personal(letter.subject, { name: null, shop: null }), words: words[0] ?? "", picture: top?.art ?? two?.art ?? "letter",
      button: button ? { words: button.words, to: button.to } : null, notice: isMust(letter) && letter.notice ? { kind: letter.notice, takesEffect: `${letter.takesEffect}T12:00:00.000Z` } : null, onHome: letter.onHome, onBar: letter.onBar === true,
      emailed: Object.fromEntries(Object.entries(letter.to).filter(([id, to]) => shopIds.includes(id) && to.at && !to.skipped).map(([id, to]) => [id, to.at])),
    });
  }

  let running = null;
  /** Sends what is due, must-know first, inside the day's allowance. Safe to run twice; two runs never overlap here. */
  const run = () => (running ??= alone().finally(() => { running = null; }));
  async function alone() {
    const me = random(8).toString("hex");
    const take = () => state.change(RUN_RECORD, (row) => (row?.by !== me && Date.parse(row?.until ?? "") > nowMs() ? null : { by: me, until: new Date(nowMs() + RUN_FOR).toISOString() }));
    if ((await take())?.by !== me) return { sent: 0, failed: 0, busy: true };
    try { return await sendDue(take); } finally { await quietly(() => state.change(RUN_RECORD, (row) => (row?.by === me ? { by: me, until: null } : null))); }
  }
  async function sendDue(take) {
    const none = { sent: 0, failed: 0 };
    if ((await state.get(PAUSE_RECORD))?.on) return { ...none, paused: true };
    const all = await store.list();
    const ready = (l) => (l.state === "waiting" && !(Date.parse(l.goAt ?? "") > nowMs())) || l.state === "auto";
    const waiting = all.filter(ready).sort((a, b) => Number(isService(b)) - Number(isService(a)) || String(a.approvedAt).localeCompare(String(b.approvedAt)));
    if (!waiting.length) return none;
    const since = new Date(nowMs() - DAY).toISOString();
    let room = Math.min(RUN_MOST, DAY_MOST - all.reduce((n, l) => n + Object.values(l.to ?? {}).filter((to) => to.at > since && !to.skipped).length, 0));
    // The news messages each owner had in the last seven days, by their address, so nobody gets it all in one week. An
    // owner of three shops gets one message for each, and it counts once.
    const week = new Date(nowMs() - 7 * DAY).toISOString();
    const weekMost = await mostAWeek();
    const shops = new Map((await shopsNow()).map((shop) => [shop.shopId, shop]));
    if (waiting.some(toWaiting)) {
      try { for (const person of await waitingNow()) shops.set(person.shopId, person); } catch (error) {
        log(`the waiting list couldn't be read, so its messages wait: ${error?.message ?? error}`);
        for (let i = waiting.length - 1; i >= 0; i -= 1) if (toWaiting(waiting[i])) waiting.splice(i, 1);
      }
    }
    const had = new Map();
    const gets = (key, letter) => { if (key) had.set(key, (had.get(key) ?? new Set()).add(letter.id)); };
    for (const l of all) if (!isService(l)) for (const [id, to] of Object.entries(l.to ?? {})) if (to.at > week && !to.skipped) gets(to.who ?? readerKey(shops.get(id)?.email), l);
    const full = (key, letter) => { const mine = had.get(key); return Boolean(mine) && !mine.has(letter.id) && mine.size >= weekMost; };
    const opened = waiting.some((l) => l.state === "auto") ? await quietly(() => people.noteOpened([...shops.values()].filter((s) => !s.person))) : null;
    const totals = { sent: 0, failed: 0 };
    let halted = false;
    for (const letter of waiting) {
      if (halted) break;
      const live = letter.state === "auto" ? await joinAuto(letter, shops, opened) : letter;
      if (live) await sendOne(live);
    }
    return halted ? { ...totals, paused: true } : totals;

    async function sendOne(letter) {
      let live = letter;
      let changed = false;
      const auto = letter.state === "auto";
      for (const shopId of letter.few ?? letter.list) {
        const was = live.to[shopId];
        if (was?.at || (was?.tries ?? 0) >= MOST_TRIES || Date.parse(was?.nextAt ?? "") > nowMs()) continue;
        let shop = shops.get(shopId);
        if (shop && !isDue(letter.when, nowMs(), shop.zone)) continue;
        if (auto && shop) { const { time } = shopClock(nowMs(), shop.zone); if (time < AUTO_HOURS[0] || time >= AUTO_HOURS[1]) continue; }
        // Asked again at the moment of sending: what they chose, and for one that sends itself, that it is still true of them.
        if (shop && letter.byEmail !== false) {
          // A press on "Stop every message", or on the stop link in another email, counts from that moment, also halfway.
          if ((await state.get(PAUSE_RECORD))?.on || !(await take())) { halted = true; break; }
          shop = await (auto && !shop.person ? people.shopAgain(shop) : asNow(shop));
        }
        const why = !shop ? "gone" : shop.placed ? "passed" : leftOut(letter, shop) ?? (auto && (!reaches(letter.who, [shop]).length || !momentDue(letter.auto.when, letter.auto.days, shop, { since: letter.auto.since, now: nowMs(), opened: opened?.shops?.[shopId], late: true })) ? "passed" : null);
        // A shop that couldn't be read isn't one that no longer fits: it waits for the next run.
        if (why === "passed" && shop.unread) continue;
        const skipped = Boolean(why) || letter.byEmail === false;
        if (!skipped && room <= 0) continue;
        if (!skipped && !isService(letter) && !shop.test && full(readerKey(shop.email), letter)) continue;
        const key = was?.key ?? random(8).toString("hex");
        // The key is kept before the email goes, so a link in it always works. A letter held meanwhile stops here.
        const mine = await store.update(letter.id, (row) => (same(row, letter) && !row.to[shopId]?.at && !(nowMs() - Date.parse(row.to[shopId]?.takenAt ?? "") < TAKEN_FOR) ? { ...row, to: { ...row.to, [shopId]: { ...row.to[shopId], key, tries: (row.to[shopId]?.tries ?? 0) + 1, takenAt: at(), nextAt: null, who: readerKey(shop?.email), ...(skipped ? { at: at(), skipped: true, ...(why ? { why } : {}) } : {}) } } } : null));
        if (!mine) { live = (await store.get(letter.id)) ?? live; if (!same(live, letter)) break; continue; }
        live = mine;
        changed = true;
        if (skipped) continue;
        room -= 1;
        try {
          await email.sendPlatform({ ...mail(letter, shop, key), to: shop.email, ...(shop.person ? {} : { shopId }), idempotencyKey: `shop-news/${letter.id}/${shopId}` });
          live = await store.update(letter.id, (row) => ({ ...row, to: { ...row.to, [shopId]: { ...row.to[shopId], at: at() } } }));
          if (!isService(letter)) gets(readerKey(shop.email), letter);
          totals.sent += 1;
        } catch (error) {
          totals.failed += 1;
          const next = TRY_AGAIN[(live.to[shopId]?.tries ?? 1) - 1];
          live = (await store.update(letter.id, (row) => (row?.to[shopId] && !row.to[shopId].at ? { ...row, to: { ...row.to, [shopId]: { ...row.to[shopId], takenAt: null, nextAt: next ? new Date(nowMs() + next * 60_000).toISOString() : null } } } : null))) ?? live;
          log(`letter ${letter.id} to ${shopId} failed: ${error?.message ?? error}`);
        }
      }
      if (changed) await quietly(() => toHome(live, Object.keys(live.to).filter((id) => live.to[id].at && !isPerson(id))));
      const over = (row, ids) => row?.state === "waiting" && ids.every((id) => row.to[id]?.at || (row.to[id]?.tries ?? 0) >= MOST_TRIES);
      // The few have it: the rest wait for a second yes.
      if (live.few && over(live, live.few)) await store.update(letter.id, (row) => (row?.few && over(row, row.few) ? { ...row, state: over(row, row.list) ? "sent" : "held", few: null, lookAt: at(), ...(over(row, row.list) ? { finishedAt: at() } : {}) } : null));
      else if (over(live, live.list)) await store.update(letter.id, (row) => (over(row, row.list) ? { ...row, state: "sent", finishedAt: at() } : null));
    }
  }

  /**
   * Before one that has sent something can be changed, whatever can be pressed in it is put aside as it was: an answer in
   * an old email stays an answer to that email's own question, and its button still opens what it opened. The ones left
   * to change get names of their own.
   */
  function freezeSent(row) {
    const pressable = row.blocks.filter((b) => PRESSABLE.includes(b.kind));
    if (!row.list.length || !pressable.length) return {};
    const renamed = new Map(pressable.map((b) => [b.id, `q${random(5).toString("hex").slice(0, 9)}`]));
    const fr = row.fr?.blocks;
    return {
      pastBlocks: [...(row.pastBlocks ?? []), ...pressable.map((b) => ({ ...b, ...(fr?.[b.id] ? { fr: fr[b.id] } : {}) }))],
      blocks: row.blocks.map((b) => (renamed.has(b.id) ? { ...b, id: renamed.get(b.id) } : b)),
      ...(fr ? { fr: { ...row.fr, blocks: Object.fromEntries(Object.entries(fr).map(([id, words]) => [renamed.get(id) ?? id, words])) } } : {}),
    };
  }
  /** Still the same yes: a letter stopped, changed and sent again meanwhile is another one, with its own five minutes. */
  const same = (row, letter) => row?.state === letter.state && row.approvedAt === letter.approvedAt && (row.goAt ?? null) === (letter.goAt ?? null);
  /** The reader with what they chose a moment ago, or null when the shop has gone. */
  async function asNow(shop) {
    if (shop.person) return people.personAgain(shop);
    const row = await registry.getShop(shop.shopId);
    return row ? { ...shop, email: row.ownerEmail ?? null, ended: shopEnded(row), stopped: row.newsStoppedAt ?? null, asked: shop.test || newsChoice(row) === "yes" } : null;
  }

  /** Adds the shops whose day has come to one that sends itself. Each is added once, ever. */
  async function joinAuto(letter, shops, opened) {
    const due = reaches(letter.who, [...shops.values()]).filter((shop) => !letter.list.includes(shop.shopId) && !leftOut(letter, shop)
      && momentDue(letter.auto.when, letter.auto.days, shop, { since: letter.auto.since, now: nowMs(), opened: opened?.shops?.[shop.shopId] })).map((shop) => shop.shopId);
    if (!due.length) return letter;
    const about = toWaiting(letter) ? null : aboutOf(letter);
    const users = about ? await usersOf(about, due.map((id) => shops.get(id))) : [];
    return store.update(letter.id, (row) => (row?.state === "auto" ? { ...row, usedBefore: [...new Set([...row.usedBefore, ...users])], list: [...new Set([...row.list, ...due])] } : null));
  }
  const mostAWeek = async () => { const most = (await quietly(() => state.get(PACE_RECORD)))?.most; return Number.isInteger(most) && most >= 1 && most <= 7 ? most : WEEK_MOST; };

  /**
   * The five-minute look (services/jobs "letters"): one small read unless something was sent just now. The hourly round
   * ("press-messages") does the rest: a chosen day, each shop's own morning, the ones that send themselves.
   */
  async function tick() {
    const queue = await state.get(QUEUE_RECORD);
    if (!queue?.open) return { idle: true };
    const done = await run();
    const soon = (l) => l.state === "waiting" && !l.when?.day && nowMs() - Date.parse(l.goAt ?? l.approvedAt ?? "") < DAY;
    if (!(await store.list()).some(soon)) await state.change(QUEUE_RECORD, (row) => (row?.stamp === queue.stamp ? { ...row, open: false } : null));
    return done;
  }
  const openQueue = () => state.set(QUEUE_RECORD, { open: true, stamp: random(8).toString("hex") });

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
    return { undoUntil: letter.state === "waiting" && !letter.when?.day && Date.parse(letter.goAt ?? "") > nowMs() ? letter.goAt : null, ...letter, got: got.length, skippedCount: Object.values(to).filter((t) => t.skipped).length, failed: letter.list.filter((id) => !to[id]?.at && (to[id]?.tries ?? 0) >= MOST_TRIES).length, left: letter.list.filter((id) => !to[id]?.at).length, firstAt: got.map(([, t]) => t.at).sort()[0] ?? null, pressedCount: Object.keys(letter.pressed ?? {}).length, answerCount: Object.keys(letter.answers ?? {}).length };
  };
  // An owner's address stays here. The waiting list's own page shows theirs, so a person with no name shows by it here too.
  const forPage = ({ email: _email, unread: _unread, ...shop }) => ({ ...shop, email: Boolean(_email), canEmail: Boolean(_email) });
  const keyOf = async (query) => {
    const letter = LETTER_ID.test(String(query?.l ?? "")) ? await store.get(query.l) : null;
    const shopId = letter && /^[0-9a-f]{16}$/.test(String(query.k ?? "")) ? Object.keys(letter.to).find((id) => letter.to[id].key === query.k) ?? null : null;
    return { letter, shopId };
  };

  /** What has to be true before anything goes, now or by itself. */
  async function mustBeReady(letter) {
    const problem = missing(letter);
    if (problem) throw new ControlError(400, problem);
    if (!letter.byEmail && !letter.onHome && !letter.onBar) throw new ControlError(400, "Choose at least one way for it to reach them.");
    if (!letter.byEmail && letter.blocks.some((b) => b.kind === "ask")) throw new ControlError(400, "A question is answered from the email. Turn the email on, or take the question out.");
    if (letter.byEmail && !email) throw new ControlError(503, "Emails can’t be sent from here.");
    if (letter.byEmail && !isService(letter) && (await needsAddress())) throw new ControlError(400, "Add your mailing address first. It goes at the foot of every news email.");
  }
  /** The names and language one reader's page needs. */
  async function readerOf(shopId) {
    const row = isPerson(shopId) ? null : await quietly(() => registry.getShop(shopId));
    return { name: null, shop: row?.pressName ?? null, french: row ? shopMailLanguage(row) !== "en" : false };
  }
  /** Someone pressed something in it, once a shop; one sent again counts for the first too. */
  async function pressedBy(letter, shopId) {
    const mark = (id) => store.update(id, (row) => (row && !row.pressed?.[shopId] ? { ...row, pressed: { ...row.pressed, [shopId]: at() } } : null));
    await quietly(() => mark(letter.id));
    if (letter.again) await quietly(() => mark(letter.again));
  }

  return {
    run, tick, monthDraft, shopsNow,
    /** Hourly: the day each shop was first seen open, for the ones that send themselves. */
    noteOpened: async () => people.noteOpened(await shopsNow()),
    /** For Today: one whose first few have it and the rest wait, one many of whose emails were lost, and a stop that holds some back. */
    async needs() {
      const [all, pause] = await Promise.all([store.list(), state.get(PAUSE_RECORD)]);
      const month = new Date(nowMs() - 14 * DAY).toISOString();
      const out = [];
      for (const l of all.map((one) => (one.list ? shown(one) : null)).filter(Boolean)) {
        const title = l.subject;
        if (l.state === "held" && l.lookAt && l.left) out.push({ kind: "letter", what: "look", title, count: l.left, people: toWaiting(l), go: `#messages/${l.id}` });
        else if (l.failed >= 3 && l.failed * 5 >= l.list.length && l.approvedAt > month && ["sent", "auto"].includes(l.state)) out.push({ kind: "letter", what: "lost", title, count: l.failed, go: `#messages/${l.id}` });
      }
      const held = pause?.on ? all.filter((l) => l.state === "waiting" || l.state === "auto").length : 0;
      if (held) out.push({ kind: "letter", what: "stopped", count: held, go: "#messages" });
      return out;
    },
    mailingAddress: async () => (await state.get(ADDRESS_RECORD))?.text ?? "",

    async list(claims) {
      adminOf(claims, admins, nowMs());
      const [all, shops, waiting, askAddress, pause, weekMost] = await Promise.all([store.list(), shopsNow(), quietly(waitingNow), needsAddress(), quietly(() => state.get(PAUSE_RECORD)), mostAWeek()]);
      const letters = all.filter((l) => l.state !== "gone").sort((a, b) => String(b.approvedAt ?? b.savedAt).localeCompare(String(a.approvedAt ?? a.savedAt))).map(shown);
      // How many use what each was about now, and didn't before.
      const about = [...new Set(letters.filter((l) => l.approvedAt).map(aboutOf).filter(Boolean))];
      const users = Object.fromEntries(await Promise.all(about.map(async (place) => [place, await usersOf(place, shops)])));
      return {
        letters: letters.map((l) => ({ ...l, ...(l.approvedAt && aboutOf(l) ? { startedCount: users[aboutOf(l)].filter((id) => l.list.includes(id) && !l.usedBefore.includes(id)).length } : {}) })),
        shops: shops.map(forPage), people: (waiting ?? []).map(forPage), peopleUnread: waiting === null, paused: pause?.on ? { at: pause.at, by: pause.by } : null, weekMost, undoMinutes: Math.round(undoMs / 60_000), groups: GROUPS, places: SHOP_PLACES, canTell: Object.keys(USES), noticeDays: NOTICE_DAYS, noticeKinds: NOTICE_KINDS, askAddress, canSend: Boolean(email), dayMost: DAY_MOST,
      };
    },

    /** A new letter from one of the four starting points; nothing is kept until something is written. */
    async start(claims, { kind, ready, auto } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const month = monthBefore(shopClock(nowMs(), EASTERN_TIME).day.slice(0, 7));
      const begin = readyLetter(ready, { site }) ?? startingPoint([...STARTS, "waiting"].includes(kind) ? kind : "new", { month, news: kind === "month" ? await newsIn(month) : [] });
      const moment = momentNamed(auto);
      return { letter: shown(moment ? kept(blank(newId(), by, begin), { auto: { when: moment.id, days: moment.days }, ...(begin.blocks.some((b) => b.kind === "button" && !b.to?.startsWith?.("https")) && moment.id === "waiting" ? { blocks: begin.blocks.filter((b) => b.kind !== "button") } : {}) }) : blank(newId(), by, begin)) };
    },

    async open(claims, { id } = {}) {
      adminOf(claims, admins, nowMs());
      return { letter: shown(await find(id)) };
    },

    async save(claims, asked = {}) {
      const by = adminOf(claims, admins, nowMs());
      const id = String(asked.id ?? "");
      if (!LETTER_ID.test(id)) throw new ControlError(400, "Start a new email first.");
      const begin = blank(id, by, startingPoint(STARTS.includes(asked.start) ? asked.start : "new", { month: /^\d{4}-\d{2}$/.test(asked.month ?? "") ? asked.month : null }));
      const next = await store.update(id, (row) => {
        if (row?.state === "auto") throw new ControlError(409, "This one is on. Turn it off to change it.");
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
      if (!isService(letter) && (await needsAddress())) throw new ControlError(400, "Add your mailing address first. It goes at the foot of every news email.");
      const shops = await readersOf(letter);
      const shop = shops.find((s) => s.shopId === shopId) ?? reaches(letter.who, shops)[0] ?? shops[0] ?? { shopId: "sample", name: "Your shop", owner: null, language: "en", site: null, picture: null, months: {} };
      await email.sendPlatform({ ...mail(letter, shop, null), to: by, idempotencyKey: `shop-news-test/${id}/${nowMs()}`, test: true });
      return { to: by, as: shop.name };
    },

    /** The yes: the shops are fixed now, and it goes at once or on its day. `count` is what the page showed. */
    async send(claims, { id, count } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (letter.state === "waiting" || letter.state === "sent") return { letter: shown(letter), already: true };
      if (letter.auto) throw new ControlError(400, "This one sends itself. Turn it on instead.");
      await mustBeReady(letter);
      const today = at().slice(0, 10);
      const resumed = letter.state === "held";
      if (resumed && letter.takenDownAt && !letter.byEmail) throw new ControlError(409, "You took this one down. Write another like it instead.");
      if (!resumed && letter.when.day && (letter.when.day < shopClock(nowMs(), EASTERN_TIME).day || letter.when.day > new Date(nowMs() + 90 * DAY).toISOString().slice(0, 10))) throw new ControlError(400, "Choose a day from today to three months away.");
      if (isMust(letter) && letter.notice && !resumed) {
        if (!letter.takesEffect) throw new ControlError(400, "Give the day the change takes effect.");
        if (Date.parse(letter.takesEffect) < Date.parse(letter.when.day ?? today) + (NOTICE_DAYS + 1) * DAY) throw new ControlError(400, `The terms promise shops ${NOTICE_DAYS} days’ notice. Choose a later day, or send it sooner.`);
      }
      const shops = await readersOf(letter);
      const about = aboutOf(letter);
      const users = about && !toWaiting(letter) ? await usersOf(about, shops) : [];
      const list = letter.state === "held" ? letter.list : reaches(letter.who, shops, letter.who.groups?.includes("fresh") ? users : []).map((shop) => shop.shopId);
      if (!list.length) throw new ControlError(400, toWaiting(letter) ? "Nobody is waiting right now." : "No shop fits that choice right now. Change who gets it.");
      const readers = shops.filter((shop) => list.includes(shop.shopId) && getsEmail(letter, shop)).map((shop) => shop.shopId);
      if (!readers.length && !inAdmin(letter)) throw new ControlError(400, "Nobody in that choice gets news by email. Put it on their Home too, or choose other shops.");
      if (Number.isInteger(count) && letter.state !== "held" && count !== list.length) throw new ControlError(409, `It’s ${list.length} ${toWaiting(letter) ? (list.length === 1 ? "person" : "people") : list.length === 1 ? "shop" : "shops"} now, not ${count}. Look again, then send.`);
      const from = readers.length ? readers : list;
      const few = letter.state === "draft" && letter.first && list.length > FEW_FROM ? from.slice(0, Math.max(FEW_LEAST, Math.ceil(list.length * FEW_SHARE))) : null;
      const next = await store.update(id, (row) => (["draft", "held"].includes(row?.state) ? { ...row, state: "waiting", list, few, ...(row.state === "held" ? { when: { now: true } } : {}), goAt: new Date(nowMs() + undoMs).toISOString(), usedBefore: row.state === "held" ? row.usedBefore : users, approvedAt: row.approvedAt ?? at(), by } : null));
      await record(by, "letter-approved", { id, subject: letter.subject, shops: list.length, when: (!resumed && letter.when.day) || "now", ...(few ? { first: few.length } : {}) });
      if (resumed || !letter.when.day) { await openQueue(); if (!undoMs) await run(); }
      return { letter: shown((await store.get(id)) ?? next) };
    },

    /** Stops one that hasn't gone, or the rest of one that has begun. */
    async hold(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      await find(id);
      const next = await store.update(id, (row) => {
        if (row?.state !== "waiting") return null;
        const begun = Object.values(row.to).some((to) => to.at || to.tries);
        return begun ? { ...row, state: "held", few: null } : { ...row, state: "draft", list: [], few: null, goAt: null, approvedAt: null, savedAt: at() };
      });
      if (!next) throw new ControlError(409, "It has already gone to every shop.");
      await record(by, "letter-held", { id });
      return { letter: shown(next) };
    },

    /** Switches on one that sends itself, or off. On again, it starts from that day: it never catches up on the past. */
    async auto(claims, { id, on } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (!letter.auto) throw new ControlError(400, "This one doesn’t send itself.");
      if (on === true) await mustBeReady(letter);
      if ((letter.state === "auto") === (on === true)) return { letter: shown(letter), already: true };
      if (on === true) await people.noteOpened(await shopsNow());
      const next = await store.update(id, (row) => (row?.state === (on === true ? "draft" : "auto") ? { ...row, state: on === true ? "auto" : "draft", auto: { ...row.auto, since: on === true ? at() : row.auto.since }, ...(on === true ? { approvedAt: at(), by } : { ...freezeSent(row), savedAt: at() }) } : null));
      if (!next) throw new ControlError(409, "This one just changed. Open it again.");
      await record(by, on === true ? "letter-auto-on" : "letter-auto-off", { id, subject: letter.subject });
      return { letter: shown(next) };
    },

    /** Stops every message written here at once, and lets them go again. Bills, sign-in and order emails aren't touched. */
    async pause(claims, { on } = {}) {
      const by = adminOf(claims, admins, nowMs());
      await state.set(PAUSE_RECORD, { on: on === true, at: at(), by });
      if (on !== true) await openQueue();
      await record(by, on === true ? "letters-paused" : "letters-resumed", {});
      return { paused: on === true ? { at: at(), by } : null };
    },

    /** How many news emails one owner can get in seven days. */
    async pace(claims, { most } = {}) {
      const by = adminOf(claims, admins, nowMs());
      if (!Number.isInteger(most) || most < 1 || most > 7) throw new ControlError(400, "Choose from one to seven a week.");
      await state.set(PACE_RECORD, { most, at: at(), by });
      await record(by, "letters-pace", { most });
      return { weekMost: most };
    },

    /** Takes a message off the shops' admins: the tile on Home and the bar. The email it came with stays in their inbox. */
    async takeDown(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (!inAdmin(letter) || !letter.approvedAt) throw new ControlError(409, "This one isn’t showing in any shop.");
      if (isMust(letter)) throw new ControlError(409, "A change they must know stays up until its day has passed.");
      if (letter.state === "waiting") throw new ControlError(409, "Some of it hasn’t gone yet. Stop it, or let it finish, then take it down.");
      if (letter.takenDownAt) return { letter: shown(letter), already: true };
      await messages.end(claims, { id: `letter-${id}`, reason: "Taken down in Messages" });
      const next = await store.update(id, (row) => ({ ...row, takenDownAt: at() }));
      await record(by, "letter-taken-down", { id });
      return { letter: shown(next) };
    },

    /** Tries the ones whose email never arrived once more, after the five minutes. */
    async retry(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const lost = (row) => row.list.filter((one) => !row.to[one]?.at && (row.to[one]?.tries ?? 0) >= MOST_TRIES);
      if (!["sent", "auto"].includes(letter.state) || !lost(letter).length) throw new ControlError(409, "Every email of this one has arrived.");
      const goAt = new Date(nowMs() + undoMs).toISOString();
      // One that sends itself stays on: only these go back in its line. Any other waits its five minutes as a new yes.
      const next = await store.update(id, (row) => (row?.state === letter.state ? { ...row, ...(row.state === "sent" ? { state: "waiting", when: { now: true }, goAt, approvedAt: at() } : {}), to: { ...row.to, ...Object.fromEntries(lost(row).map((one) => [one, { ...row.to[one], tries: 0, takenAt: null, nextAt: row.state === "auto" ? goAt : null }])) } } : null));
      await openQueue();
      await record(by, "letter-tried-again", { id, shops: lost(letter).length });
      if (!undoMs) await run();
      return { letter: shown((await store.get(id)) ?? next) };
    },

    async remove(claims, { id } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      if (letter.state !== "draft") throw new ControlError(409, letter.state === "auto" ? "Turn it off first." : "Only an unfinished one can be thrown away.");
      // The month's own is only marked, so the job doesn't write it again tomorrow.
      // One that has sent something is only marked too: links in the emails it sent have to keep working.
      if (id.startsWith("month-") || letter.list.length) await store.update(id, (row) => ({ ...row, state: "gone" })); else await store.remove(id);
      await record(by, "letter-thrown-away", { id });
      return { gone: true };
    },

    async result(claims, { id } = {}) {
      adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const shops = await readersOf(letter);
      const about = toWaiting(letter) ? null : aboutOf(letter);
      const users = about ? await usersOf(about, shops) : [];
      const by = new Map(shops.map((shop) => [shop.shopId, shop]));
      const rows = letter.list.map((shopId) => {
        const to = letter.to[shopId] ?? {};
        return { shopId, name: by.get(shopId)?.name ?? (isPerson(shopId) ? "Someone who has left the list" : shopId), why: to.why ?? null, got: to.at && !to.skipped ? to.at : null, skipped: to.skipped === true, failed: !to.at && (to.tries ?? 0) >= MOST_TRIES, pressed: letter.pressed[shopId] ?? null, answered: answerOf(letter, shopId), uses: users.includes(shopId) && !letter.usedBefore.includes(shopId), before: letter.usedBefore.includes(shopId) };
      });
      const quiet = rows.filter((row) => row.got && !row.pressed).map((row) => row.shopId);
      return { letter: shown(letter), rows, about, quiet, questions: answersOf(letter, (id) => by.get(id)?.name ?? "Someone who has left"), inAdmin: Boolean(inAdmin(letter)) && !letter.takenDownAt, hasLinks: letter.blocks.some((b) => b.kind === "button" || b.kind === "website"), again: (await store.list()).filter((l) => l.again === id && l.state !== "gone").map((l) => ({ id: l.id, state: l.state, subject: l.subject })) };
    },

    /** The same letter with a new subject, as a draft, only for the shops that haven't pressed. */
    async again(claims, { id, everyone = false } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const letter = await find(id);
      const quiet = letter.list.filter((shopId) => letter.to[shopId]?.at && !letter.to[shopId].skipped && !letter.pressed[shopId]);
      if (!everyone && !quiet.length) throw new ControlError(409, "Everyone who got it has pressed it.");
      const { start, line, blocks, fr, month } = letter;
      const next = { ...blank(newId(), by, { start: everyone ? start : start === "must" ? "service" : start, line, blocks, fr, ...(month ? { month } : {}), subject: everyone ? letter.subject : "", when: { now: true }, byEmail: true, onHome: false, who: everyone ? letter.who : { groups: toWaiting(letter) ? ["waiting"] : [], shopIds: quiet }, first: false, onBar: false, homeDays: 30, ...(everyone && start === "must" ? { notice: letter.notice ?? null, takesEffect: null } : {}) }), ...(everyone ? {} : { again: id }) };
      if (!everyone && next.fr) next.fr = { ...next.fr, subject: "" };
      await store.create(next.id, next);
      return { letter: shown(next) };
    },

    // The links in the emails.
    async go(query, headers = {}) {
      const { letter, shopId } = await keyOf(query);
      const block = [...(letter?.blocks ?? []), ...(letter?.pastBlocks ?? [])].find((b) => b.id === query.b);
      if (!shopId || !block) return `${site}/`;
      const profile = isPerson(shopId) ? null : await quietly(() => registry.getProfile(shopId));
      const url = String(profile?.siteUrl ?? "").replace(/\/+$/, "");
      const shop = { site: HTTPS.test(url) ? url : null };
      const sentAt = letter.to[shopId].at;
      if (sentAt && nowMs() - Date.parse(sentAt) > TOO_SOON && !BOTS.test(String(headers["user-agent"] ?? ""))) await pressedBy(letter, shopId);
      return block.kind === "website" ? shop.site ?? `${site}/` : target(block.to, shop);
    },

    async stopPage(query) {
      if (query.k === "test") return page("This is a test", "<p style=\"margin:0\">An owner who presses this link can stop news like it. Nothing changes from here.</p>");
      const { shopId } = await keyOf(query);
      const row = isPerson(shopId) ? { pressName: null, stopped: await people.personStopped(shopId) } : shopId ? await registry.getShop(shopId) : null;
      if (!row) return page("This link has run out", "<p style=\"margin:0\">Reply to any of our emails and we’ll stop the news for you.</p>");
      const here = `/n/stop?l=${query.l}&k=${query.k}`;
      const stopped = isPerson(shopId) ? row.stopped : newsChoice(row) === "stopped";
      const what = isPerson(shopId) ? ["You won’t hear from Colophon while you wait", "We still write when your place comes up."] : [`${row.pressName ?? "Your shop"} won’t get news from Colophon`, "Bills and safety notes still come."];
      if (stopped) return page("No more news", `<p style="margin:0">${escape(what[0])}. ${what[1]}</p>${press(`${here}&back=1`, "Get the news again")}`);
      return page("Stop the news?", `<p style="margin:0">${escape(what[0])} any more. ${what[1]}</p>${press(here, "Stop the news")}`);
    },
    async stop(query) {
      const { letter, shopId } = await keyOf(query);
      const back = query.back === "1";
      if (shopId && !isPerson(shopId)) {
        // The email went to whoever had the shop then. Someone who has handed it on can't choose for the owner of today.
        const who = letter.to[shopId].who ?? null;
        const mine = who === readerKey((await registry.getShop(shopId))?.ownerEmail);
        if (who ? !mine : back) return page("This link has run out", "<p style=\"margin:0\">The shop’s owner can turn our news on or off on their account page.</p>");
      }
      if (isPerson(shopId)) await people.personStops(shopId, !back);
      else if (shopId) await setNews({ registry, auditLog, shopId, on: back, how: "email", at: at(), more: { letter: letter.id } });
      if (back && shopId) return page("You’re back on the list", "<p style=\"margin:0\">You’ll get the next news from Colophon.</p>");
      return this.stopPage(query);
    },
    ...answerPages({ page, escape, keyOf, readerOf, store, pressedBy: (letter, shopId) => pressedBy(letter, shopId), at }),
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
    ...Object.fromEntries(Object.entries({ start: "start", open: "open", save: "save", photo: "photo", address: "address", uses: "uses", test: "test", send: "send", hold: "hold", remove: "remove", result: "result", again: "again", auto: "auto", pause: "pause", pace: "pace", "take-down": "takeDown", retry: "retry" })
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
    "GET /n/answer": async (request) => ({ page: await letters.answerPage(request.query ?? {}) }),
    "POST /n/answer": async (request) => ({ page: await letters.answer(request.query ?? {}, new URLSearchParams(request.rawBody ?? "").get("words")) }),
    "GET /n/photo": async (request) => image(await letters.photoFor(request.query?.id)),
    "GET /n/site": async (request) => image(await letters.sitePicture(request.query)),
  };
}
