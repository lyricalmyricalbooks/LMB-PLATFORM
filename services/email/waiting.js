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
// - One that may already have arrived (the line to Google dropped halfway, or the server stopped mid-send) is never tried
//   again by itself: it waits for a person, who is told so.
// - One whose news has been overtaken leaves the line: "your shop will close" never arrives after "you're staying".
import { NO_COPY, PAUSABLE_KINDS, emailEntry } from "./catalog.js";

export const WAITING = "emailWaiting";
/** Letters have their own line and their own tries. */
const LETTERS = new Set(["shop-news", "waitlist-news", "shop-notice"]);
/**
 * Whatever sends these takes its own step back when the email fails, so a copy going later would say what isn't so; a
 * message to shops (control-room/messages.js) is tried again by its own hourly round, which knows if it has ended.
 */
const TAKEN_BACK = new Set(["story-ask", "report-decided", "privacy-answer", "press-message"]);
export const waits = (kind) => {
  const entry = emailEntry(kind);
  return Boolean(entry) && entry.to !== "you" && !NO_COPY.has(kind) && !PAUSABLE_KINDS.has(kind) && !LETTERS.has(kind) && !TAKEN_BACK.has(kind);
};

/** Sending the first makes the others, waiting for the same shop, untrue. News of planned work or a problem isn't here:
 *  a shop can have several at once, so the one that is over takes its own out of the line (index.js dropWaiting). */
const LATE_BILL = ["payment-failed", "payment-needs-confirming"];
const ADD_A_CARD = ["trial-ending", "card-needed", "card-expiring"];
const OVERTAKES = Object.freeze({
  "bill-paid": LATE_BILL, "payment-received": LATE_BILL, "bill-let-go": LATE_BILL,
  "card-changed": ADD_A_CARD, "trial-longer": ["trial-ending"],
  // Its card can be what opened it again (billing.js cardNowPays), so news about the card is over too.
  "shop-reopened": [...ADD_A_CARD, "shop-closed", "shop-deletion-warning", "subscription-ended", "subscription-cancelled"],
  "subscription-cancelled": ["cancel-undone", ...ADD_A_CARD], "cancel-undone": ["subscription-cancelled", "subscription-ended"],
  "subscription-ended": ["cancel-undone", "subscription-cancelled", ...ADD_A_CARD],
  "season-pause-ended": ["season-pause-started"], "season-pause-started": ["season-pause-ended"],
  "app-closed": ["app-closing-soon"],
  "domain-live": ["domain-not-pointing", "domain-unfinished", "domain-ready-to-switch"], "shop-deleted": ["shop-deletion-warning", "shop-closed"],
});
/** These are about one bill or one web address: only news of that same one (`about`) overtakes them. */
const ABOUT_ONE = new Set([...LATE_BILL, "domain-not-pointing", "domain-unfinished", "domain-ready-to-switch"]);
/** Whether sending `message` makes this waiting email untrue. */
export const overtakes = (message, item) => Boolean(item.shopId) && item.shopId === message.shopId && (OVERTAKES[message.kind] ?? []).includes(item.kind)
  && (!ABOUT_ONE.has(item.kind) || Boolean(item.about && item.about === message.about));
export const canOvertake = (kind) => Object.hasOwn(OVERTAKES, kind);

const HOURS = 3_600_000;
/** How long each may still go by itself. */
export const GOES_FOR_HOURS = 72;
const SOONER = Object.freeze({ "payment-failed": 24, "payment-needs-confirming": 24, "trial-ending": 24, "work-planned": 12, "work-off": 12, "problem-started": 6, "problem-fixed": 24, "new-device": 24, "app-download-ending": 24, "setup-ending": 48, "domain-not-pointing": 24, "card-needed": 48 });
export const goesUntil = (kind, since) => new Date(Date.parse(since) + (SOONER[kind] ?? GOES_FOR_HOURS) * HOURS).toISOString();
/** One nobody decided about goes after a month; its copy leaves with it. */
export const KEPT_DAYS = 30;
/** Between tries, in minutes. After the last one it stays at that pace until its time is up. */
export const TRY_AGAIN_MINUTES = Object.freeze([5, 15, 60, 180, 720]);
/** At most this many a run (every five minutes), so sign-in codes and orders always have room in Google's day. */
export const PER_RUN = 20;
/** Whoever is sending one has it to themselves for this long. Still held after that: the server stopped halfway. */
export const CLAIM_MINUTES = 10;

/** What claiming comes to: { item } to send, { busy } while another has it, { item, unsure } when its sender vanished. */
export function claimed(item, ms) {
  if (!item) return { gone: true };
  if (item.sendingUntil && Date.parse(item.sendingUntil) > ms) return { busy: true };
  return { item: { ...item, sendingUntil: new Date(ms + CLAIM_MINUTES * 60_000).toISOString() }, unsure: Boolean(item.sendingUntil) };
}

export const againAt = (tries, ms) => new Date(ms + TRY_AGAIN_MINUTES[Math.min(tries, TRY_AGAIN_MINUTES.length - 1)] * 60_000).toISOString();

/**
 * What stays in line after a try that didn't go. The address is the one it has now, not the one it was taken with: an
 * account may have moved meanwhile. null when it is to leave: somebody let it go, or it was about an account that is gone.
 */
export const putBack = (current, item) => (!current || current.leaves ? null : { ...item, to: current.to, toKey: current.toKey ?? null, leaves: undefined, sendingUntil: undefined });
const plain = (item) => Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined));

/** An email in line as the control room shows it: never its body. */
export const waitingRow = (item) => ({
  id: item.id, kind: item.kind, name: emailEntry(item.kind)?.name ?? item.kind, to: item.to, shopId: item.shopId ?? null,
  subject: item.parts?.subject ?? "", since: item.since, state: item.status, tries: item.tries ?? 0, nextAt: item.nextAt ?? null, error: item.lastError ?? null,
  ...(item.mayHaveGone ? { mayHaveGone: true } : {}),
});

/** emailWaiting/<key>: the line, in the platform's own records. One range filter, so no extra index. */
export function firestoreWaiting(firestore) {
  const path = (id) => `${WAITING}/${String(id).replace(/\//g, "_")}`;
  return {
    get: (id) => firestore.get(path(id)),
    put: (id, item) => firestore.set(path(id), item),
    remove: (id) => firestore.remove(path(id)),
    /** One at a time: two servers, or a press during the five-minute job, never send the same one. */
    claim: (id, ms) => firestore.transaction(async (tx) => {
      const answer = claimed(await tx.get(path(id)), ms);
      if (answer.item) tx.set(path(id), answer.item);
      return answer;
    }),
    /** Off the line, unless it's going out right now. True when it's gone. */
    drop: (id, ms) => firestore.transaction(async (tx) => {
      const item = await tx.get(path(id));
      const { busy } = claimed(item, ms);
      // Going out this moment: if that doesn't work, it leaves then.
      if (busy) tx.set(path(id), { ...item, leaves: true });
      else tx.remove(path(id));
      return !busy;
    }),
    /** After a try that didn't go. */
    back: (id, item) => firestore.transaction(async (tx) => {
      const next = putBack(await tx.get(path(id)), item);
      if (next) tx.set(path(id), plain(next));
      else tx.remove(path(id));
    }),
    /** Put aside for a person, as it is now and not as it was when the list was read. False when somebody is sending it or it left. */
    hold: (id, ms, held) => firestore.transaction(async (tx) => {
      const item = await tx.get(path(id));
      if (!item || item.status !== "waiting" || claimed(item, ms).busy) return false;
      tx.set(path(id), plain(held(item)));
      return true;
    }),
    /** A new address, whether it's going out this moment or not. */
    readdress: (id, to) => firestore.transaction(async (tx) => {
      const item = await tx.get(path(id));
      if (item) tx.set(path(id), { ...item, to, toKey: to.toLowerCase() });
    }),
    /** Everything for one address, one shop, or keys that start alike: asked for by name, so a long line hides none. */
    find: async ({ to, shopId, start }) => (await firestore.query(WAITING, { where: to ? [["toKey", "==", to]] : shopId ? [["shopId", "==", shopId]] : [["id", ">=", start], ["id", "<", `${start}\uf8ff`]], limit: 5000 })).map((row) => row.data),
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
    claim: async (id, ms) => { const answer = claimed(structuredClone(items.get(id) ?? null), ms); if (answer.item) items.set(id, structuredClone(answer.item)); return answer; },
    drop: async (id, ms) => { const { busy } = claimed(items.get(id), ms); if (busy) items.set(id, { ...items.get(id), leaves: true }); else items.delete(id); return !busy; },
    back: async (id, item) => { const next = putBack(items.get(id), structuredClone(item)); if (next) items.set(id, plain(next)); else items.delete(id); },
    hold: async (id, ms, held) => { const item = items.get(id); if (!item || item.status !== "waiting" || claimed(structuredClone(item), ms).busy) return false; items.set(id, plain(held(structuredClone(item)))); return true; },
    readdress: async (id, to) => { if (items.has(id)) items.set(id, { ...items.get(id), to, toKey: to.toLowerCase() }); },
    find: async ({ to, shopId, start }) => [...items.values()].filter((item) => (to ? item.toKey === to : shopId ? item.shopId === shopId : item.id.startsWith(start))).map((item) => structuredClone(item)),
    listDue: async (iso, limit = PER_RUN) => [...items.values()].filter((item) => item.nextAt <= iso).slice(0, limit).map((item) => structuredClone(item)),
    list: async (limit = 500) => [...items.values()].slice(0, limit).map((item) => structuredClone(item)),
  };
}
