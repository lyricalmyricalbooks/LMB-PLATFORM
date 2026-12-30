// Privacy requests (Inbox › Privacy, 30 December 2026; docs/decisions/2026-12-30-privacy-requests.md). The terms promise
// everybody: "You can ask us for a copy of what we hold about you, or ask us to correct it or delete it … we answer within
// 30 days." A request that came by email was kept nowhere, so nothing counted the days.
//
//   GET  /api/control/privacy-requests          { items, waiting }
//   POST /api/control/privacy-requests/save     { id?, email, name?, what, other?, how, askedOn, note?, shopId? }
//   POST /api/control/privacy-requests/copy     { id, french? } -> { name, html }: all that is held about them, as one page to read and send
//   POST /api/control/privacy-requests/plan     { id } -> { goes, stays, blockers }: what deleting takes away, what stays, what is in the way
//   POST /api/control/privacy-requests/stop     { id }   no more news by email
//   POST /api/control/privacy-requests/erase    { id, confirmEmail }
//   POST /api/control/privacy-requests/close    { id, words, tell, french?, withCopy? }
//   POST /api/control/privacy-requests/open     { id }
//
// A row (`privacyRequests/<id>`, never readable from a browser): { id, email, name, what, other, how, askedOn, dueOn, note,
//   shopId, state: "open" | "done", copiedAt, stopped: { at, by, shops, line } | null,
//   erased: { at, by, finished, and true for each part that went } | null, answer: { at, by, words, told, copy? } | null, history }
// It is the proof that a request was answered. KEEP_DAYS after that, the name, the address and the words go; what was
// asked and when stays. A person who asked to be deleted is only ever kept here, by their address, until then.
//
// Clients passed in: `everything(email)` (peopleDesk.js), `forget` { plan, run } (forgetPerson.js), `stopNews(email)`
// (stopNewsFor below), `store`, `email`, `registry`, `activity`
import { randomBytes } from "node:crypto";
import { ControlError, EASTERN_TIME, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { copyLines, copyPage } from "./personCopy.js";
import { STOPS_RECORD } from "./letterPeople.js";
import { setNews } from "../accounts/news.js";
import { inviteId } from "../waitlist/invites.js";

const DAY = 86_400_000;
/** What the terms promise (terms/terms.js, and privacy law here). */
export const ANSWER_DAYS = 30;
/** Said on Today when this few days are left. */
export const SOON_DAYS = 7;
export const KEEP_DAYS = 730;
export const ASKS = Object.freeze(["copy", "correct", "delete", "stop", "shopper", "other"]);
export const WAYS = Object.freeze(["email", "account", "letter", "phone", "other"]);

const ADDRESS = /^[^\s@<>"',;/]+@[^\s@<>"',;/]+\.[^\s@<>"',;/]+$/;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, most) : "");
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
export const dueAfter = (askedOn) => new Date(Date.parse(`${askedOn}T12:00:00Z`) + ANSWER_DAYS * DAY).toISOString().slice(0, 10);

export function createPrivacyDesk({ admins, registry, store, everything, forget, stopNews, email, emailLog = null, activity = null, platform = "Colophon", now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  // The owner's own day: an evening in Toronto is already tomorrow in UTC, and a deadline can't be a day out.
  const dayHere = new Intl.DateTimeFormat("en-CA", { timeZone: EASTERN_TIME, year: "numeric", month: "2-digit", day: "2-digit" });
  const today = () => dayHere.format(now());
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That request isn't there any more."); })();
  const step = (row, by, what) => [...(row.history ?? []), { at: at(), by, what }].slice(-40);
  const record = (by, what, row) => activity?.record(activityEntry({ at: at(), by, what, ...(row.shopId ? { shopId: row.shopId } : {}), detail: { id: row.id, about: row.what } }));
  const daysLeft = (row) => Math.round((Date.parse(`${row.dueOn}T12:00:00Z`) - Date.parse(`${today()}T12:00:00Z`)) / DAY);
  const stillOpen = (row) => { if (row.state === "done") throw new ControlError(409, "That request is answered. Open it again first."); return row; };
  /** A part that couldn't be read is never taken for nothing held. */
  const readable = async (work) => { try { return await work(); } catch { throw new ControlError(502, "What’s held about them couldn’t all be read just now. Try again in a minute."); } };

  return {
    async read(claims) {
      mine(claims);
      const names = new Map((await registry.listShops()).map((row) => [row.shopId, row.pressName ?? row.shopId]));
      const items = (await store.list()).map((row) => ({ ...row, shopName: row.shopId ? names.get(row.shopId) ?? row.shopId : null, left: row.state === "open" ? daysLeft(row) : null }))
        .sort((a, b) => (a.state === b.state ? (a.state === "open" ? a.dueOn.localeCompare(b.dueOn) : String(b.answer?.at ?? "").localeCompare(String(a.answer?.at ?? ""))) : a.state === "open" ? -1 : 1));
      return { items, shops: [...names].map(([shopId, name]) => ({ shopId, name })).sort((a, b) => a.name.localeCompare(b.name)), today: today(), waiting: items.filter((row) => row.state === "open").length };
    },

    async save(claims, input = {}) {
      const by = mine(claims);
      const address = line(input.email, 200).toLowerCase();
      if (!ADDRESS.test(address)) throw new ControlError(400, "Type the email address they asked from.");
      if (!ASKS.includes(input.what)) throw new ControlError(400, "Pick what they ask for.");
      const other = input.what === "other" ? line(input.other, 160) : "";
      if (input.what === "other" && !other) throw new ControlError(400, "Say in a few words what they ask for.");
      if (!WAYS.includes(input.how)) throw new ControlError(400, "Pick how they asked.");
      if (!isDay(input.askedOn) || input.askedOn > today()) throw new ControlError(400, "Pick the day they asked. The 30 days count from it.");
      const shopId = input.what === "shopper" && input.shopId ? (await registry.getShop(String(input.shopId)))?.shopId ?? null : null;
      if (input.what === "shopper" && !shopId) throw new ControlError(400, "Pick the shop they bought from. It answers for its own customers.");
      const fields = { email: address, name: line(input.name, 100), what: input.what, other, how: input.how, askedOn: input.askedOn, dueOn: dueAfter(input.askedOn), note: text(input.note, 2000), shopId };
      if (input.id) {
        const before = stillOpen(await need(input.id));
        if (before.erased && (before.email !== address || before.what !== input.what)) throw new ControlError(409, `${before.email} was deleted on this request. Add a new one for anything else.`);
        await store.update(input.id, (was) => (was ? { ...was, ...fields, ...(was.email === address ? {} : { copiedAt: null, stopped: null }), history: step(was, by, "changed") } : null));
        return { id: input.id };
      }
      const same = (await store.list()).find((row) => row.state === "open" && row.email === address && row.what === input.what && row.askedOn === input.askedOn);
      if (same) return { id: same.id };
      const id = newId();
      const row = { id, ...fields, state: "open", copiedAt: null, stopped: null, erased: null, answer: null, savedAt: at(), history: [{ at: at(), by, what: "came" }] };
      await store.create(id, row);
      await record(by, "privacy-asked", row);
      return { id };
    },

    async copy(claims, { id, french = false } = {}) {
      const by = mine(claims);
      const row = stillOpen(await need(id));
      const html = copyPage({ person: await everything(row.email), name: row.name, madeOn: today(), platform, french: french === true });
      await store.update(id, (was) => (was ? { ...was, copiedAt: at(), history: step(was, by, "copied") } : null));
      await record(by, "privacy-copied", row);
      return { name: `what-we-hold-${today()}.html`, html };
    },

    async plan(claims, { id } = {}) {
      mine(claims);
      const row = stillOpen(await need(id));
      return readable(() => forget.plan(row.email));
    },

    /** No more news by email: for each shop they own, and as somebody on the waiting list. */
    async stop(claims, { id } = {}) {
      const by = mine(claims);
      const row = stillOpen(await need(id));
      if (row.what !== "stop") throw new ControlError(409, "They didn't ask for that.");
      const done = await stopNews(row.email, { at: at() });
      await store.update(id, (was) => (was ? { ...was, stopped: { at: at(), by, ...done }, history: step(was, by, "stopped") } : null));
      await record(by, "privacy-news-stopped", row);
      return { id, ...done };
    },

    /** Everything about them that has no reason to stay (forgetPerson.js). What each press did is kept as it is done. */
    async erase(claims, { id, confirmEmail } = {}) {
      const by = mine(claims);
      const row = stillOpen(await need(id));
      if (row.what !== "delete") throw new ControlError(409, "They didn't ask to be deleted.");
      if (line(confirmEmail, 200).toLowerCase() !== row.email) throw new ControlError(400, "Type their email address exactly, to confirm.");
      const plan = await readable(() => forget.plan(row.email));
      if (plan.blockers.length) throw new ControlError(409, plan.blockers.map((one) => one.words).join(" "));
      const did = (what, value = true) => store.update(id, (was) => (was ? { ...was, erased: { ...was.erased, finished: false, at: at(), by, [what]: value } } : null));
      // What the letter to them says is kept, as it was found before anything went.
      await did("stays", [...new Set([...(row.erased?.stays ?? []), ...plan.stays])]);
      try { await forget.run(row.email, did, row.erased?.uids ?? []); } catch (failure) {
        console.error(`deleting for request ${id} stopped:`, failure?.message ?? failure);
        throw new ControlError(502, "It stopped partway. Press Delete again to finish it.");
      }
      // Which sign-ins it was isn't kept once they are gone.
      const kept = await store.update(id, (was) => { if (!was) return null; const { uids: _gone, ...erased } = was.erased ?? {}; return { ...was, erased: { ...erased, at: at(), by, finished: true }, history: step(was, by, "erased") }; });
      await record(by, "privacy-erased", row);
      return { id, erased: kept?.erased ?? null };
    },

    /** `withCopy` puts everything held about them at the end of the email, read again as it goes. */
    async close(claims, { id, words = "", tell = true, french = false, withCopy = false } = {}) {
      const by = mine(claims);
      const row = await need(id);
      if (row.state === "done") return { id, state: "done", told: Boolean(row.answer?.told) };
      const said = text(words, 5000);
      if (!said && row.what === "delete" && !row.erased?.finished && (await readable(() => forget.plan(row.email))).goes.length) throw new ControlError(409, "Delete them first, or say why you can't.");
      if (!said && row.what === "stop" && !row.stopped) throw new ControlError(409, "Stop their news first, or say why you can't.");
      if (tell && said.length < 20) throw new ControlError(400, "Write them an answer.");
      // The answer first: a request isn't answered until its email is on its way.
      let went = said;
      if (tell) {
        const copy = withCopy === true ? copyLines(await everything(row.email), { platform, french: french === true }) : [];
        const key = `privacy-answer-${id}-${(row.history ?? []).filter((h) => h.what === "opened").length}`;
        // Kept as it goes: when it left but saving it failed, a second press says what they really got.
        const was = row.going?.key === key ? row.going : null;
        await store.update(id, (now) => (now ? { ...now, going: { key, words: said } } : null));
        let sent;
        try { sent = await email.sendPlatform({ kind: "privacy-answer", to: row.email, language: french ? "fr" : "en", data: { words: said, copy }, idempotencyKey: key }); } catch (failure) { throw new ControlError(502, `The answer didn't go, so the request stays open: ${failure.message}`); }
        if (sent?.alreadySent && was) went = was.words;
      }
      await store.update(id, (was) => (was ? { ...was, state: "done", going: null, answer: { at: at(), by, words: went, told: Boolean(tell), ...(tell && withCopy === true ? { copy: true } : {}) }, history: step(was, by, "answered") } : null));
      await record(by, "privacy-answered", row);
      return { id, state: "done", told: Boolean(tell) };
    },

    async open(claims, { id } = {}) {
      const by = mine(claims);
      const row = await need(id);
      if (!row.email) throw new ControlError(409, "Who asked was forgotten, two years after it was answered.");
      if (row.state === "done") { await store.update(id, (was) => ({ ...was, state: "open", answer: null, history: step(was, by, "opened") })); await record(by, "privacy-opened", row); }
      return { id, state: "open" };
    },

    /** For Coming up: every open one, on its last day. */
    async due() { return (await store.list()).filter((row) => row.state === "open").map((row) => ({ id: row.id, on: row.dueOn, what: row.what, who: row.name || row.email })); },
    /** For Today: the ones with a week left or less. */
    async waiting() { return (await store.list()).filter((row) => row.state === "open" && daysLeft(row) <= SOON_DAYS).map((row) => ({ id: row.id, what: row.what, on: row.dueOn, left: daysLeft(row) })); },
    /** The daily look: who asked is forgotten KEEP_DAYS after the answer. */
    async forget() {
      const before = new Date(now().getTime() - KEEP_DAYS * DAY).toISOString();
      for (const row of await store.list()) {
        if (row.state !== "done" || !row.email || !(row.answer?.at < before)) continue;
        // The emails that told them carry their address too. Not while a newer request of theirs still leans on them.
        if (emailLog) for (const sent of await emailLog.listByAddress(row.email, { limit: 2000 })) if (sent.at < before && ["privacy-answer", "account-deleted"].includes(sent.kind)) await emailLog.remove(sent.key);
        await store.update(row.id, (was) => ({ ...was, email: "", name: "", note: "", other: "", answer: { ...was.answer, words: "" } }));
      }
    },
  };
}

/** Stops Colophon's news for one address: the shops it owns (accounts/news.js) and its place on the waiting list (letterPeople.js). */
export function stopNewsFor({ registry, auditLog, state, waitlist }) {
  return async (address, { at }) => {
    const same = (value) => String(value ?? "").trim().toLowerCase() === address;
    let shops = 0;
    for (const row of await registry.listShops()) {
      if (!same(row.ownerEmail) || row.status === "deleted") continue;
      await setNews({ registry, auditLog, shopId: row.shopId, on: false, how: "privacy", at });
      shops += 1;
    }
    const line = (await waitlist.list()).some((row) => same(row.email));
    if (line) await state.change(STOPS_RECORD, (row) => ({ people: { ...row?.people, [`w-${inviteId(address)}`]: at } }));
    return { shops, line };
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const privacyRoutes = (desk) => ({
  "GET /api/control/privacy-requests": (claims) => desk.read(claims),
  ...Object.fromEntries(["save", "copy", "plan", "stop", "erase", "close", "open"].map((name) => [`POST /api/control/privacy-requests/${name}`, (claims, request) => desk[name](claims, body(request))])),
});
