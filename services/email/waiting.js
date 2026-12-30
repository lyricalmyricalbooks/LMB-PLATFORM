// Emails that couldn't go out, kept so they aren't lost (control room › Behind the scenes › Email). Before this, one that
// failed was only written down: a bill's receipt or "your shop is starting" was gone unless whatever sent it tried again.
//
// - What waits: an email about something that happened, which nothing else would send again. Not the ones that go stale
//   in minutes or carry a way in (NO_COPY: codes, links, invites), the notes to the platform's owner, the friendly
//   extras (their own job offers them again) or letters (control-room/letters.js keeps its own line).
// - One waits under the key it was sent with, so when whatever sent it tries again too, it still goes once.
// - It goes by itself for three days (less where the words go stale sooner). After that a person decides, on the Email page:
//   an old email arriving out of nowhere is worse than none.
// - While sending is off nothing is tried, and no try is counted.
import { NO_COPY, PAUSABLE_KINDS, emailEntry } from "./catalog.js";

export const WAITING = "emailWaiting";
/** Letters have their own line and their own tries. */
const LETTERS = new Set(["shop-news", "waitlist-news", "shop-notice"]);
export const waits = (kind) => {
  const entry = emailEntry(kind);
  return Boolean(entry) && entry.to !== "you" && !NO_COPY.has(kind) && !PAUSABLE_KINDS.has(kind) && !LETTERS.has(kind);
};

const HOURS = 3_600_000;
/** How long each may still go by itself. */
export const GOES_FOR_HOURS = 72;
const SOONER = Object.freeze({ "trial-ending": 24, "work-planned": 12, "work-off": 12, "problem-started": 6, "problem-fixed": 24, "new-device": 24, "app-download-ending": 24, "setup-ending": 48, "domain-not-pointing": 24, "card-needed": 48 });
export const goesUntil = (kind, since) => new Date(Date.parse(since) + (SOONER[kind] ?? GOES_FOR_HOURS) * HOURS).toISOString();
/** One nobody decided about goes after a month; its copy leaves with it. */
export const KEPT_DAYS = 30;
/** Between tries, in minutes. After the last one it stays at that pace until its time is up. */
export const TRY_AGAIN_MINUTES = Object.freeze([5, 15, 60, 180, 720]);
/** At most this many a run (every five minutes), so sign-in codes and orders always have room in Google's day. */
export const PER_RUN = 20;

export const againAt = (tries, ms) => new Date(ms + TRY_AGAIN_MINUTES[Math.min(tries, TRY_AGAIN_MINUTES.length - 1)] * 60_000).toISOString();

/** An email in line as the control room shows it: never its body. */
export const waitingRow = (item) => ({
  id: item.id, kind: item.kind, name: emailEntry(item.kind)?.name ?? item.kind, to: item.to, shopId: item.shopId ?? null,
  subject: item.parts?.subject ?? "", since: item.since, state: item.status, tries: item.tries ?? 0, nextAt: item.nextAt ?? null, error: item.lastError ?? null,
});

/** emailWaiting/<key>: the line, in the platform's own records. One range filter, so no extra index. */
export function firestoreWaiting(firestore) {
  const path = (id) => `${WAITING}/${String(id).replace(/\//g, "_")}`;
  return {
    get: (id) => firestore.get(path(id)),
    put: (id, item) => firestore.set(path(id), item),
    remove: (id) => firestore.remove(path(id)),
    listDue: async (iso, limit = PER_RUN) => (await firestore.query(WAITING, { where: [["nextAt", "<=", iso]], limit })).map((row) => row.data),
    list: async (limit = 500) => (await firestore.query(WAITING, { limit })).map((row) => row.data),
  };
}

export function memoryWaiting() {
  const items = new Map();
  return {
    items,
    get: async (id) => structuredClone(items.get(id) ?? null),
    put: async (id, item) => void items.set(id, structuredClone(item)),
    remove: async (id) => void items.delete(id),
    listDue: async (iso, limit = PER_RUN) => [...items.values()].filter((item) => item.nextAt <= iso).slice(0, limit).map((item) => structuredClone(item)),
    list: async (limit = 500) => [...items.values()].slice(0, limit).map((item) => structuredClone(item)),
  };
}
