// The platform's email service (code plan 2.3). It sends two kinds of email through Google (gmail.js), from the
// platform's one Google Workspace mailbox (settings.senderEmail, notifications@ the platform domain):
//
// - For a shop (`send`): the press's name on the From line and the press's own address as reply-to, so a customer's
//   reply reaches the press, never the platform. Used by the shop maker (the owner's welcome) and by shops that have not
//   connected their own Gmail: a shop with Gmail connected sends its own receipts and notices from its own address and
//   never comes here (apps/shop/functions/email, platform mode).
// - For the platform itself (`sendPlatform`): billing, sign-up and invites, signed with the product's name, replies to
//   settings.supportEmail.
//
// There is no sending key: with GMAIL_SENDING=on, the server's own Google account signs in as the mailbox through
// the mail account (GMAIL_ACCOUNT, default platform-mail@<project>), which the Workspace admin allows to send as it.
//
// Every email has an idempotency key. The sent log remembers each one, so a retry (a setup step re-run, a webhook sent
// twice) never sends a second copy. Gmail has no key memory of its own.
//
// Clients passed in:
//   registry   getShop(shopId) -> { pressName, ownerEmail, replyTo?, status } | null   (setup/fakes.js has the shape)
//   sentLog    get(key) -> entry | null; put(key, entry); findSent(shopId, kind) -> entry | null;
//              countSince(shopId, isoTime) -> number of sent emails (the shop door's daily limit, http.js)
//   fetch      the network (tests pass a fake)
//   reputation optional: isPaused(shopId) (reputation.js). A paused shop's newsletter-stream emails are refused;
//              its orders-stream emails (receipts, notices) always go.
//   bulkPaused optional: async () => whether the control room's "Bulk emails" emergency switch is on
//              (services/featureRollout.js). While it is, every newsletter-stream email is held (refused as retryable,
//              so the shop's outbox sends it once resumed); orders-stream emails always go.
//   paused     optional: async (kind) => whether the control room paused this friendly extra (catalog.js PAUSABLE_KINDS,
//              Emails › From Colophon). A paused one is skipped quietly; money, sign-in, safety and terms emails always go.
//   mailingAddress optional: () => the mailing address typed in the control room (letters.js), used until the platform's
//              own setting has one
//   outbox     optional: emails that couldn't go out, kept until they can (waiting.js)
//   sending    optional: async () => whether sending is on (switch.js: the control room's own switch); without it,
//              GMAIL_SENDING alone decides
//   shopStart  optional: (shopId) -> the shop's own firstWeek/start record (clients/shop.js shopData), where the shop's
//              admin keeps a later Settings answer to "What do you sell?" (`sells`)
//
// Streams (streams.js, plan 8.3): every email is tagged with its stream, "orders" or "newsletter".
//
// The press's own Gmail (plan 6.20, switched on by Julian): with `gmailSend` passed in and the registry's
// `gmailSender.on`, the shop's emails go from the press's Gmail through the Google link; if Gmail refuses one, it goes
// the usual way instead, so nothing is lost.
import { EMAIL_OFF, platformSettings } from "../settings.js";
import { sellsBooks, sellsOf, wordsFor } from "../../shared/sells/sells.js";
import { goodsWordsFr } from "./templatesFrPress.js";
import { gmailClient } from "./gmail.js";
import { metadataToken } from "../../server/metadata.js";
import { COMMERCIAL_KINDS, TEMPLATES, customProblems, withIdentity } from "./templates.js";
import { TEMPLATES_FR, bilingual, shopMailLanguage } from "./templatesFr.js";
import { streamOf } from "./streams.js";
import { NO_COPY, PAUSABLE_KINDS } from "./catalog.js";
import { LINE_KINDS, withOwnWords } from "./ownWords.js";
import { NewsletterPausedError } from "./reputation.js";
import { KEPT_DAYS, PER_RUN, againAt, goesUntil, waits } from "./waiting.js";

const EMAIL = /^[^@\s<>"',;]+@[^@\s<>"',;]+\.[^@\s<>"',;]+$/;
const KIND = /^[a-z][a-z0-9-]{1,40}$/;

/** A display name safe inside "Name" <address>: no quotes, angle brackets, backslashes or line breaks. */
export function cleanName(name) {
  return String(name ?? "").replace(/[\r\n"<>\\]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** The From line: the press's (or the product's) name on the platform's address. */
export const fromLine = (name, address) => `"${cleanName(name) || "Shop"}" <${address}>`;

/** Tags (kind, shop, stream) travel in one email header: letters, digits, underscores and dashes only. */
const tag = (name, value) => ({ name, value: String(value).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 256) });

/**
 * The email service. `env` holds GMAIL_SENDING and the platform settings (services/settings.js); nothing is sent
 * until GMAIL_SENDING is "on". `token` is the server's own Google token (default: Cloud Run's, server/metadata.js).
 */
/**
 * A platform template's words in `language` (templatesFr.js mailLanguage): its French twin, French then English, or
 * English (a kind with no twin). What sendPlatform sends, and what the control room shows as a shop's sample email.
 */
/** The email or the shop's own record is wrong, so trying again can't help (http.js answers "don't retry"). */
export class BadEmailError extends Error {}

/** The "Bulk emails" emergency switch is on: the email waits and is tried again later. */
export class BulkEmailHeldError extends Error {
  constructor() {
    super("Bulk emails are paused for a moment across Colophon. This one waits and goes out once they resume. Receipts and order emails still go.");
    this.code = "bulk-email-held";
    this.retryable = true;
  }
}

export function platformWords(kind, data, context, language) {
  const twin = ["fr", "fr+en"].includes(language) ? TEMPLATES_FR[kind] : null;
  // `context.own`: the subject and line the platform's owner wrote for this kind (ownWords.js), each in its language.
  const own = (parts, french) => (context.own ? withOwnWords(parts, context.own, { french, pressName: context.pressName }) : parts);
  const english = () => own(TEMPLATES[kind](data, context), false);
  if (!twin) return english();
  const french = own(twin(data, context), true);
  return language === "fr" ? french : bilingual(french, english());
}

export { NO_COPY };
export const MAX_COPY = 8000;

export function createEmailService({ env = process.env, fetch = globalThis.fetch, token = null, registry, sentLog, outbox = null, reputation = null, bulkPaused = null, paused = null, ownWords = null, gmailSend = null, shopStart = null, mailingAddress = null, sending = () => hasEmailSending(env), now = () => new Date(), sleep } = {}) {
  if (!registry?.getShop) throw new Error("The email service needs the shop registry");
  if (!sentLog?.get || !sentLog?.put || !sentLog?.findSent) throw new Error("The email service needs its sent log");
  const settings = platformSettings(env);
  let client;
  const mailer = async () => {
    if (!(await sending())) throw new Error(EMAIL_OFF);
    return (client ??= gmailClient({ fetch, token: token ?? metadataToken({ fetch }), account: mailAccount(env), mailbox: settings.senderEmail, ...(sleep ? { sleep } : {}) }));
  };

  /**
   * The language of the platform's emails for a shop (templatesFr.js mailLanguage): its billing row's choice and
   * province (mirrored on the registry), else the language it signed up in. A registry that can't be read means English.
   */
  const shopLanguage = shopMailLanguage;

  const inLanguage = platformWords;

  /** The owner's own words for this kind, or null. Words that can't be read never hold an email up: it goes as usual. */
  const ownFor = async (kind) => (ownWords && LINE_KINDS.has(kind) ? (await Promise.resolve().then(() => ownWords(kind)).catch(() => null)) ?? null : null);

  const compose = (message, context, language = "en") => {
    // A shop's own email (through the shop door) always carries its own words, even if its kind shares a template's name.
    const template = message.custom ? null : TEMPLATES[message.kind];
    if (template) return inLanguage(message.kind, message.data ?? message, context, language);
    const problems = customProblems(message);
    if (problems.length) throw new BadEmailError(`The email can't be sent: ${problems.join("; ")}`);
    return { subject: message.subject.trim(), text: message.text, html: message.html };
  };

  /**
   * What a platform email said, kept on its sent-log entry so the control room can show it (the shop record's Emails).
   * Emails that carry a way in (a sign-in link or code, an invitation, a download link) keep only their subject.
   */
  const copyOf = (kind, parts) => ({
    subject: String(parts?.subject ?? "").slice(0, 300),
    ...(NO_COPY.has(kind) ? { copy: "withheld" } : { text: String(parts?.text ?? "").slice(0, MAX_COPY) }),
  });

  const deliver = async ({ shopId, kind, stream = "orders", to, idempotencyKey, from, replyTo, parts, platform = false, test = false, inLine = false }) => {
    const done = await sentLog.get(idempotencyKey);
    if (done?.status === "sent") return { id: done.id, alreadySent: true };
    const at = now().toISOString();
    try {
      const { id } = await (await mailer()).send({
        from, to, replyTo, idempotencyKey, ...parts,
        tags: [tag("kind", kind), ...(shopId ? [tag("shop", shopId)] : []), tag("stream", stream)],
      });
      await sentLog.put(idempotencyKey, { shopId, kind, stream, to, id, status: "sent", at, ...(platform ? { platform: true, ...copyOf(kind, parts) } : {}), ...(test ? { test: true } : {}) });
      return { id, alreadySent: false };
    } catch (error) {
      const retryable = error.retryable !== false;
      await sentLog.put(idempotencyKey, { shopId, kind, stream, to, status: "failed", error: error.message, retryable, at, ...(platform ? { platform: true, ...copyOf(kind, parts) } : {}), ...(test ? { test: true } : {}) });
      // Kept when the email itself is fine: Google was busy, or sending isn't set up or allowed yet (gmail.js `setup`).
      if ((retryable || error.setup === true) && platform && !test && !inLine && outbox && waits(kind)) {
        await outbox.put(idempotencyKey, { id: idempotencyKey, shopId, kind, stream, to, from, replyTo, parts, since: at, tries: 0, nextAt: againAt(0, now().getTime()), status: "waiting", lastError: error.message })
          .catch((failure) => console.error(`the ${kind} email couldn't be kept:`, failure?.message ?? failure));
      }
      throw error;
    }
  };

  /** One a person decides about. It leaves by itself after a month (never within a week of being put aside). */
  const heldItem = (item) => ({ ...item, status: "held", nextAt: item.status === "held" ? item.nextAt : new Date(Math.max(Date.parse(item.since) + KEPT_DAYS * 86_400_000, now().getTime() + 7 * 86_400_000)).toISOString() });

  async function sendWaiting(item, { asked = false } = {}) {
    try {
      await deliver({ shopId: item.shopId, kind: item.kind, stream: item.stream, to: item.to, idempotencyKey: item.id, from: item.from, replyTo: item.replyTo, parts: item.parts, platform: true, inLine: true });
      await outbox.remove(item.id);
      return { sent: true };
    } catch (error) {
      const tries = (item.tries ?? 0) + 1;
      const next = { ...item, tries, lastError: error?.message ?? String(error) };
      // The email itself was refused (an address that isn't one): trying again can't help, so a person decides.
      const refused = error?.retryable === false && error?.setup !== true;
      if (refused || item.status === "held") await outbox.put(item.id, heldItem(next));
      else await outbox.put(item.id, { ...next, nextAt: againAt(asked ? 0 : tries, now().getTime()) });
      return { sent: false, held: refused, stop: !refused, error };
    }
  }

  const checkCommon = ({ kind, to, idempotencyKey }) => {
    if (!KIND.test(kind ?? "")) throw new BadEmailError("The email has no kind");
    if (typeof to !== "string" || !EMAIL.test(to.trim())) throw new BadEmailError("The email must go to one email address");
    if (typeof idempotencyKey !== "string" || !idempotencyKey || idempotencyKey.length > 256) throw new BadEmailError("The email needs an idempotency key");
  };

  return {
    settings,

    /** Has this shop's email of this kind been sent? (setup step 14 checks before it sends) */
    async wasSent(shopId, kind) {
      return Boolean(await sentLog.findSent(shopId, kind));
    },

    /**
     * Sends one email for a shop: `message` is { kind, to, idempotencyKey } plus the template's data (`data`, or the
     * fields themselves, as setup step 14 sends them), or { subject, text?, html? } for a kind with no template.
     * The press's name and reply-to come from the registry, never from the message, so one shop can't sign as another.
     */
    async send(shopId, message) {
      checkCommon(message);
      const shop = await registry.getShop(shopId);
      if (!shop) throw new BadEmailError(`The registry has no shop ${shopId}`);
      if (shop.status === "abandoned") throw new BadEmailError(`${shopId} is marked abandoned; its email is off`);
      const stream = streamOf(message.kind);
      if (stream === "newsletter" && bulkPaused && (await bulkPaused())) throw new BulkEmailHeldError();
      if (stream === "newsletter" && reputation && (await reputation.isPaused(shopId))) throw new NewsletterPausedError(shopId);
      const replyTo = (shop.replyTo || shop.ownerEmail || "").trim().toLowerCase();
      if (!EMAIL.test(replyTo)) throw new BadEmailError(`${shopId} has no reply-to address in the registry`);
      // The platform's own words (the welcome email, say) in the shop's language; the shop's own words as written.
      const parts = compose(message, { settings, pressName: cleanName(shop.pressName) || shopId, own: message.custom ? null : await ownFor(message.kind) }, shopLanguage(shop));
      if (gmailSend && shop.gmailSender?.on === true) {
        const done = await sentLog.get(message.idempotencyKey);
        if (done?.status === "sent") return { id: done.id, alreadySent: true };
        try {
          const { id } = await gmailSend(shopId, { to: message.to.trim(), replyTo, ...parts });
          await sentLog.put(message.idempotencyKey, { shopId, kind: message.kind, stream, to: message.to.trim(), id, via: "gmail", status: "sent", at: now().toISOString() });
          return { id, alreadySent: false };
        } catch (error) {
          console.error(`Gmail sending for ${shopId} failed; sending the usual way:`, error?.message || error);
        }
      }
      return deliver({
        shopId, kind: message.kind, stream, to: message.to.trim(), idempotencyKey: message.idempotencyKey,
        from: fromLine(shop.pressName || shopId, settings.senderEmail), replyTo, parts,
      });
    },

    /**
     * Sends one of the platform's own emails (billing, sign-up, invites), signed with the product's name. `language`
     * (templatesFr.js mailLanguage): "fr" sends a kind's French twin, "fr+en" the French then the English; a kind
     * with no French twin goes in English. With no `language`, a message for a shop takes the shop's own.
     */
    async sendPlatform(message) {
      checkCommon(message);
      if (!TEMPLATES[message.kind]) throw new Error(`There is no platform email called ${message.kind}`);
      // A friendly extra the control room paused (Emails › From Colophon) is skipped, not failed: nothing to try again.
      if (!message.test && paused && PAUSABLE_KINDS.has(message.kind) && (await Promise.resolve().then(() => paused(message.kind)).catch(() => false))) {
        return { id: null, alreadySent: false, paused: true };
      }
      const written = settings.mailingAddress || !mailingAddress ? null : await Promise.resolve().then(mailingAddress).catch(() => null);
      const signed = written ? { ...settings, mailingAddress: written } : settings;
      if (COMMERCIAL_KINDS.has(message.kind) && !signed.mailingAddress) {
        throw new Error(`PLATFORM_MAILING_ADDRESS is needed before ${settings.platformName} sends a ${message.kind} email: the law asks for a mailing address in commercial emails`);
      }
      // `w`: the platform's words about the shop in the words of what it sells (shared/sells), for a shop's own email.
      // The shop's own Settings answer comes first (its `firstWeek/start.sells`, read through `shopStart`), so a shop that
      // changed What you sell after signing up is written to in its new words; then the profile's sign-up answer. A books
      // shop, or one whose records can't be read, keeps every word.
      const quietly = (read) => Promise.resolve().then(read).catch(() => null);
      const sells = message.shopId
        ? sellsOf(shopStart ? await quietly(() => shopStart(message.shopId)) : null, await quietly(() => registry.getProfile?.(message.shopId)))
        : null;
      const words = { settings: signed, pressName: message.data?.pressName ?? "", own: await ownFor(message.kind), w: wordsFor(sells), wFr: sellsBooks(sells) ? (text) => text : goodsWordsFr };
      // No language given: the shop's own (its billing row's language and province, mirrored on the registry).
      let language = message.language;
      if (language === undefined && message.shopId && TEMPLATES_FR[message.kind]) language = shopLanguage(await registry.getShop(message.shopId).catch(() => null));
      const body = inLanguage(message.kind, message.data ?? {}, words, language);
      const parts = withIdentity(body, signed);
      // A test from the control room (Emails › Send a test to me): the real email with sample words, marked as a test.
      if (message.test === true) parts.subject = `[Test] ${parts.subject}`;
      return deliver({
        shopId: message.shopId ?? null, kind: message.kind, to: message.to.trim(), idempotencyKey: message.idempotencyKey,
        from: fromLine(settings.platformName, settings.senderEmail), replyTo: settings.supportEmail, parts, platform: true, test: message.test === true,
      });
    },

    /**
     * Sends what waits and is due (waiting.js), at most `limit`. One past its time waits for a person instead. Stops at
     * Google's first "slow down" or a refusal of the whole mailbox: the rest would only hear the same.
     */
    async drainOutbox(limit = PER_RUN) {
      const counts = { sent: 0, retry: 0, held: 0, gone: 0 };
      if (!outbox || !(await sending())) return counts;
      for (const item of await outbox.listDue(now().toISOString(), limit)) {
        if (item.status !== "waiting") {
          counts.gone += 1;
          await outbox.remove(item.id);
          continue;
        }
        if (goesUntil(item.kind, item.since) <= now().toISOString()) {
          await outbox.put(item.id, heldItem(item));
          counts.held += 1;
          continue;
        }
        const answer = await sendWaiting(item);
        counts[answer.sent ? "sent" : answer.held ? "held" : "retry"] += 1;
        if (answer.stop) break;
      }
      return counts;
    },

    /** Sends one that waits, now, because a person asked. Throws what Google said when it doesn't go. */
    async sendWaitingNow(id) {
      const item = await outbox?.get(id);
      if (!item) return { gone: true };
      const answer = await sendWaiting(item, { asked: true });
      if (!answer.sent) throw answer.error;
      return { sent: true };
    },
  };
}

/** Whether this environment sends email through Google (the shop maker's welcome email waits without it). */
export const hasEmailSending = (env = {}) => String(env.GMAIL_SENDING ?? "").trim().toLowerCase() === "on";

/** The service account allowed to send as the mailbox: GMAIL_ACCOUNT, else platform-mail@<platform project>. */
export const MAIL_ACCOUNT_NAME = "platform-mail";
export function mailAccount(env = {}) {
  const named = String(env.GMAIL_ACCOUNT ?? "").trim();
  if (named) return named;
  const project = String(env.PLATFORM_PROJECT ?? "").trim();
  return project ? `${MAIL_ACCOUNT_NAME}@${project}.iam.gserviceaccount.com` : "";
}

/** The Launch page's email line: a setting, not a secret (there is no sending key). */
export const EMAIL_SETTING = Object.freeze({ env: "GMAIL_SENDING", value: "on" });
