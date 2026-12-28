// The morning email to the platform owner (28 December 2026): what needs a person today, in Today's own words, and what
// Autopilot did since yesterday. Nothing to say, nothing sent. Its switch is on Emails, with the Monday one.
// Safe to run twice: the email's key is the day.
//
//   today()            what Today reads (controlRoom.js today): { needs, faces?, owners, unread? }
//   more               { testShops, emails, asks }: what Today reads from three other pages, each () => its answer
//   shops()            the registry's rows, for their names
//   doneSince(iso)     what Autopilot did by itself (autopilot.js)
import { buildTodo, moreNeeds } from "./todo.js";

export const MORNING_NOTE = "morning-note";
/** At most this many lines are written out; the rest are counted. */
export const NOTE_LINES = 6;
const DAY = 86_400_000;
/** The days and times in it are the owner's, wherever the server is. */
export const ZONE = "America/Toronto";
const saying = (options) => (iso) => new Date(iso).toLocaleString("en", { timeZone: ZONE, ...options });
const WORDS = { when: saying({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), dateOnly: saying({ month: "long", day: "numeric" }) };

/** What the note says. `blind`: something couldn't be read, so an empty list isn't good news. `did` is one line a job: "Close questions that are settled: 3". */
export function noteOf({ today, more = {}, shops = [], done = [], blind = false, now }) {
  const { update, emails, approvals } = moreNeeds({ ...more, ...WORDS });
  const tests = new Set(shops.filter((r) => r.testShop === true).map((r) => r.shopId));
  const needs = [update, ...emails, ...(today.needs ?? []), ...approvals].filter((need) => need && !tests.has(need.shopId));
  const items = buildTodo({ zone: ZONE, needs, shops: shops.map((r) => ({ shopId: r.shopId, name: r.pressName, website: r.website })), owners: today.owners ?? {}, now });
  const jobs = new Map();
  for (const row of done) jobs.set(row.jobTitle, [...(jobs.get(row.jobTitle) ?? []), row]);
  return {
    blind: blind || Boolean(today.unread?.length), count: items.length, lines: items.slice(0, NOTE_LINES).map((item) => ({ title: item.title, why: item.why ?? "" })),
    done: done.length, did: [...jobs].map(([title, rows]) => (rows.length === 1 ? `${title}: ${rows[0].title}` : `${title}: ${rows.length}`)),
  };
}

export function createMorningNote({ today, more = {}, shops, doneSince, email, to, link, now = () => new Date() }) {
  return {
    async run() {
      if (!to) throw new Error("neither PLATFORM_ADMIN_EMAIL nor HEALTH_ALERT_TO is set, so the morning email has nobody to go to");
      const at = now();
      const [read, rows, done] = await Promise.all([today(), shops(), doneSince(new Date(at.getTime() - DAY).toISOString())]);
      let blind = false;
      const found = Object.fromEntries(await Promise.all(Object.entries(more).map(async ([name, look]) => [name, await look().catch(() => { blind = true; return null; })])));
      const data = noteOf({ today: read, more: found, shops: rows, done, blind, now: at });
      if (!data.count && !data.done && !data.blind) return { sent: false, summary: "nothing to say this morning" };
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(at);
      await email.sendPlatform({ kind: MORNING_NOTE, to, idempotencyKey: `${MORNING_NOTE}-${day}`, data: { ...data, link } });
      return { sent: true, summary: `${data.count} to look at, ${data.done} done by itself` };
    },
  };
}
