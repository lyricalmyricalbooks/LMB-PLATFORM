// The morning email to the platform owner (28 December 2026): what needs a person today, in Today's own words, and what
// Autopilot did since yesterday. Nothing to say, nothing sent. Its switch is on Emails, with the Monday one.
// Safe to run twice: the email's key is the day.
//
//   today()            what Today reads (controlRoom.js today): { needs, faces?, owners }
//   shops()            the registry's rows, for their names
//   doneSince(iso)     what Autopilot did by itself (autopilot.js)
import { buildTodo } from "./todo.js";

export const MORNING_NOTE = "morning-note";
/** At most this many lines are written out; the rest are counted. */
export const NOTE_LINES = 6;
const DAY = 86_400_000;

/** What the note says. `did` is one line a job: "Close questions that are settled: 3". */
export function noteOf({ today, shops = [], done = [], now }) {
  const items = buildTodo({ needs: today.needs ?? [], shops: shops.map((r) => ({ shopId: r.shopId, name: r.pressName, website: r.website })), owners: today.owners ?? {}, now });
  const jobs = new Map();
  for (const row of done) jobs.set(row.jobTitle, [...(jobs.get(row.jobTitle) ?? []), row]);
  return {
    count: items.length, lines: items.slice(0, NOTE_LINES).map((item) => ({ title: item.title, why: item.why ?? "" })),
    done: done.length, did: [...jobs].map(([title, rows]) => (rows.length === 1 ? `${title}: ${rows[0].title}` : `${title}: ${rows.length}`)),
  };
}

export function createMorningNote({ today, shops, doneSince, email, to, link, now = () => new Date() }) {
  return {
    async run() {
      if (!to) throw new Error("neither PLATFORM_ADMIN_EMAIL nor HEALTH_ALERT_TO is set, so the morning email has nobody to go to");
      const at = now();
      const [read, rows, done] = await Promise.all([today(), shops(), doneSince(new Date(at.getTime() - DAY).toISOString())]);
      const data = noteOf({ today: read, shops: rows, done, now: at });
      if (!data.count && !data.done) return { sent: false, summary: "nothing to say this morning" };
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(at);
      await email.sendPlatform({ kind: MORNING_NOTE, to, idempotencyKey: `${MORNING_NOTE}-${day}`, data: { ...data, link } });
      return { sent: true, summary: `${data.count} to look at, ${data.done} done by itself` };
    },
  };
}
