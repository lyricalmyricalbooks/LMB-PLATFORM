// The platform's own emails in the walkthrough (sign-in links, waitlist invites, trial and billing notices, support
// answers): written by the real email service (services/email) from its real templates, then dropped in a practice
// inbox instead of reaching an email sender. The walkthrough shows that inbox at /inbox. Nothing leaves the computer.
import { practiceEmailService } from "../services/email/fakes.js";
import { fakePlatformEmail } from "../services/billing/fakes.js";
import { createPracticeInbox } from "../demo/practiceMail.js";
import { NO_COPY } from "../services/email/catalog.js";

/**
 * `{ sent, list, sendPlatform, inbox }`: records each email as the billing fake does (one per idempotency key, which
 * the tests read through `list`), and sends it through the real email service into `inbox`. A template that can't be
 * written (a kind with no template) is only recorded, and `log` says so.
 */
export function practicePlatformEmail({ env = {}, registry, inbox = createPracticeInbox(), log = () => {}, ownWords = null, waiting = null, now = () => new Date() }) {
  const recorded = fakePlatformEmail();
  // The control room's sent log for these (control-room/shopEmails.js and the timeline): one line per email, like the
  // real email service's `emailSent` entries marked `platform`.
  const sentLog = new Map();
  // The words of the email just written, kept with its line like the real log.
  let said = {};
  // A made-up mailing address, so the walkthrough's launch emails write the way the real ones will (plan 15.8).
  const real = practiceEmailService({ env: { PLATFORM_MAILING_ADDRESS: "1 Practice Street, Practiceville (practice only, not a real address)", ...env }, registry, ownWords, deliver: async (body) => { said = { subject: body.subject, text: body.text }; return { id: inbox.send(body).id }; } });
  return {
    sent: recorded.sent,
    list: recorded.list,
    inbox,
    settings: real.settings,
    async sendPlatform(message) {
      await recorded.sendPlatform(message);
      said = {};
      const key = message?.idempotencyKey ?? `${message?.kind}-${sentLog.size}`;
      try {
        await real.sendPlatform(message);
        if (!sentLog.has(key)) sentLog.set(key, { shopId: message?.shopId ?? null, kind: message?.kind, status: "sent", to: message?.to, at: now().toISOString(), platform: true, ...(NO_COPY.has(message?.kind) ? { subject: said.subject?.replace(/\b\d{6}\b/g, "••••••"), copy: "withheld" } : said), ...(message?.test === true ? { test: true } : {}) });
      } catch (error) {
        if (!sentLog.has(key)) sentLog.set(key, { shopId: message?.shopId ?? null, kind: message?.kind, status: "failed", error: String(error?.message ?? error), at: now().toISOString(), platform: true });
        log(`practice inbox: couldn't write the ${message?.kind} email (${error?.message ?? error})`);
      }
    },
    /** One that waited, sent because a person asked (control-room/emailSetup.js). */
    async sendWaitingNow(id) {
      const item = await waiting?.get(id);
      if (!item) return { gone: true };
      inbox.send({ from: "Colophon", to: [item.to], ...item.parts });
      await waiting.remove(id);
      return { sent: true };
    },
    /** The same, for the line's own keeping (services/email/index.js). */
    async moveWaiting(from, to = null) {
      const theirs = (await waiting?.list() ?? []).filter((item) => item.to === from);
      for (const item of theirs) await (to ? waiting.put(item.id, { ...item, to }) : waiting.remove(item.id));
      return theirs.length;
    },
    async dropWaiting(start) {
      for (const item of await waiting?.list() ?? []) if (item.id.startsWith(start)) await waiting.remove(item.id);
    },
    async sendAgain(key, entry) {
      const again = `again/${key}/${now().toISOString().slice(0, 13)}`;
      if (sentLog.has(again)) return { alreadySent: true };
      inbox.send({ from: "Colophon", to: [entry.to], subject: entry.subject, text: entry.text });
      sentLog.set(again, { ...entry, key: undefined, at: now().toISOString() });
      return { alreadySent: false };
    },
    /** The emails about one shop, newest first, as the email service's sent log answers. */
    emailLog: {
      get: async (key) => (sentLog.has(key) ? { ...sentLog.get(key), to: sentLog.get(key).to ?? recorded.sent.get(key)?.to } : null),
      remove: async (key) => void sentLog.delete(key),
      listByAddress: async (to, { limit = 50 } = {}) => [...sentLog.entries()].filter(([, e]) => e.to === to).map(([key, e]) => ({ ...e, key })).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit),
      // Every email since a time (control-room/emailsDesk.js, the Emails page).
      listSince: async (since) => [...sentLog.values()].filter((e) => e.at >= since).map((e) => ({ ...e })),
      listForShop: async (shopId, { limit = 200 } = {}) => [...sentLog.values()].filter((e) => e.shopId === shopId)
        .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, limit).map((e) => ({ ...e })),
    },
  };
}
