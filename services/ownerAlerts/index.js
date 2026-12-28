// Alerts on the platform owner's own phone (improvement 33): a shop's checkout or website stops, emails stop going out,
// an update goes wrong, a backup is missed, and one note when it works again. The health run (services/health/run.js,
// every 15 minutes) is what notices; this file decides who hears, once per trouble, and remembers what is wrong now.
//
//   platformState/ownerAlerts      { kinds, quiet, timeZone, phones: [{ id, endpoint, keys, label, email, addedAt }] }
//                                  what the control room page saves
//   platformState/ownerAlertsLog   { open: { <tag>: { kind, name, what, since, held? } }, past: [...] }
//                                  what the health run writes, so the two never overwrite each other
//   platformState/ownerAlertsKeys  { publicKey, privateKey }: the signing pair, made the first time
//
// No browser can read any of them (waitlist/firestore.rules closes every other path). A phone hears only while the person
// who added it is still on PLATFORM_ADMIN_EMAILS. Email alerts carry on beside these, unchanged.
import { createHash } from "node:crypto";
import { makeKeys, sendPush } from "./webPush.js";

export const SETTINGS = "ownerAlerts";
export const LOG = "ownerAlertsLog";
export const KEYS = "ownerAlertsKeys";
export const MAX_PHONES = 10;
/** Quiet hours, on the clock of the person's own phone. */
export const QUIET = Object.freeze({ from: 23, to: 7 });
/** What a phone can be buzzed for. `loud` ones ignore the quiet hours; `off` ones start switched off. */
export const KINDS = Object.freeze({
  checkout: { loud: true }, website: { loud: true }, emails: {}, update: {}, people: {}, autopilot: {}, backup: { off: true }, fixed: {},
});
const PAST_KEPT = 10;
const DEFAULT_ZONE = "America/Toronto";
// Only the browsers' own push services: the server never posts to an address a caller made up.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

const clean = (value, max) => String(value ?? "").replace(/[\r\n<>]/g, " ").trim().slice(0, max);
export const phoneId = (endpoint) => createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

/** The browser's subscription, checked, or null. */
export function readSubscription(value) {
  const endpoint = String(value?.endpoint ?? "");
  const p256dh = String(value?.keys?.p256dh ?? "").replace(/=+$/, "");
  const auth = String(value?.keys?.auth ?? "").replace(/=+$/, "");
  let url;
  try { url = new URL(endpoint); } catch { return null; }
  if (url.protocol !== "https:" || url.port || url.username || endpoint.length > 1000 || !PUSH_HOSTS.some((host) => host.test(url.hostname))) return null;
  // An uncompressed P-256 point is 65 bytes starting with 4; the secret is 16.
  const point = Buffer.from(p256dh, "base64url");
  if (point.length !== 65 || point[0] !== 4 || Buffer.from(auth, "base64url").length !== 16) return null;
  return { endpoint, keys: { p256dh, auth } };
}

const zoneOf = (zone) => { try { new Intl.DateTimeFormat("en", { timeZone: zone }); return zone || DEFAULT_ZONE; } catch { return DEFAULT_ZONE; } };
/** Whether it is between 11 pm and 7 am there. */
export function isQuiet(at, zone) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zoneOf(zone), hour: "2-digit", hourCycle: "h23" }).format(at));
  return hour >= QUIET.from || hour < QUIET.to;
}

const minutesBetween = (from, to) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
/** "24 minutes", "3 hours", "2 days". */
export function lasted(minutes) {
  const say = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return minutes < 90 ? say(minutes, "minute") : minutes < 48 * 60 ? say(Math.round(minutes / 60), "hour") : say(Math.round(minutes / 1440), "day");
}
const clock = (at, zone) => new Intl.DateTimeFormat("en-GB", { timeZone: zoneOf(zone), hour: "numeric", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));

/** Three or more shops in the same trouble at once are one buzz, not a phone that won't stop. */
export const TOGETHER = 3;
const MANY = {
  people: { start: (n) => [`${n} people are waiting for you`, "Tap to see what is on your list."] },
  checkout: { start: (n) => [`${n} shops can’t take orders`, "Tap to see which ones."], back: (n) => [`${n} shops can take orders again`, "Checkout works again."] },
  website: { start: (n) => [`${n} shops’ websites are down`, "Tap to see which ones."], back: (n) => [`${n} shops are back`, "Their websites open again."] },
  backup: { start: (n) => [`${n} shops missed their backup`, "More than a day since the last good ones."], back: (n) => [`${n} shops are backed up again`, "The newest backups worked."] },
};

/** What each trouble says: when it starts, and when it is over (an update says nothing then: you put it right yourself). No figures or people: it shows on a locked screen. */
const WORDS = {
  checkout: { start: (t, at) => [`${t.name} can’t take orders`, `Checkout stopped at ${at}. Tap to see what to do.`], back: (t) => [`${t.name} can take orders again`, `Checkout stopped for ${t.lasted}.`] },
  website: { start: (t, at) => [`${t.name}’s website is down`, `It stopped opening at ${at}. Tap to see what to do.`], back: (t) => [`${t.name} is back`, `Its website was down for ${t.lasted}.`] },
  emails: { start: (t, at) => ["Emails stopped going out", `The last ones since ${at} didn’t send. Tap to see what to do.`], back: (t) => ["Emails are going out again", `They stopped for ${t.lasted}.`] },
  // Someone waiting, or Autopilot stopped: nothing says it is over, because you are the one who settles it. No name and no words of theirs.
  people: { start: (t) => (t.about === "shop" ? ["A new shop is stuck being made", "Its owner is waiting. Tap to see what to do."] : ["Someone is waiting for your answer", "For more than a day. Tap to read it."]) },
  autopilot: { start: (t) => ["Autopilot stopped one of its jobs", `“${t.name}” ${t.detail}`] },
  update: { start: (t) => ["An update went wrong", t.detail ?? "It stopped by itself. Tap to see what to do."] },
  backup: { start: (t) => [`${t.name} missed its backup`, "More than a day since the last good one."], back: (t) => [`${t.name} is backed up again`, "The newest backup worked."] },
};
const GO = { checkout: (t) => `#shop/${encodeURIComponent(t.shopId)}`, website: (t) => `#shop/${encodeURIComponent(t.shopId)}`, emails: () => "#deliverability", update: () => "#updates", people: (t) => (t.about === "shop" ? "#making" : "#support"), autopilot: () => "#autopilot", backup: () => "#backups" };

export function createOwnerAlerts({ state, admins = [], fetch = globalThis.fetch, subject, now = () => new Date(), print = () => {} }) {
  const admin = new Set([...(admins instanceof Map ? admins.keys() : admins)].map((email) => String(email).toLowerCase()));
  const settings = async () => {
    const saved = (await state.get(SETTINGS)) ?? {};
    return { kinds: Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, saved.kinds?.[kind] ?? !KINDS[kind].off])), quiet: saved.quiet !== false, timeZone: zoneOf(saved.timeZone), phones: saved.phones ?? [] };
  };
  const log = async () => ({ open: {}, past: [], ...((await state.get(LOG)) ?? {}) });

  async function keys() {
    const saved = await state.get(KEYS);
    if (saved?.privateKey) return saved;
    const made = { ...makeKeys(), madeAt: now().toISOString() };
    await state.set(KEYS, made);
    return made;
  }

  /** Buzzes the phones. Returns how many got it; forgets the ones whose browser dropped it. Never throws. */
  async function buzz(saved, phones, { title, body, go, tag }) {
    try {
      if (!phones.length) return 0;
      const pair = await keys();
      const answers = await Promise.all(phones.map(async (phone) => {
        if (!admin.has(phone.email)) return "gone";
        try {
          return await sendPush(phone, { title, body, tag, url: `/control/${go}` }, { keys: pair, subject, fetch, now: now().getTime() });
        } catch (error) {
          print(`A phone alert wasn't sent: ${error.message}`);
          return "failed";
        }
      }));
      const gone = new Set(phones.filter((_, i) => answers[i] === "gone").map((phone) => phone.id));
      if (gone.size) {
        const latest = (await state.get(SETTINGS)) ?? {};
        await state.set(SETTINGS, { ...latest, phones: (latest.phones ?? []).filter((phone) => !gone.has(phone.id)) });
        saved.phones = saved.phones.filter((phone) => !gone.has(phone.id));
      }
      return answers.filter((answer) => answer === "sent").length;
    } catch (error) {
      print(`Phone alerts couldn't be sent: ${error.message}`);
      return 0;
    }
  }

  return {
    settings, log, keys,

    async addPhone({ email, subscription, label, timeZone }) {
      const read = readSubscription(subscription);
      if (!read) return { error: "This browser can’t get alerts. Try another one." };
      const saved = (await state.get(SETTINGS)) ?? {};
      const id = phoneId(read.endpoint);
      const others = (saved.phones ?? []).filter((phone) => phone.id !== id);
      if (others.length >= MAX_PHONES) return { error: `That’s ${MAX_PHONES} already. Remove one first.` };
      await state.set(SETTINGS, { ...saved, timeZone: zoneOf(timeZone), phones: [...others, { id, ...read, email: String(email).toLowerCase(), label: clean(label, 60) || "A phone", addedAt: now().toISOString() }] });
      return { id };
    },
    async removePhone(id) {
      const saved = (await state.get(SETTINGS)) ?? {};
      await state.set(SETTINGS, { ...saved, phones: (saved.phones ?? []).filter((phone) => phone.id !== id) });
    },
    async choose({ kind, on, quiet }) {
      const saved = (await state.get(SETTINGS)) ?? {};
      await state.set(SETTINGS, { ...saved, ...(typeof quiet === "boolean" ? { quiet } : {}), ...(Object.hasOwn(KINDS, kind ?? "") && typeof on === "boolean" ? { kinds: { ...saved.kinds, [kind]: on } } : {}) });
    },
    async test() {
      const saved = await settings();
      return buzz(saved, saved.phones, { title: "This is a test", body: "Alerts reach this phone.", go: "#phone-alerts", tag: "test" });
    },

    /**
     * Everything that is wrong now, as { tag, kind, shopId?, name?, since?, detail? }: new troubles buzz once, ones that
     * are gone say so once, and what came up in the quiet hours goes out after them (or never, when it was fixed by then).
     */
    async sweep(troubles) {
      const at = now().toISOString();
      const [saved, before] = await Promise.all([settings(), log()]);
      const quietNow = saved.quiet && isQuiet(now(), saved.timeZone);
      const open = {};
      const past = [...before.past];
      let sent = 0;
      /** One buzz each, or one for all of a kind when there are many. `told` marks what a phone heard about. */
      const say = async (list, side) => {
        for (const kind of new Set(list.map((item) => item.entry.kind))) {
          const same = list.filter((item) => item.entry.kind === kind);
          if (same.length >= TOGETHER && MANY[kind]) {
            const [title, body] = MANY[kind][side](same.length);
            const heard = await buzz(saved, saved.phones, { title, body, go: "#today", tag: `${kind}-many` });
            for (const { entry } of same) entry.told = heard > 0;
            sent += heard;
            continue;
          }
          for (const { tag, entry } of same) {
            const [title, body] = WORDS[kind][side](entry, clock(entry.since, saved.timeZone));
            const heard = await buzz(saved, saved.phones, { title, body, go: GO[kind](entry), tag });
            entry.told = heard > 0;
            sent += heard;
          }
        }
      };

      const starting = [];
      for (const trouble of troubles) {
        const known = before.open[trouble.tag];
        const entry = known ? { ...known } : { kind: trouble.kind, shopId: trouble.shopId ?? null, name: trouble.name ?? null, detail: trouble.detail ?? null, ...(trouble.about ? { about: trouble.about } : {}), since: trouble.since ?? at, held: true, told: false };
        if (entry.held && !(quietNow && !KINDS[entry.kind].loud)) {
          entry.held = false;
          if (saved.kinds[entry.kind]) starting.push({ tag: trouble.tag, entry });
        }
        open[trouble.tag] = entry;
      }
      const ended = [];
      for (const [tag, entry] of Object.entries(before.open)) {
        if (open[tag]) continue;
        const minutes = minutesBetween(entry.since, at);
        past.unshift({ kind: entry.kind, name: entry.name, at, minutes });
        // Only what a phone heard about is worth a second buzz, and good news never wakes anyone.
        if (entry.told && saved.kinds.fixed && !quietNow && WORDS[entry.kind].back) ended.push({ tag, entry: { ...entry, lasted: lasted(minutes) } });
      }
      await say(starting, "start");
      await say(ended, "back");
      const after = { open, past: past.slice(0, PAST_KEPT) };
      if (JSON.stringify(after) !== JSON.stringify({ open: before.open, past: before.past })) await state.set(LOG, after);
      return { open: Object.keys(open).length, sent };
    },
  };
}
