// Planned work (control room, 26 December 2026): telling shops before something will be slow or closed, instead of after.
// It shows on the public status page from the moment it is saved until it is over, in English and French, and every open
// shop can be emailed with the time in its own time zone. Behind the scenes › Emergency (ui/plannedWorkUi.js).
//
//   GET  /api/control/planned-work          { items: [...] }  coming and under way, soonest first
//   POST /api/control/planned-work/save     { what, other?, note?, startsAt, minutes, tell } -> { id, told }
//   POST /api/control/planned-work/longer   { id, minutes }   it takes longer: the status page says so
//   POST /api/control/planned-work/done     { id }            finished early
//   POST /api/control/planned-work/off      { id } -> { told }   called off; the shops told hear so
//
// Kept in platformState/plannedWork: { items: [{ id, what, words, wordsFr, note, startsAt, endsAt, by, told: [shopId], off? }] }
import { createHash } from "node:crypto";
import { ControlError, EASTERN_TIME, adminOf, realTimeZone } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { shopEnded } from "./closure.js";
import { NOTICE_WORDS as NOTICE } from "./plannedWords.js";

export const PLANNED_RECORD = "plannedWork";
const MINUTE = 60_000;
const DAY = 86_400_000;
const KEEP = 60;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");

/** What anyone may read (status/publish.js): never who wrote it or who was told. */
export function publicPlanned(items, { now = () => new Date() } = {}) {
  const ms = now().getTime();
  return (Array.isArray(items) ? items : []).filter((i) => !i.off && Date.parse(i.endsAt) > ms).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5)
    .map(({ startsAt, endsAt, words, wordsFr, note }) => ({ startsAt, endsAt, words, wordsFr, note: note ?? "" }));
}

export function createPlannedWork({ admins, registry, state, email, settings, republish = async () => {}, activity = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  const read = async () => ((await state.get(PLANNED_RECORD))?.items ?? []);
  const write = (items) => state.set(PLANNED_RECORD, { items: items.slice(0, KEEP) });
  const record = (by, what, detail) => activity?.record(activityEntry({ at: at(), by, what, detail }));
  const shown = () => Promise.resolve(republish()).catch(() => null);

  async function find(id) {
    const items = await read();
    const item = items.find((i) => i.id === id);
    if (!item || item.off || Date.parse(item.endsAt) <= now().getTime()) throw new ControlError(404, "That planned work is already over.");
    return { items, item };
  }

  /** One email per shop, in its own time zone. One that can't go out never stops the rest. */
  async function send(kind, item, rows) {
    const told = [];
    const base = (typeof settings === "function" ? await settings() : settings).platformUrl;
    for (const row of rows) {
      try {
        await email.sendPlatform({
          kind, to: row.ownerEmail, shopId: row.shopId, idempotencyKey: `${kind}/${item.id}/${row.shopId}`, ...(kind === "work-planned" ? { until: item.endsAt } : {}),
          data: { pressName: row.pressName ?? row.shopId, words: item.words, wordsFr: item.wordsFr, note: item.note, startsAt: item.startsAt, endsAt: item.endsAt, zone: realTimeZone(row.timeZone) ?? EASTERN_TIME, link: `${base}/status/` },
        });
        told.push(row.shopId);
      } catch { /* the sent log shows it */ }
    }
    return told;
  }
  /** A shop whose "planned work" email is still waiting to go never hears of work that is over or called off. */
  const forget = (id) => Promise.resolve().then(() => email.dropWaiting?.(`work-planned/${id}/`)).catch((error) => console.error("a waiting planned-work email couldn't be taken off:", error?.message ?? error));
  const openShops = async () => (await registry.listShops()).filter((row) => row?.status === "live" && row.ownerEmail && row.testShop !== true && !shopEnded(row));

  async function change(claims, id, what, work) {
    const by = adminOf(claims, admins, now().getTime());
    const { items, item } = await find(id);
    const next = work(item);
    await write(items.map((i) => (i === item ? next : i)));
    await shown();
    await record(by, what, { words: item.words });
    return next;
  }

  return {
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      const ms = now().getTime();
      return { items: (await read()).filter((i) => !i.off && Date.parse(i.endsAt) > ms).sort((a, b) => a.startsAt.localeCompare(b.startsAt)), shops: (await openShops()).length };
    },

    async save(claims, { what, other = "", note = "", startsAt, minutes, tell = false } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!Object.hasOwn(NOTICE, what ?? "")) throw new ControlError(400, "Pick what shops will notice.");
      const own = line(other, 300);
      if (what === "other" && own.length < 5) throw new ControlError(400, "Say what shops will notice.");
      const start = Date.parse(startsAt ?? "");
      if (!Number.isFinite(start) || start < now().getTime() - 5 * MINUTE) throw new ControlError(400, "Pick a time that is still to come.");
      if (start > now().getTime() + 90 * DAY) throw new ControlError(400, "Pick a day in the next three months.");
      const long = Number(minutes);
      if (!Number.isInteger(long) || long < 5 || long > 24 * 60) throw new ControlError(400, "Pick how long it takes, up to a day.");
      const [, words, wordsFr] = what === "other" ? ["", own, own] : NOTICE[what];
      const begins = new Date(start).toISOString();
      // The same work saved twice (a double press) is one: its emails keep their keys too.
      const id = createHash("sha256").update(`${what} ${own} ${begins} ${long}`).digest("hex").slice(0, 12);
      const items = await read();
      const was = items.find((i) => i.id === id && !i.off);
      let item = was ?? { id: items.some((i) => i.id === id) ? `${id}-${now().getTime().toString(36)}` : id, what, words, wordsFr, note: line(note, 300), startsAt: begins, endsAt: new Date(start + long * MINUTE).toISOString(), by, savedAt: at(), told: [] };
      if (!was) { await write([item, ...items]); await shown(); await record(by, "work-planned", { words, on: begins }); }
      if (tell) {
        const told = await send("work-planned", item, (await openShops()).filter((row) => !item.told.includes(row.shopId)));
        item = { ...item, tell: true, told: [...new Set([...item.told, ...told])] };
        await write((await read()).map((i) => (i.id === item.id ? { ...i, tell: true, told: item.told } : i)));
      }
      return { id: item.id, told: item.told.length };
    },

    async longer(claims, { id, minutes } = {}) {
      if (![15, 30, 60, 120].includes(minutes)) throw new ControlError(400, "Pick how much longer.");
      const item = await change(claims, id, "work-longer", (i) => ({ ...i, endsAt: new Date(Date.parse(i.endsAt) + minutes * MINUTE).toISOString() }));
      return { id, endsAt: item.endsAt };
    },
    async done(claims, { id } = {}) {
      await change(claims, id, "work-done", (i) => ({ ...i, endsAt: at() }));
      await forget(id);
      return { id };
    },
    async off(claims, { id } = {}) {
      const item = await change(claims, id, "work-off", (i) => ({ ...i, off: at() }));
      await forget(id);
      // Told at once, or later when its email had waited (services/email/waiting.js).
      const heard = async (row) => item.told.includes(row.shopId) || Boolean(await email.went?.(`work-planned/${id}/${row.shopId}`));
      const rows = [];
      if (item.tell || item.told.length) for (const row of await openShops()) if (await heard(row)) rows.push(row);
      const told = rows.length ? await send("work-off", item, rows) : [];
      return { id, told: told.length };
    },

    /** For Coming up. */
    upcoming: async () => publicPlanned(await read(), { now }),
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const plannedWorkRoutes = (work) => ({
  "GET /api/control/planned-work": (claims) => work.list(claims),
  ...Object.fromEntries(["save", "longer", "done", "off"].map((name) => [`POST /api/control/planned-work/${name}`, (claims, request) => work[name](claims, body(request))])),
});
