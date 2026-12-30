// Sign-up on the platform (code plan 2.5): a press signs in (an email link or Google), names its press, picks a plan,
// answers one question it may skip, and gets its free trial with no card. The shop maker then makes the shop (2.6).
//
// Self-serve only: nothing here waits for a person. Every step is safe to repeat: signing up twice (a double click, a
// lost answer) gives back the same shop and the same trial.
//
// Clients passed in (fakes.js has in-memory ones):
//   accounts   get(accountId) -> { accountId, email, name, createdAt, shops: { [shopId]: role } } | null; set(accountId, row)
//   signups    get(shopId) -> row | null; set(shopId, row); listByAccount(accountId) -> rows; list() -> rows;
//              listByStatus(status) -> rows;
//              claim(accountId, key, row, { max }) -> { row, made } | { full } | { taken }: in one step, the account's
//                press `key` gives back the row already made for it, or `row` is written when the account has fewer
//                than `max` and its shop id is free (a double click can't make two shops, nor two accounts one);
//              takeDaySlot(day, { cap, seed }) -> boolean: counts one more shop started that Toronto day when under
//                `cap`, in one step (`seed()` is the count for a day not counted yet); giveBackDaySlot(day)
//   registry   getShop(shopId) -> row | null (a shop id the registry has is taken)
//   billing    startTrial({ account, shopId, pressName, plan, language, country, trialDays }) (services/billing; the country sets
//              the currency the press pays in: services/billing/currencies.js)
//   email      sendPlatform({ kind, to, data, idempotencyKey }) (services/email)
//   auth       signInLink(email, { url }) -> link (Firebase Admin's generateSignInWithEmailLink, in the platform project)
//   throttle   count(key, sinceIso) -> number; add(key, atIso)
//   invites    optional: isInvited(email) -> boolean; markUsed(email, shopId); trialDays(email) -> days (the control room's waitlist invites,
//              waitlist/invites.js createInvites)
//   live       optional: () -> liveSettings (the daily cap, `signupDailyCap`; services/settings.js)
//   admins     optional: the platform admins' emails (PLATFORM_ADMIN_EMAILS). They count as invited, so the owner can
//              go through sign-up end to end while sign-up is closed (owner, 9 November 2026). Their email must be
//              confirmed, like everyone's.
//
// Daily cap (plan 6.13): at most `signupDailyCap` new shops start each Toronto day. A press over the cap is put "in-line"
// (its trial doesn't start, so no days are lost) and `admitFromLine()` (run by the shop maker's sweep) lets the oldest
// in first as room opens, starts its trial and emails it (`shop-starting`). An invited email skips the cap and the line,
// and doesn't count towards it. The day's count is one record changed in one step (`takeDaySlot`), so presses
// signing up at the same moment can't all slip under the cap.
//
// Closed sign-up (`signupOpen` off, the default, plan 6.1): only an invited email may start a new shop; a press that
// already has a sign-up row carries on from it.
//
// Screen 2 (plan 6.2): the press may choose its web address (`checkAddress` rules, free in the registry and among
// sign-ups), answers "What do you sell?" (skippable) and ticks the terms box. The terms' version and the date are
// stored on the sign-up row once (terms/terms.js acceptanceRecord); signing up again keeps the first agreement.
import { SHOP_ID } from "../services/billing/referralOffer.js";
import { createHash, randomBytes } from "node:crypto";
import { ADDRESS_SUFFIX, checkAddress, checkSignup, isEmail, slugFromPressName } from "./form.js";
import { offerOf } from "./kinds.js";
import { acceptanceRecord, currentTermsVersion } from "../terms/terms.js";
import { liveSettings } from "./live.js";

/** The press's words while its shop waits for the day's room (plan 6.13). */
/** A press outside the countries open now (settings.openCountries, plan 15.23): its place is kept, no shop is made. */
export const LATER_WORDS = "Colophon isn't open in your country yet. We've saved your place and we'll email you as soon as shops there can start.";
export const IN_LINE_WORDS = "We're making a few shops a day. You're next in line, and we'll email you when yours starts.";
/** A new press while sign-up is closed and its email has no invite. */
export const CLOSED_WORDS = "Sign-up isn't open yet. Join the waitlist and we'll email you an invite when there's room.";

const torontoDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export const MAX_SHOPS_PER_ACCOUNT = 5;
export const LINKS_PER_HOUR = 5;
/** The platform pages a sign-in link may bring the person back to. */
export const SIGN_IN_PAGES = Object.freeze(["signup", "accounts"]);

export class SignupError extends Error {
  constructor(status, message, problems) {
    super(message);
    this.status = status;
    this.problems = problems;
  }
}

/** Five lowercase letters and digits, so a shop id is unique across Google (project ids are global). */
export const randomSuffix = () => [...randomBytes(5)].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

/** The signed-in person, from a checked ID token. Only a verified email can own a shop. */
export function personOf(claims) {
  if (!claims?.uid) throw new SignupError(401, "Sign in first.");
  if (!claims.email || claims.email_verified !== true) throw new SignupError(403, "Confirm your email address first: use the link we sent, or sign in with Google.");
  return { accountId: claims.uid, email: String(claims.email).toLowerCase(), name: typeof claims.name === "string" ? claims.name.slice(0, 120) : "" };
}

/** The shop whose invite was opened (Refer a shop), when it is a shop id at all; billing checks that it is a real, open one. */
const fromOf = (input) => (typeof input?.from === "string" && SHOP_ID.test(input.from) ? { from: input.from } : {});

export function createSignup({ accounts, signups, registry, billing, email, auth, throttle, settings, invites = null, blockList = null, admins = [], live = () => liveSettings(), now = () => new Date(), suffix = randomSuffix }) {
  const at = () => now().toISOString();
  const isOpenCountry = (country) => (settings.openCountries ?? ["CA", "US"]).includes(country);

  // Even this owner's queued shops hold their addresses. Retries reuse the original row in signup.
  async function isFree(address) {
    return !(await registry.getShop(address)) && !(await signups.get(address));
  }

  async function freeShopId(pressName) {
    const base = slugFromPressName(pressName);
    for (let i = 0; i < 8; i += 1) {
      const id = `${base}-${suffix()}`;
      // A made-up address follows the typed one's rules too (no word Google refuses in a project id).
      if (checkAddress(id).ok && (await isFree(id))) return id;
    }
    throw new SignupError(503, "We couldn't find a free web address for your press just now. Try again in a minute.");
  }

  const adminEmails = new Set(admins.map((a) => String(a).trim().toLowerCase()));
  const invited = async (address) => {
    if (adminEmails.has(String(address ?? "").trim().toLowerCase())) return true;
    if (!invites) return false;
    try {
      return (await invites.isInvited(address)) === true;
    } catch {
      return false;
    }
  };

  // An admin has no invite to use up.
  const markUsed = async (address, shopId) => {
    if (invites && !adminEmails.has(String(address ?? "").trim().toLowerCase())) await invites.markUsed(address, shopId);
  };

  /** Shops let in today that count towards the cap (invited ones don't). */
  async function startedToday() {
    const today = torontoDay(now());
    return (await signups.list()).filter((row) => {
      if (row.invited || row.status === "in-line" || row.status === "later") return false;
      const when = row.admittedAt ?? row.createdAt;
      return typeof when === "string" && torontoDay(new Date(when)) === today;
    }).length;
  }

  /** Takes one of today's places under the cap, or false when the day is full. */
  const takeSlot = (day, cap) => signups.takeDaySlot(day, { cap, seed: startedToday });

  /** Starts the trial (once) and makes the person the shop's owner on their account (once). */
  async function begin(row, person) {
    if (!row.trialStartedAt) {
      // A longer trial promised by the campaign that brought them, straight to sign-up or by way of the waiting list.
      const listed = row.invited && invites?.trialDays ? await invites.trialDays(person.email) : 0;
      if (listed > (row.trialDays ?? 0)) row = { ...row, trialDays: listed };
      const plan = await billing.startTrial({ account: person, shopId: row.shopId, pressName: row.pressName, plan: row.plan, country: row.country, ...(row.language ? { language: row.language } : {}), ...(row.from ? { from: row.from } : {}), ...(row.trialDays ? { trialDays: row.trialDays } : {}) });
      // Another press of the button got here first while the trial was starting: what it wrote since (the shop may
      // already be being made) stands.
      const there = await signups.get(row.shopId);
      row = there?.trialStartedAt ? there
        : { ...row, status: row.status === "starting" ? "queued" : row.status, trialStartedAt: at(), billingStatus: plan.status, trialEnd: plan.trialEnd ?? null };
      if (!there?.trialStartedAt) await signups.set(row.shopId, row);
    }
    const account = (await accounts.get(person.accountId)) ?? { ...person, createdAt: at(), shops: {} };
    if (account.shops?.[row.shopId] !== "owner") {
      await accounts.set(person.accountId, { ...account, email: person.email, shops: { ...(account.shops ?? {}), [row.shopId]: "owner" } });
    }
    return row;
  }

  /** A press that was waiting starts now: its trial first, then its place in the queue, so a trial that fails changes nothing. */
  async function letIn(row, person, { invited: isInvited }) {
    const begun = await begin({ ...row, invited: isInvited }, person);
    if (!["in-line", "later"].includes(begun.status)) return begun;
    const queued = { ...begun, status: "queued", invited: isInvited, admittedAt: at(), message: null };
    await signups.set(queued.shopId, queued);
    if (isInvited) await markUsed(person.email, queued.shopId);
    return queued;
  }

  const answerFor = (row) => ({ shopId: row.shopId, pressName: row.pressName, plan: row.plan, status: row.status, trialEnd: row.trialEnd ?? null, ...(row.status === "in-line" ? { message: IN_LINE_WORDS } : {}), ...(row.status === "later" ? { message: LATER_WORDS } : {}) });

  const ownerOf = (row) => ({ accountId: row.accountId, email: row.ownerEmail, name: row.ownerName ?? "" });

  return {
    /**
     * Emails a sign-in link from the platform (not from a stranger's address). The answer is the same whether or not
     * the address has an account, and an address gets at most five links an hour.
     */
    async sendSignInLink({ email: address, page }) {
      if (!isEmail(address)) throw new SignupError(400, "Enter your email address.", { email: "Enter your email address." });
      const to = address.trim().toLowerCase();
      const key = `signin/${createHash("sha256").update(to).digest("hex").slice(0, 32)}`;
      const since = new Date(now().getTime() - 3600_000).toISOString();
      if ((await throttle.count(key, since)) >= LINKS_PER_HOUR) {
        throw new SignupError(429, "We've sent a few links already. Check your inbox (and spam), or try again in an hour.");
      }
      await throttle.add(key, at());
      const link = await auth.signInLink(to, { url: `${settings.platformUrl}/${SIGN_IN_PAGES.includes(page) ? page : "signup"}/?finish=1` });
      await email.sendPlatform({ kind: "sign-in-link", to, data: { link }, idempotencyKey: `${key}/${at()}` });
      return { ok: true };
    },

    /**
     * Starts the press's free trial and queues its shop. Returns { shopId, status, trialEnd }. `trialDays`: a longer
     * trial the front door kept from the campaign that brought them (never read from `input`, which the page sends).
     */
    async start(claims, input, { pressId = null, network = null, trialDays = 0 } = {}) {
      const person = personOf(claims);
      const { ok, details, problems } = checkSignup(input);
      if (!ok) throw new SignupError(400, "Some details need another look.", problems);
      let agreement;
      try {
        agreement = acceptanceRecord(details.termsVersion, now(), { by: person.email, from: network });
      } catch (error) {
        throw new SignupError(409, error.message, { terms: error.message });
      }

      const shut = await blockList?.refusal(person.email);
      if (shut) throw new SignupError(403, shut);
      const mine = await signups.listByAccount(person.accountId);
      // The same press signed up again (a double click, a lost answer): the same shop, carried on from where it stopped,
      // with the first agreement to the terms kept.
      // Opened from the front door (18.8): the press's own row, found by its press, never by a name another press shares.
      let row = pressId ? mine.find((s) => s.pressId === pressId) : mine.find((s) => !s.pressId && s.pressName.toLowerCase() === details.pressName.toLowerCase());
      // A press back from a refusal (its plan didn't start) opens with the answers it gives now, not the earlier ones.
      if (row && pressId && !row.trialStartedAt) {
        const { pressName, plan, country, currency, answer, publishes, paymentProvider } = details;
        // The email language too: a choice made now replaces the earlier one, and none (automatic) clears it.
        const { language: _earlier, ...kept } = row;
        const { alsoSells: _asked, productGroups: _groups, sellsProducts: _both, kinds: _kinds, otherSells: _words, leadSide: _lead, ...rest } = kept;
        row = { ...rest, ...fromOf(input), ...(details.alsoSells ? { alsoSells: details.alsoSells } : {}), ...(details.productGroups ? { productGroups: details.productGroups } : {}), ...(details.sellsProducts ? { sellsProducts: true } : {}), ...offerOf(input), pressName, plan, country, currency, answer, publishes, paymentProvider, ...(trialDays ? { trialDays } : {}), ...(details.language ? { language: details.language } : {}), ...(details.timeZone ? { timeZone: details.timeZone } : {}) };
        await signups.set(row.shopId, row);
      }
      if (!row) {
        if (mine.length >= MAX_SHOPS_PER_ACCOUNT) throw new SignupError(429, `One account can start up to ${MAX_SHOPS_PER_ACCOUNT} shops. Write to us if you need more.`);
        const isInvited = await invited(person.email);
        const { signupDailyCap, signupOpen } = await live();
        if (signupOpen !== true && !isInvited) throw Object.assign(new SignupError(403, CLOSED_WORDS), { closed: true });
        // A new press never takes over an address already in use, not even one of this account's own sign-ups.
        if (details.address && !(await isFree(details.address))) {
          throw new SignupError(409, "That web address is taken.", { address: "That address is taken. Try another." });
        }
        const held = !isOpenCountry(details.country);
        const shopId = details.address ?? (await freeShopId(details.pressName));
        const today = torontoDay(now());
        const slot = !held && !isInvited && (await takeSlot(today, signupDailyCap));
        const myTurn = isInvited || slot;
        const fresh = {
          shopId,
          accountId: person.accountId,
          ownerEmail: person.email,
          ownerName: person.name,
          pressName: details.pressName,
          plan: details.plan,
          country: details.country,
          currency: details.currency,
          ...(details.timeZone ? { timeZone: details.timeZone } : {}),
          answer: details.answer,
          publishes: details.publishes,
          ...(details.alsoSells ? { alsoSells: details.alsoSells } : {}),
          ...(details.productGroups ? { productGroups: details.productGroups } : {}),
          ...(details.sellsProducts ? { sellsProducts: true } : {}),
          ...offerOf(input),
          ...fromOf(input),
          ...(details.language ? { language: details.language } : {}),
          ...agreement,
          paymentProvider: details.paymentProvider,
          ...(trialDays ? { trialDays } : {}),
          // Opened from the front door's setup (18.8): the shop maker reads the look and the kept file there (18.9).
          ...(pressId ? { pressId } : {}),
          invited: isInvited,
          // Not queued before its free trial has started (begin): the shop maker would make it with no plan behind it,
          // while the person was told it didn't start.
          status: held ? "later" : myTurn ? "starting" : "in-line",
          ...(held ? { message: LATER_WORDS } : myTurn ? { admittedAt: at() } : { linedUpAt: at(), message: IN_LINE_WORDS }),
          createdAt: at(),
        };
        // Written in one step with the account's claim on this press: of two sign-ups sent at the same moment, the
        // second gets the first one's shop back.
        const key = pressId ? `press:${pressId}` : `name:${details.pressName.toLowerCase()}`;
        const claimed = await signups.claim(person.accountId, key, fresh, { max: MAX_SHOPS_PER_ACCOUNT });
        if (!claimed.made && slot) await signups.giveBackDaySlot(today);
        if (claimed.full) throw new SignupError(429, `One account can start up to ${MAX_SHOPS_PER_ACCOUNT} shops. Write to us if you need more.`);
        if (claimed.taken) throw new SignupError(409, "That web address is taken.", { address: "That address is taken. Try another." });
        row = claimed.row;
        if (claimed.made && isInvited && !held) await markUsed(person.email, row.shopId);
      } else {
        if (!row.termsAcceptedAt) {
          row = { ...row, ...agreement };
          await signups.set(row.shopId, row);
        }
        // Invited while waiting in line: straight in.
        if (row.status === "in-line" && (await invited(person.email))) {
          return answerFor(await letIn(row, person, { invited: true }));
        }
        // Its trial didn't start, and the country picked since isn't open: it waits for that country like any other.
        if (row.status === "starting" && !isOpenCountry(row.country)) {
          row = { ...row, status: "later", message: LATER_WORDS };
          await signups.set(row.shopId, row);
        }
      }

      // Their country has opened since they signed up: they start, or join the daily line, like anyone else.
      if (row.status === "later" && isOpenCountry(row.country)) {
        const isInvited = await invited(person.email);
        const { signupDailyCap } = await live();
        const today = torontoDay(now());
        if (isInvited || (await takeSlot(today, signupDailyCap))) {
          try {
            return answerFor(await letIn(row, person, { invited: isInvited }));
          } catch (error) {
            if (!isInvited) await signups.giveBackDaySlot(today);
            throw error;
          }
        }
        row = { ...row, invited: isInvited, status: "in-line", linedUpAt: at(), message: IN_LINE_WORDS };
        await signups.set(row.shopId, row);
      }
      if (row.status !== "in-line" && row.status !== "later") row = await begin(row, person);
      return answerFor(row);
    },

    /**
     * Screen 2's web address preview (plan 6.2), checked as the press types. With `address`, says whether it can be
     * used; without, suggests one from `pressName` (the name itself when free, else the name and five characters).
     */
    async checkWebAddress(claims, { pressName, address } = {}) {
      personOf(claims);
      let candidate = typeof address === "string" && address.trim() ? address : null;
      if (!candidate) {
        const base = slugFromPressName(typeof pressName === "string" ? pressName : "");
        candidate = checkAddress(base).ok && (await isFree(base)) ? base : await freeShopId(base);
      }
      const { ok, address: clean, problem } = checkAddress(candidate);
      if (!ok) return { address: clean, free: false, problem };
      const free = await isFree(clean);
      return { address: clean, url: `https://${clean}${ADDRESS_SUFFIX}`, free, problem: free ? null : "That address is taken. Try another." };
    },

    /**
     * Lets presses waiting in line in, oldest first, while today has room under the cap: starts each one's trial and
     * emails it that its shop is starting. Safe to run every minute; a press whose trial failed to start stays in line
     * for the next run. Returns the shop ids let in.
     */
    async admitFromLine() {
      const { signupDailyCap } = await live();
      const today = torontoDay(now());
      const line = (await signups.listByStatus("in-line"))
        .filter((row) => row.status === "in-line")
        .sort((a, b) => String(a.linedUpAt ?? a.createdAt).localeCompare(String(b.linedUpAt ?? b.createdAt)) || a.shopId.localeCompare(b.shopId));
      const admitted = [];
      for (const waiting of line) {
        // Shut out while they waited (control room › People): they keep their place and nothing starts.
        if (await blockList?.refusal(waiting.ownerEmail)) continue;
        // Each one takes a place from the same count as sign-up, so the two together never go over the cap.
        if (!(await takeSlot(today, signupDailyCap))) break;
        let row;
        try {
          row = await begin(waiting, ownerOf(waiting));
        } catch {
          await signups.giveBackDaySlot(today);
          continue; // The trial didn't start: the press keeps its place in line for the next run.
        }
        row = { ...row, status: "queued", admittedAt: at(), message: null };
        await signups.set(row.shopId, row);
        admitted.push(row.shopId);
        try {
          await email.sendPlatform({
            kind: "shop-starting", to: row.ownerEmail, shopId: row.shopId, ...(row.language ? { language: row.language } : {}),
            data: { pressName: row.pressName, link: `${settings.platformUrl}/join/` },
            idempotencyKey: `shop-starting/${row.shopId}`,
          });
        } catch {
          // The shop starts anyway, and the welcome email (setup step 14) follows when it's ready.
        }
      }
      return admitted;
    },

    /** The terms version the page shows next to the tick box. */
    termsVersion: () => currentTermsVersion(),

    /** The signed-in person's shops in the making, for the page to follow. */
    async mine(claims) {
      const person = personOf(claims);
      // One whose trial never started isn't being made: the page asks its questions again, and Start carries it on.
      const rows = (await signups.listByAccount(person.accountId)).filter((row) => row.status !== "starting");
      return rows.map(({ shopId, pressId, pressName, plan, status, trialEnd, message, canRetry, siteUrl, openUrl }) => ({ shopId, ...(pressId ? { pressId } : {}), pressName, plan, status, trialEnd, message: status === "in-line" ? IN_LINE_WORDS : status === "later" ? LATER_WORDS : message, canRetry, siteUrl, openUrl: openUrl ?? (status !== "ready" ? null : plan === "stockroom" ? `https://${shopId}-stockroom.web.app` : siteUrl ? `${siteUrl}/admin` : null) }));
    },
  };
}
