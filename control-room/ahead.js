// Coming up (control room, 26 December 2026): the next three months in one place. Trials ending, bills going out, shops
// leaving or coming back from a break, web addresses running out, emails you set to go, people and shops you asked to be
// reminded of, closed shops whose time is up, and dates of your own (a tax return, a fair, a renewal).
//
// Read only from what the platform already keeps, except your own dates, which live in platformState/own-dates and come
// to Today's list when their day is here.
//
//   GET  /api/control/ahead               { items: [{ id, kind, at | on, title, words, shopId?, name?, website?, go? }], dates }
//   POST /api/control/ahead/save          { id?, title, on, note?, every? }   every: "", month, quarter or year; on "" is any time
//   POST /api/control/ahead/done          { id }   gone, or moved on to its next turn when it repeats
//   POST /api/control/ahead/remove        { id }
import { randomBytes } from "node:crypto";
import { ControlError, adminOf, adminRoleOf } from "./controlRoom.js";
import { clockWords, ownerOf } from "./todo.js";

const DAY = 86_400_000;
export const AHEAD_DAYS = 92;
const DOC = "own-dates";
const MOST_DATES = 200;
export const EVERY = Object.freeze({ month: 1, quarter: 3, year: 12 });

const isDay = (on) => /^\d{4}-\d{2}-\d{2}$/.test(on ?? "") && Number.isFinite(Date.parse(`${on}T12:00:00Z`)) && new Date(`${on}T12:00:00Z`).toISOString().slice(0, 10) === on;
const oneLine = (value, most) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, most);
/** Your own day starts at 04:00 UTC, as reminders do (reminders.js). */
const started = (on, nowMs) => Date.parse(`${on}T04:00:00Z`) <= nowMs;

/** The same day `months` on; the 31st becomes the last day of a shorter month, and goes back to the 31st after it. */
export function nextTurn({ on, every, first = on }) {
  const day = Number(first.slice(8, 10));
  const [y, m] = on.split("-").map(Number);
  const month = m - 1 + EVERY[every];
  const last = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, month, Math.min(day, last))).toISOString().slice(0, 10);
}

/** Everything ahead of `nowMs`, soonest first. `at` is a moment, `on` a plain day: the page puts both on your calendar. */
export function comingUp({ rows = [], letters = [], people = [], disputes = [], planned = [], renewals = [], privacy = [], dates = [], nowMs }) {
  const until = nowMs + AHEAD_DAYS * DAY;
  const items = [];
  const moment = (value) => { const ms = Date.parse(value ?? ""); return ms >= nowMs - DAY && ms <= until ? new Date(ms).toISOString() : null; };
  const add = (kind, id, when, item) => { if (when) items.push({ id: `${kind}/${id}`, kind, ...(when.length === 10 ? { on: when } : { at: when }), ...item }); };
  const day = (on) => (isDay(on) && Date.parse(`${on}T12:00:00Z`) >= nowMs - 60 * DAY && Date.parse(`${on}T12:00:00Z`) <= until ? on : null);
  for (const row of rows) {
    if (row.testShop === true || row.status !== "live") continue;
    const name = row.pressName || row.shopId;
    const shop = { shopId: row.shopId, name, website: row.website ?? null };
    const b = row.billing ?? {};
    const closed = Boolean(row.closure || b.access === "closed");
    if (row.closing?.stage === "closed") add("delete", row.shopId, moment(row.closing.deleteAfter), { ...shop, title: `${name} can be deleted`, words: "It closed, and the time its owner had to come back or take their data is up." });
    if (row.reminder?.on) add("reminder", row.shopId, day(row.reminder.on), { ...shop, title: `Come back to ${name}`, words: row.reminder.words || "You asked to be reminded." });
    if (closed) continue;
    if (b.cancelAtPeriodEnd) add("leaving", row.shopId, moment(b.endsAt ?? b.currentPeriodEnd ?? b.trialEnd), { ...shop, title: `${name} closes`, words: "Its owner cancelled. Everything is kept for a while after." });
    else if (b.status === "trialing") add("trial", row.shopId, moment(b.trialEnd), { ...shop, title: `${ownerOf(name)} free trial ends`, words: b.hasCard ? "It has a card, so its first bill goes out that day." : "No card yet. Without one it pauses that day.", card: b.hasCard === true });
    else if (["active", "past_due"].includes(b.status)) add("bill", row.shopId, moment(b.currentPeriodEnd), { ...shop, title: `${ownerOf(name)} bill`, words: b.hasCard === false ? "No card on file." : "Goes out by itself." });
    if (b.seasonPause?.resumeAt) add("back", row.shopId, moment(b.seasonPause.resumeAt), { ...shop, title: `${name} opens again`, words: "Its break is over that day." });
    for (const d of row.domains ?? []) if (d?.name && !d.free && !d.former && d.expiresAt) add("address", `${row.shopId}/${d.name}`, moment(d.expiresAt), { ...shop, title: `${d.name} runs out`, words: `${ownerOf(name)} web address. It renews where they bought it.` });
  }
  for (const letter of letters) if (letter.state === "waiting" && letter.when?.day) add("letter", letter.id, day(letter.when.day), { title: `“${letter.subject || "Your email"}” goes out`, words: `At ${clockWords(letter.when.time ?? "9:00")}, each shop’s own time.`, go: `messages/${letter.id}` });
  for (const c of renewals) add("renewal", c.id, day(c.on), { title: `${c.what} renews`, words: `${new Intl.NumberFormat("en", { style: "currency", currency: c.currency }).format(c.cents / 100).replace(/^\$/, "US$")}, once a year.`, go: "books" });
  for (const p of planned) add("work", p.startsAt, moment(p.startsAt), { title: "Planned work", words: p.words, go: "runbook" });
  for (const d of disputes) add("bank", d.id, moment(d.dueAt), { title: `${d.name} has to answer a bank`, words: "A shopper asked their bank for the money back.", go: "disputes" });
  for (const p of people) if (p.remindOn) add("reach", p.id, day(p.remindOn), { title: `Write to ${p.name}`, words: p.note || "From People to reach.", go: "reach" });
  for (const r of privacy) add("privacy", r.id, day(r.on), { title: r.who ? `Answer a privacy request from ${r.who}` : "Answer a privacy request", words: "The last of its 30 days.", go: `privacy/${r.id}` });
  for (const d of dates) add("own", d.id, day(d.on), { title: d.title, words: d.note || (d.every ? { month: "Every month", quarter: "Every three months", year: "Every year" }[d.every] : ""), own: d.id });
  const key = (item) => item.on ?? item.at;
  return items.sort((a, b) => key(a).localeCompare(key(b)) || a.title.localeCompare(b.title));
}

export function createAhead({ admins, registry, state, letters = null, people = null, disputes = null, planned = null, renewals = null, privacy = null, now = () => new Date() }) {
  const nowMs = () => now().getTime();
  const read = async () => (await state.get(DOC))?.dates ?? [];
  const write = (dates) => state.set(DOC, { dates });
  const quietly = async (work) => { try { return (await work?.()) ?? []; } catch { return null; } };
  async function change(claims, id, work) {
    adminOf(claims, admins, nowMs());
    const dates = await read();
    const found = dates.find((d) => d.id === id);
    if (!found) throw new ControlError(404, "That date isn't there any more.");
    const next = dates.flatMap((d) => (d === found ? work(d) : [d]));
    await write(next);
    return { date: next.find((d) => d.id === id) ?? null };
  }

  return {
    async list(claims) {
      adminOf(claims, admins, nowMs());
      const [rows, dates, sending, reach, banks, work, costs, asks] = await Promise.all([registry.listShops(), read(), quietly(letters), quietly(people), quietly(disputes), quietly(planned), quietly(renewals), quietly(privacy)]);
      const missing = [sending === null ? "your emails" : null, reach === null ? "people to reach" : null, banks === null ? "bank disputes" : null, work === null ? "planned work" : null, costs === null ? "your renewals" : null, asks === null ? "privacy requests" : null].filter(Boolean);
      // Privacy requests are the owner's alone (helpers.js), so a helper sees that one is due and never whose it is.
      return { items: comingUp({ rows, letters: sending ?? [], people: reach ?? [], disputes: banks ?? [], planned: work ?? [], renewals: costs ?? [], privacy: adminRoleOf(claims, admins, nowMs()).role !== "super-admin" ? (asks ?? []).map(({ who: _, ...ask }) => ask) : asks ?? [], dates, nowMs: nowMs() }), dates, missing };
    },
    async save(claims, { id = null, title, on, note = "", every = "" } = {}) {
      const by = adminOf(claims, admins, nowMs());
      const words = oneLine(title, 90);
      if (!words) throw new ControlError(400, "Write what the date is for.");
      // No day: it stands on Today's list from now until it's done.
      const anytime = on === "" || on === null;
      if (!anytime && !isDay(on)) throw new ControlError(400, "Pick a day.");
      if (every && !Object.hasOwn(EVERY, every)) throw new ControlError(400, "Pick how often again.");
      if (anytime && every) throw new ControlError(400, "Pick the first day, so it knows when to come back.");
      const dates = await read();
      const was = id ? dates.find((d) => d.id === id) : null;
      if (id && !was) throw new ControlError(404, "That date isn't there any more.");
      if (!was && dates.length >= MOST_DATES) throw new ControlError(409, `${MOST_DATES} dates is the most. Take off some you no longer need.`);
      // The words of a date changed while it stands on a shorter month's last day: it still goes back to the 31st.
      const first = was && was.on === on && (was.every ?? "") === every ? was.first ?? on : on;
      const date = { id: was?.id ?? randomBytes(6).toString("hex"), title: words, note: oneLine(note, 200), on: anytime ? "" : on, every: every || null, first: anytime ? "" : first, by, savedAt: now().toISOString() };
      await write(was ? dates.map((d) => (d === was ? date : d)) : [...dates, date]);
      return { date };
    },
    /** Done: a date that repeats moves on to its next turn after today; any other goes. */
    done: (claims, { id } = {}) => change(claims, id, (d) => {
      if (!d.every) return [];
      let on = nextTurn(d);
      while (started(on, nowMs())) on = nextTurn({ ...d, on });
      return [{ ...d, on }];
    }),
    remove: (claims, { id } = {}) => change(claims, id, () => []),
    /** For Today's list: your own dates whose day is here, and what has no day. */
    async due() {
      return (await read()).filter((d) => !d.on || started(d.on, nowMs())).map(({ id, title, note, on, every }) => ({ id, title, note, on, every }));
    },
  };
}

export function aheadRoutes(ahead) {
  const post = (path, name) => [`POST /api/control/ahead/${path}`, (claims, request) => ahead[name](claims, request.body && typeof request.body === "object" ? request.body : {})];
  return { "GET /api/control/ahead": (claims) => ahead.list(claims), ...Object.fromEntries([post("save", "save"), post("done", "done"), post("remove", "remove")]) };
}
