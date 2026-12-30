// Emails (control room plan of 8 December 2026): every automatic email Colophon sends to owners, and every one shops
// send to their shoppers and teams, with when each goes, who gets it, how many went out in 30 days and a preview.
//
// From Colophon (services/email/catalog.js): sends and failures per kind from the email service's sent log, a preview
// drawn with sample words, "Send a test to me", a pause for the friendly extras only (PAUSABLE_KINDS; the platform
// record `emailPauses` = { kinds: { <kind>: { at, by } } }, read by the email service before each send), and the owner's
// own words (services/email/ownWords.js; `emailWords` = { kinds: { <kind>: { subject, line, subjectFr, lineFr, at, by } } }).
// From shops (services/email/shopCatalog.js): each live shop's own email log (`emailLog`, 30 days) counted per email,
// what each shop turned off or wrote in its own words (Settings › Notifications), and emails waiting to retry. Counts
// only: never a shopper's name, address or what a shop wrote.
//
// Clients passed in:
//   sentLog    the email service's sent log: listSince(isoTime) -> [{ kind, status, at, platform?, test? }]
//   email      the email service: settings, sendPlatform(message)
//   sending    () => whether Google sending is switched on (services/email/switch.js)
//   waiting    optional: emails that couldn't go out (services/email/waiting.js)
//   state      the platform's small records: get(name); set(name, value)
//   registry   listShops()
//   auditLog   ready(shopId)
//   shopData   get(shopId, path); find(shopId, collection, { where, limit })
//   activity   optional: the activity log
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { PAUSABLE_KINDS, PLATFORM_EMAILS, SECTIONS, TO_WORDS, emailEntry, previewEmail } from "../services/email/catalog.js";
import { LINE_KINDS, SUBJECT_KINDS, namesShop, readOwnWords, withOwnWords } from "../services/email/ownWords.js";
import { SHOP_EMAILS, SHOP_SECTIONS, SHOP_TO_WORDS, previewShopEmail, shopEmailChoices, shopEmailFor } from "../services/email/shopCatalog.js";

export const PAUSES_RECORD = "emailPauses";
export const WORDS_RECORD = "emailWords";
export const DAYS = 30;
const SHOPS_AT_ONCE = 4;
const LOG_READ = 5000;

const since = (now) => new Date(now.getTime() - DAYS * 86_400_000).toISOString();
const pausesOf = (record) => (record?.kinds && typeof record.kinds === "object" ? record.kinds : {});

/** From Colophon: each kind with its sends, failures and last send over 30 days, newest log first. */
export function summarizePlatformEmails({ entries = [], pauses = {}, words = {}, sending = false, now = new Date() }) {
  const counts = new Map();
  // Stopped: an email failed in the last day and nothing has gone out since (Today shows a line while it lasts).
  const dayAgo = new Date(now.getTime() - 86_400_000).toISOString();
  let lastFailedAt = null;
  let lastSentAt = null;
  let failedToday = 0;
  for (const e of entries) {
    if (e.test === true || (e.platform !== true && e.shopId)) continue;
    if (e.status === "failed" && e.at >= dayAgo) {
      failedToday += 1;
      if (!lastFailedAt || e.at > lastFailedAt) lastFailedAt = e.at;
    }
    if (e.status === "sent" && (!lastSentAt || e.at > lastSentAt)) lastSentAt = e.at;
    const c = counts.get(e.kind) ?? { sent: 0, failed: 0, lastAt: null };
    if (e.status === "sent") {
      c.sent += 1;
      if (!c.lastAt || e.at > c.lastAt) c.lastAt = e.at;
    } else if (e.status === "failed") c.failed += 1;
    counts.set(e.kind, c);
  }
  const emails = PLATFORM_EMAILS.map((e) => {
    const c = counts.get(e.kind) ?? { sent: 0, failed: 0, lastAt: null };
    return {
      kind: e.kind, name: e.name, section: e.section, when: e.when, to: e.to, toWords: TO_WORDS[e.to],
      pausable: e.pausable, french: e.french, paused: e.pausable && Boolean(pauses[e.kind]), pausedAt: pauses[e.kind]?.at ?? null,
      own: LINE_KINDS.has(e.kind) ? { subject: SUBJECT_KINDS.has(e.kind), shop: namesShop(e.kind), words: words[e.kind] ?? null } : null,
      sent: c.sent, failed: c.failed, lastAt: c.lastAt,
    };
  });
  return {
    sending, days: DAYS, sections: SECTIONS.map(([id, words]) => ({ id, words })), emails,
    stopped: sending && failedToday > 0 && !(lastSentAt && lastSentAt > lastFailedAt) ? { failed: failedToday, since: lastFailedAt } : null,
    totals: {
      sent: emails.reduce((n, e) => n + e.sent, 0),
      failed: emails.reduce((n, e) => n + e.failed, 0),
      paused: emails.filter((e) => e.paused).length,
      kinds: emails.length,
    },
  };
}

/** From shops: each shop email with its sends over 30 days and how many shops turned it off or wrote their own words. */
export function summarizeShopEmails(shops = []) {
  const per = new Map(SHOP_EMAILS.map((e) => [e.id, { sent: 0, failed: 0, off: 0, own: 0 }]));
  let waiting = 0;
  const waitingShops = new Set();
  const ownShops = new Set();
  for (const shop of shops) {
    for (const id of shop.off ?? []) per.get(id).off += 1;
    for (const id of shop.own ?? []) {
      per.get(id).own += 1;
      ownShops.add(shop.shopId);
    }
    for (const entry of shop.log ?? []) {
      const id = shopEmailFor(entry.kind);
      if (!id) continue;
      if (entry.status === "sent") per.get(id).sent += 1;
      else if (entry.status === "failed") per.get(id).failed += 1;
    }
    if (shop.waiting) {
      waiting += shop.waiting;
      waitingShops.add(shop.shopId);
    }
  }
  const sentAll = shops.reduce((n, s) => n + (s.log ?? []).filter((e) => e.status === "sent").length, 0);
  const emails = SHOP_EMAILS.map((e) => ({
    id: e.id, name: e.name, section: e.section, when: e.when, to: e.to, toWords: SHOP_TO_WORDS[e.to],
    editable: Boolean(e.template || e.alert), wording: Boolean(e.template), offUntilOn: e.offUntilOn, subject: previewShopEmail(e.id)?.subject ?? null, ...per.get(e.id),
  }));
  return {
    days: DAYS, shops: shops.length, sections: SHOP_SECTIONS.map(([id, words]) => ({ id, words })), emails,
    totals: {
      sent: sentAll,
      waiting, waitingShops: waitingShops.size,
      own: emails.reduce((n, e) => n + e.own, 0), ownShops: ownShops.size,
      kinds: emails.length,
    },
  };
}

const liveShop = (row) => row && row.status === "live" && !row.closure;

export function createEmailsDesk({ admins, sentLog, email, sending = () => false, waiting = null, state, registry, auditLog, shopData, activity = null, now = () => new Date() }) {
  const pauses = async () => pausesOf(await state.get(PAUSES_RECORD).catch(() => null));
  const wordsKept = async () => pausesOf(await state.get(WORDS_RECORD).catch(() => null));
  const own = (words, language) => (parts) => withOwnWords(parts, words, { french: language === "fr", pressName: "Moth Press" });

  return {
    /** Whether the email service should skip this friendly extra (passed to createEmailService as `paused`). */
    async isPaused(kind) {
      return PAUSABLE_KINDS.has(kind) && Boolean((await pauses())[kind]);
    },

    /** What the owner wrote for this email, or null (passed to createEmailService as `ownWords`). */
    async ownWords(kind) {
      return LINE_KINDS.has(kind) ? (await wordsKept())[kind] ?? null : null;
    },

    /** Emails › From Colophon. */
    async platform(claims) {
      adminOf(claims, admins, now().getTime());
      const entries = sentLog?.listSince ? await sentLog.listSince(since(now())) : [];
      const page = summarizePlatformEmails({ entries, pauses: await pauses(), words: await wordsKept(), sending: Boolean(await sending()), now: now() });
      // Each email's subject in its sample words, so the list reads like an inbox.
      for (const row of page.emails) row.subject = previewEmail(row.kind, { settings: email.settings, own: own(row.own?.words, "en") }).subject;
      const line = waiting ? await waiting.list().catch(() => []) : [];
      page.waiting = line.length;
      page.held = line.filter((one) => one.status === "held").length;
      return page;
    },

    /** One Colophon email drawn with its sample words and the owner's own, or with `words` still being typed. */
    async preview(claims, { kind, language = "en", words } = {}) {
      adminOf(claims, admins, now().getTime());
      const entry = emailEntry(kind);
      if (!entry) throw new ControlError(404, "There's no email by that name.");
      let mine = words === undefined ? (await wordsKept())[kind] : null;
      if (words) {
        const typed = readOwnWords(kind, words);
        if (typed.problem) throw new ControlError(400, typed.problem);
        mine = typed.words;
      }
      const drawn = language === "fr" && entry.french ? "fr" : "en";
      const mail = previewEmail(kind, { settings: email.settings, language: drawn, own: own(mine, drawn) });
      return { kind, language: drawn, subject: mail.subject, html: mail.html, text: mail.text };
    },

    /** Sends one Colophon email with its sample words to the admin who asked, marked [Test]. */
    async test(claims, { kind, language = "en" } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const entry = emailEntry(kind);
      if (!entry) throw new ControlError(404, "There's no email by that name.");
      if (!(await sending())) throw new ControlError(409, "Colophon's emails aren't going out yet. Switch them on first, under Behind the scenes › Set up › Email.");
      const at = now().toISOString();
      await email.sendPlatform({
        kind, to: by, test: true, language: language === "fr" && entry.french ? "fr" : "en",
        idempotencyKey: `test/${kind}/${by}/${at}`, data: { pressName: "Moth Press", ...entry.sample },
      });
      return { sentTo: by };
    },

    /** Keeps the owner's own words for one email; every box empty puts the usual words back. */
    async saveWords(claims, { kind, words } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const entry = emailEntry(kind);
      if (!entry) throw new ControlError(404, "There's no email by that name.");
      const typed = readOwnWords(kind, words ?? {});
      if (typed.problem) throw new ControlError(400, typed.problem);
      // Read plainly: a record that can't be read must not be written over with this one email's words.
      const kinds = { ...pausesOf(await state.get(WORDS_RECORD)) };
      const at = now().toISOString();
      const had = Boolean(kinds[kind]);
      if (typed.words) kinds[kind] = { ...typed.words, at, by };
      else delete kinds[kind];
      if (!typed.words && !had) return { kind, words: null };
      await state.set(WORDS_RECORD, { kinds, updatedAt: at, by });
      if (activity) await activity.record(activityEntry({ at, by, what: typed.words ? "email-words" : "email-words-usual", detail: { kind, name: entry.name } }));
      return { kind, words: kinds[kind] ?? null };
    },

    /** Pauses or restarts one friendly extra. Anything else always sends. */
    async pause(claims, { kind, paused } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!PAUSABLE_KINDS.has(kind)) throw new ControlError(400, "Only tips, check-ins and the weekly summary can be paused.");
      // Read plainly: a record that can't be read must not be written over, or everything else paused would start again.
      const kinds = { ...pausesOf(await state.get(PAUSES_RECORD)) };
      const at = now().toISOString();
      if (paused === true) kinds[kind] = { at, by };
      else delete kinds[kind];
      await state.set(PAUSES_RECORD, { kinds, updatedAt: at, by });
      if (activity) await activity.record(activityEntry({ at, by, what: paused === true ? "email-paused" : "email-resumed", detail: { kind, name: emailEntry(kind)?.name ?? null } }));
      return { kind, paused: paused === true };
    },

    /** Emails › From shops: counts only. */
    async shops(claims) {
      adminOf(claims, admins, now().getTime());
      const from = since(now());
      const rows = (await registry.listShops()).filter(liveShop);
      const shops = [];
      const unread = [];
      await eachInTurn(rows, SHOPS_AT_ONCE, async (row) => {
        try {
          if (auditLog?.ready && !(await auditLog.ready(row.shopId))) return;
          const [notifications, log, waiting] = await Promise.all([
            shopData.get(row.shopId, "settings/notifications"),
            shopData.find(row.shopId, "emailLog", { where: [["at", ">=", from]], limit: LOG_READ }),
            shopData.find(row.shopId, "emailOutbox", { where: [["status", "==", "pending"]], limit: 500 }),
          ]);
          shops.push({
            shopId: row.shopId, ...shopEmailChoices(notifications),
            log: log.map(({ data }) => ({ kind: data?.kind ?? null, status: data?.status ?? null })),
            waiting: waiting.length,
          });
        } catch {
          unread.push({ shopId: row.shopId, pressName: row.pressName ?? row.shopId });
        }
      });
      return { ...summarizeShopEmails(shops), unread };
    },

    /** One shop email in the shop's default words, filled with sample words (only emails shops can edit have them). */
    async shopPreview(claims, { id } = {}) {
      adminOf(claims, admins, now().getTime());
      const entry = SHOP_EMAILS.find((e) => e.id === id);
      if (!entry) throw new ControlError(404, "There's no shop email by that name.");
      return { id, preview: previewShopEmail(id) };
    },
  };
}

//   GET  /api/control/emails                 From Colophon
//   POST /api/control/emails/preview         { kind, language }
//   POST /api/control/emails/test            { kind, language }  sends to the signed-in admin, marked [Test]
//   POST /api/control/emails/pause           { kind, paused }    friendly extras only
//   POST /api/control/emails/words           { kind, words }     the owner's own words; all empty puts the usual ones back
//   GET  /api/control/emails/shops           From shops
//   POST /api/control/emails/shop-preview    { id }
export function emailsDeskRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/emails": (claims) => desk.platform(claims),
    "POST /api/control/emails/preview": (claims, request) => desk.preview(claims, body(request)),
    "POST /api/control/emails/test": (claims, request) => desk.test(claims, body(request)),
    "POST /api/control/emails/pause": (claims, request) => desk.pause(claims, body(request)),
    "POST /api/control/emails/words": (claims, request) => desk.saveWords(claims, body(request)),
    "GET /api/control/emails/shops": (claims) => desk.shops(claims),
    "POST /api/control/emails/shop-preview": (claims, request) => desk.shopPreview(claims, body(request)),
  };
}
