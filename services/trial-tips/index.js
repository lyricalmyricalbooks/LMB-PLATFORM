// Trial emails tied to the setup guide (code plan 6.10). Days 0 (the welcome, setup step 14), 11 (trial-ending) and 14
// (card-needed) are sent elsewhere; this daily sweep adds days 2, 4, 7, 21 and 60. Each one is a tip for the next step
// of the shop's setup guide (Overview › Set up your shop, apps/shop/src/app/admin/firstWeek.ts) the owner hasn't done,
// read from the progress the shop's admin saves in `firstWeek/start` (`progress { steps, done, at }`):
//
// - a step already done is never the tip, and no step is the tip twice;
// - at most one tip every two days, and one per tip day (a missed run sends it the next day, never two at once);
// - nothing once every step is done, for a closed or abandoned shop, or for the test shop;
// - tips can be turned off (the email's own link, `turnOff`); the billing emails can't, since services/billing sends
//   them and never asks this module.
// - Get started nudges (plan 17.14, startNudges.js) ride the same sweep on days 1 to 10 while the shop isn't open, one a
//   day at most. The setting START_NUDGES decides: `instead` (the default since the sign-up plan's move 5: sent in
//   place of that day's tip, so never two emails in a day), `beside` (sent with it) or `hold` (none, the sweep as before).
//
// Every tip is recorded in the sweep's own store (so a re-run sends nothing new), in the registry (an event) and in the
// shop's audit log. Words are plain and name no rival; the email itself is the "trial-tip" template in services/email.
//
// Clients (all injected; tests use fakes.js):
//   registry  listShops() -> rows; getProfile(shopId) -> { siteUrl, apps } ; recordEvent(shopId, entry)
//   auditLog  ready(shopId), write(shopId, id, entry)
//   guide     read(shopId) -> firstWeek/start | null   (the shop's own database, clients/shop.js shopData.get)
//   email     sendPlatform({ kind, to, idempotencyKey, shopId, data })
//   store     get(shopId) -> { sent: { [day]: { step, at } }, lastAt, off } | null; set(shopId, row)
//   settings  platformSettings(env) (services/settings.js): platformName, platformUrl, trialDays
import { createHmac, timingSafeEqual } from "node:crypto";
import { NEW_START_WORDS, START_NUDGE_WORDS, newStartSubject, nudgeDayOf, nudgeSubject, startNudgeDue } from "./startNudges.js";
import { sellsBooks, sellsOf, sellsServices, wordsFor } from "../../shared/sells/sells.js";

export const TIP_DAYS = Object.freeze([2, 4, 7, 21, 60]);
const DAY = 86_400_000;
const GAP_DAYS = 2;

/** The tip for each step of the shop's setup guide (its `StepId`s): a subject, two short paragraphs and a button. */
export const TIPS = Object.freeze({
  logo: { subject: "Put your logo on your shop", paragraphs: ["Your logo sits in your shop's header, on your emails and in the picture people see when they share your shop.", "Open Design and add it. A square or wide picture works best."], action: "Add your logo", hash: "designer" },
  look: { subject: "Make your shop look like your press", paragraphs: ["Your look is waiting in Design. Change the colours and type until it feels like yours, then press Publish so shoppers see it.", "Every look keeps your words, books and pages, so you can try a few."], action: "Open Design", hash: "designer" },
  "add-services": { subject: "Add your first service", paragraphs: ["A name, how long it takes and a price are enough. Clients choose from your services when they book.", "Your website stays private while you work, so nobody sees a half-finished list."], action: "Open your calendar", hash: "bookings" },
  hours: { subject: "Set your opening hours", paragraphs: ["Clients are only offered times inside your hours, so set the days and times you work.", "You can block a day off at any time, and bookings already made stay as they are."], action: "Open your calendar", hash: "bookings" },
  "booking-page": { subject: "Turn Bookings on", paragraphs: ["The switch at the top of your calendar puts Book a time on your website.", "From then on clients book themselves in, and each booking lands in your calendar with an email to you both."], action: "Open your calendar", hash: "bookings" },
  "add-books": { subject: "Add your first book", paragraphs: ["A title, a price and a photo are enough to start. You can fill in the rest later.", "Your shop stays private while you work, so nobody sees a half-finished book."], action: "Add a book", hash: "catalog" },
  "bring-books": { subject: "Bring your books over from your old shop", paragraphs: ["Export your products from your old shop and choose that file in Books › Import spreadsheet. Photos, prices and editions come over as drafts.", "Old links keep working, so shoppers who bookmarked a book still find it."], action: "Open Books", hash: "catalog" },
  "import-spreadsheet": { subject: "Bring in your spreadsheet of books", paragraphs: ["Choose your spreadsheet of books in Books › Import spreadsheet: Excel or CSV both work.", "You see every book before anything is saved, and each one arrives as a draft."], action: "Open Books", hash: "catalog" },
  shipping: { subject: "Set your shipping prices", paragraphs: ["Shoppers see the price of delivery before they pay. Start from the ready-made profile and check its prices.", "You can add free shipping over an amount, or local pickup, at any time."], action: "Open Shipping", hash: "settings/shipping" },
  taxes: { subject: "Set up sales tax", paragraphs: ["Answer a few questions in Settings › Sales tax and we fill in the right rates for you. Checkout adds them from then on.", "Not registered yet? Answer Not yet, and change your answers when you are."], action: "Open Sales tax", hash: "settings/taxes" },
  policies: { subject: "Add your store policies", paragraphs: ["Shoppers read your shipping, returns, privacy and terms pages before they buy, and the law asks for them. Your shop opens once all four have words.", "Each one has a Start from our wording button in Settings › Your shop › Policies, so it takes a few minutes."], action: "Open Policies", hash: "settings/general/policies" },
  payments: { subject: "Get paid for your books", paragraphs: ["Tell the card company where to send your money. Their own secure page asks for your bank details, and you come straight back.", "It takes about five minutes, and sales go straight to your bank."], action: "Open Payments", hash: "settings/payments" },
  address: { subject: "Choose your web address", paragraphs: ["Your shop already has a free web address. If you own a name, you can connect it in Settings › Your shop › Web address.", "Happy with the free one? Keep it with one press from Home."], action: "Open Web address", hash: "settings/general/address" },
  practice: { subject: "Try a practice order", paragraphs: ["While your shop is private, press Try a practice order in Payments and buy a book with the practice card. No money moves.", "You see your order, the customer's email and a refund, just as a shopper's order will go."], action: "Open Payments", hash: "settings/payments" },
  open: { subject: "Your shop is ready to open", paragraphs: ["When you're ready, press Open my shop on Home. We check that everything needed to sell is in place first.", "You can close it again at any time from the Shop open menu at the top."], action: "Open Home", hash: "overview" },
  google: { subject: "Show up on Google", paragraphs: ["One Google sign-in puts your books in Google search, Google Shopping and Maps, and counts your visits.", "Open Settings › Google and press Connect Google. Google asks you to say yes, and you come straight back."], action: "Open Google", hash: "settings/google" },
  channels: { subject: "Sell on social media", paragraphs: ["Connect Instagram, Facebook, Pinterest or TikTok in Channels, so people can buy from your posts.", "Then post a product from Social posts, now or at a time you choose."], action: "Open Channels", hash: "channels" },
  tell: { subject: "Tell people your shop is open", paragraphs: ["Share your shop's address where people already know you: a post, a note to your mailing list, the link in your bio.", "Home › Grow your shop has buttons that copy the link or start the email for you."], action: "Open Home", hash: "overview" },
  "first-order": { subject: "Send your first order", paragraphs: ["When an order comes in, open it from Orders, pack it and mark it sent.", "Your customer gets an email to say it's on its way, with tracking if you add it."], action: "Open Orders", hash: "orders" },
  more: { subject: "Add a few more books", paragraphs: ["Shops with a few more things to look at sell more. Add what you have, a few at a time.", "Each one can start as a draft, so nothing shows until you're happy with it."], action: "Add a book", hash: "catalog" },
  switch: { subject: "Moving over from your old shop", paragraphs: ["Before you point your web address here, open Settings › General and press Check your old links. Every page of your old shop is tried here, and any that would show page not found gets a new home in one click.", "Then take your last orders in your old shop, move your web address, and tell your mailing list where to find you."], action: "Check your old links", hash: "settings/general" },
});

/** Words written out for a shop that sells no books, where swapping single words would read oddly. */
const GOODS_TIPS = Object.freeze({ look: { subject: "Make your shop look like yours" } });

/**
 * The web address tip names the shop's own free address (services/domains freeAddress.js) when it has one, and asks the
 * owner to share it.
 */
function withFreeAddress(tip, freeAddress) {
  if (!freeAddress) return tip;
  return { ...tip, paragraphs: [`Your shop's free address is ${freeAddress}. Share it: put it on your social pages, your cards and your email signature.`, "If you own a name of your own, connect it in Settings › General. Your free address keeps working too."] };
}

/** What a services shop reads where a shop's tip talks about shipping or returns: it needs privacy and terms only. */
const SERVICES_TIPS = Object.freeze({
  policies: { paragraphs: ["Clients read your privacy and terms pages before they book, and the law asks for them. Your website opens once both have words.", "Each one has a Start from our wording button, so it takes a minute."] },
});

/** A tip in the words of what the shop sells (code plan 12.18): a books shop's tips are exactly TIPS. */
export function tipWords(step, sells, { freeAddress = "" } = {}) {
  const tip = step === "address" ? withFreeAddress(TIPS[step], freeAddress) : TIPS[step];
  if (!tip || sellsBooks(sells)) return tip;
  const w = wordsFor(sells);
  return { ...tip, subject: w(tip.subject), paragraphs: tip.paragraphs.map(w), action: w(tip.action), ...GOODS_TIPS[step], ...(sellsServices(sells) ? SERVICES_TIPS[step] : {}) };
}

/**
 * A Get started nudge in the shop's words, like tipWords. With `left` (stages still to do), the subject says how close
 * the press is: "One step from open: add your first book" (sign-up plan, move 5).
 */
export function nudgeWords(stage, sells, left, { newStart = false, checking = false } = {}) {
  if (newStart && NEW_START_WORDS[stage]) {
    const words = NEW_START_WORDS[stage], says = sellsBooks(sells) ? (t) => t.replace("Add a product", "Add a book") : (t) => t;
    return { ...words, action: says(words.action), subject: left ? newStartSubject(says(words.subject), stage, left, checking) : says(words.subject) };
  }
  const base = START_NUDGE_WORDS[stage];
  if (!base) return base;
  const w = sellsBooks(sells) ? (t) => t : wordsFor(sells);
  const nudge = sellsBooks(sells) ? base : { ...base, subject: w(base.subject), paragraphs: base.paragraphs.map(w), action: w(base.action) };
  return left ? { ...nudge, subject: nudgeSubject(nudge.subject, left) } : nudge;
}

/** The guide's order for a product shop (firstWeek.ts `firstWeekSteps`), for a shop whose admin hasn't saved its progress yet. */
export const DEFAULT_STEPS = Object.freeze(["add-books", "payments", "shipping", "taxes", "policies", "look", "address", "practice", "open"]);

/** Whole days since the trial started (day 0 is the day the shop was made). */
export function trialDay(start, now) {
  const t = Date.parse(start ?? "");
  return Number.isFinite(t) ? Math.floor((now.getTime() - t) / DAY) : null;
}

/**
 * When the shop's trial started, as Stripe says (a campaign's trial is longer than the usual one, and any trial can be made
 * longer later); for a row from before that was kept, its trial end minus the usual length; else when the row was made.
 */
export function trialStart(row, trialDays) {
  if (Number.isFinite(Date.parse(row?.billing?.trialStart ?? ""))) return row.billing.trialStart;
  const end = Date.parse(row?.billing?.trialEnd ?? "");
  if (Number.isFinite(end) && trialDays > 0) return new Date(end - trialDays * DAY).toISOString();
  return row?.trialStartedAt ?? row?.createdAt ?? null;
}

/**
 * The tip due today, or null and why not. `record` is the sweep's own row for the shop, `progress` the guide's.
 * Pure, so every rule above is tested on its own.
 */
export function dueTip({ day, progress, record, now }) {
  if (record?.off) return { tip: null, why: "tips-off" };
  if (day === null || day < TIP_DAYS[0]) return { tip: null, why: "too-early" };
  // Today's tip day is the latest one reached; a day already sent waits for the next.
  const tipDay = [...TIP_DAYS].reverse().find((d) => d <= day);
  // A run missed on the tip day may send it the day after, never later (and never two at once).
  if (day > tipDay + 1) return { tip: null, why: "not-a-tip-day" };
  if (record?.sent?.[tipDay]) return { tip: null, why: "already-sent" };
  const last = Date.parse(record?.lastAt ?? "");
  if (Number.isFinite(last) && now.getTime() - last < GAP_DAYS * DAY) return { tip: null, why: "too-soon" };
  if (!progress || !Array.isArray(progress.steps)) return { tip: null, why: "no-guide" };
  const done = new Set(progress.done ?? []);
  if (!progress.steps.some((id) => !done.has(id))) return { tip: null, why: "all-done" };
  const tipped = new Set(Object.values(record?.sent ?? {}).map((s) => s.step));
  const step = progress.steps.find((id) => !done.has(id) && !tipped.has(id) && TIPS[id]);
  if (!step) return { tip: null, why: "nothing-new" };
  return { tip: { day: tipDay, step }, why: "due" };
}

/** The signature on a "turn off these tips" link: only the platform can make one for a shop. */
export function offToken(secret, shopId) {
  return createHmac("sha256", secret).update(`trial-tips-off:${shopId}`).digest("base64url");
}

export function createTrialTips({ registry, auditLog, guide, email, store, settings, live = null, secret, now = () => new Date() }) {
  if (typeof secret !== "string" || secret.length < 16) throw new Error("trial tips need a signing secret of at least 16 characters");
  const offLink = (shopId) => `${settings.platformUrl}/tips/off?shop=${encodeURIComponent(shopId)}&sig=${offToken(secret, shopId)}`;

  const record = async (shopId, entry) => {
    await registry.recordEvent(shopId, entry);
    if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
  };

  return {
    offLink,

    /** One run over every shop. Returns what it sent and why it left each other shop alone. */
    async run() {
      const at = now();
      // Get started nudges (plan 17.14): `hold` unless the platform setting names one of the two sending modes.
      const mode = settings.startNudges === "beside" || settings.startNudges === "instead" ? settings.startNudges : "hold";
      const sent = [];
      const skipped = [];
      // Free trial days as the control room last set them (`live`, optional); the environment's when that can't be read.
      let trialDays = settings.trialDays;
      try {
        const days = live ? (await live())?.trialDays : null;
        if (Number.isInteger(days) && days >= 0) trialDays = days;
      } catch { /* the environment's length stands */ }
      for (const row of await registry.listShops()) {
        const shopId = row.shopId;
        try {
          // A shop the platform closed (controlRoom.js `closure`) keeps its status and plan, so it is checked on its own.
          if (row.testShop === true || ["closed", "abandoned"].includes(row.status) || row.closure || row.billing?.access === "closed") {
            skipped.push({ shopId, why: "not-a-trial-shop" });
            continue;
          }
          // A paused shop's admin opens on Plan & billing only (plan 6.7); its billing emails do the talking.
          if (row.billing?.access === "paused") {
            skipped.push({ shopId, why: "paused" });
            continue;
          }
          let mine = await store.get(shopId);
          const day = trialDay(trialStart(row, trialDays), at);
          // The Get started nudge due today, when the setting sends them (plan 17.14). Once per stage, and recorded like a tip.
          if (mode !== "hold" && nudgeDayOf(day) !== null) {
            const start = await guide.read(shopId);
            const profile = await registry.getProfile(shopId);
            const newStart = Array.isArray(row.featuresOn) && row.featuresOn.includes("newstart");
            const checking = newStart && row.payments?.detailsSubmitted === true && row.payments.chargesEnabled !== true && row.payments.pastDue !== true && row.payments.asks !== true;
            const due = startNudgeDue({ day, doc: start, platformCards: profile?.payments?.mode === "platform", open: start?.finalCheck?.opened === true, checking, record: mine });
            if (due.nudge) {
              if (!row.ownerEmail || !profile?.siteUrl || profile.apps?.shop === false) {
                skipped.push({ shopId, why: "no-shop-admin", nudge: due.nudge.stage });
              } else {
                const { stage, day: nudgeDay, left } = due.nudge;
                const words = nudgeWords(stage, sellsOf(start, profile), left, { newStart, checking });
                const sentAt = at.toISOString();
                await email.sendPlatform({
                  kind: "trial-tip",
                  to: row.ownerEmail,
                  shopId,
                  // Once per stage: the same key for the same stage, so the email service never sends it twice either.
                  idempotencyKey: `start-nudge-${shopId}-${stage}`,
                  data: { pressName: row.pressName ?? shopId, ...words, link: `${profile.siteUrl}/admin#${words.hash}`, offLink: offLink(shopId) },
                });
                // `instead` takes the nudge's place in that day's tip slot, so no setup tip goes out that day.
                mine = {
                  ...(mine ?? {}),
                  startNudges: { ...(mine?.startNudges ?? {}), [stage]: { day: nudgeDay, at: sentAt } },
                  // A day that already has a setup tip keeps its record, so that tip is never sent again.
                  ...(mode === "instead" ? { sent: { [nudgeDay]: { step: `start-nudge-${stage}`, at: sentAt }, ...(mine?.sent ?? {}) } } : {}),
                };
                await store.set(shopId, mine);
                await record(shopId, { id: `start-nudge-${stage}`, kind: "start-nudge", day: nudgeDay, step: stage, at: sentAt });
                sent.push({ shopId, kind: "start-nudge", day: nudgeDay, step: stage });
              }
            }
          }
          // The guide is read only when a tip could be due, so a quiet day reads no shop's database.
          const early = dueTip({ day, progress: { steps: Object.keys(TIPS), done: [] }, record: mine, now: at });
          if (!early.tip) {
            skipped.push({ shopId, why: early.why });
            continue;
          }
          const start = await guide.read(shopId);
          // An owner who hasn't opened the admin since has no saved progress yet: every step is still to do.
          const progress = start ? start.progress ?? { steps: DEFAULT_STEPS, done: [] } : null;
          const { tip, why } = dueTip({ day, progress, record: mine, now: at });
          if (!tip) {
            skipped.push({ shopId, why });
            continue;
          }
          const profile = await registry.getProfile(shopId);
          if (!row.ownerEmail || !profile?.siteUrl || profile.apps?.shop === false) {
            skipped.push({ shopId, why: "no-shop-admin" });
            continue;
          }
          const words = tipWords(tip.step, sellsOf(start, profile), { freeAddress: typeof row.freeAddress === "string" ? row.freeAddress : "" });
          await email.sendPlatform({
            kind: "trial-tip",
            to: row.ownerEmail,
            shopId,
            // The same tip day always has the same key, so the email service never sends it twice either.
            idempotencyKey: `trial-tip-${shopId}-day-${tip.day}`,
            data: { pressName: row.pressName ?? shopId, ...words, link: `${profile.siteUrl}/admin#${words.hash}`, offLink: offLink(shopId) },
          });
          const sentAt = at.toISOString();
          await store.set(shopId, { ...(mine ?? {}), sent: { ...(mine?.sent ?? {}), [tip.day]: { step: tip.step, at: sentAt } }, lastAt: sentAt });
          await record(shopId, { id: `trial-tip-day-${tip.day}`, kind: "trial-tip", day: tip.day, step: tip.step, at: sentAt });
          sent.push({ shopId, ...tip });
        } catch (error) {
          // One shop's failure never stops the others; the next run tries again (nothing was recorded).
          skipped.push({ shopId, why: "failed", error: String(error?.message ?? error) });
        }
      }
      return { sent, skipped };
    },

    /**
     * The page behind the email's link: GET <platform>/tips/off?shop=<id>&sig=<signature>. Answers { status, html }
     * in plain words; a link with a wrong signature changes nothing.
     */
    async handleOff(url) {
      const params = new URL(url, settings.platformUrl).searchParams;
      const result = await this.turnOff(params.get("shop"), params.get("sig"));
      const words = result.ok
        ? "You won't get any more setup tips. Emails about your plan and payments still come, so you never miss a bill."
        : "That link didn't work. Copy the whole link from the email, or reply to any of our emails and we'll turn the tips off for you.";
      return { status: result.ok ? 200 : 400, html: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${settings.platformName}</title><p style="font:16px/1.5 Helvetica,Arial,sans-serif;max-width:560px;margin:40px auto;padding:0 16px">${words}</p>` };
    },

    /** The email's "turn off these tips" link. Billing emails keep coming: they never pass through here. */
    async turnOff(shopId, sig) {
      const want = Buffer.from(offToken(secret, String(shopId ?? "")));
      const got = Buffer.from(String(sig ?? ""));
      if (!shopId || want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false };
      const mine = await store.get(shopId);
      if (mine?.off) return { ok: true, already: true };
      const offAt = now().toISOString();
      await store.set(shopId, { ...(mine ?? {}), off: true, offAt });
      await record(shopId, { id: `trial-tips-off-${offAt}`, kind: "trial-tips-off", at: offAt });
      return { ok: true };
    },
  };
}
