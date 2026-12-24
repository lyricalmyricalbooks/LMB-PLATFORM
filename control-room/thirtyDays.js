// The last 30 days, one square a day (control-room/README.md "Redesign four", step 3): shops' websites, checkout,
// emails, backups and the daily jobs. Behind the scenes draws them as strips.
//
// The health checks run every 15 minutes; each run looks at what is wrong and adds it to today's record (`recordDay`),
// so a day keeps every trouble it had even after it was fixed. One small record for the whole platform, written only
// when something new went wrong or a new day began:
//
//   platformState/thirtyDays { days: { "2026-12-22": { websites: ["lantern-zines"], checkout: [], emails: [],
//                              backups: [], jobs: [] } } }
//
// A day with no record was before this began, or nothing ran that day: it is drawn as "not looked at", never as fine.
// Test shops never count.
import { adminOf } from "./controlRoom.js";
import { dayKey } from "./incomeHistory.js";

export const THIRTY_DAYS = "thirtyDays";
export const DAYS_KEPT = 30;
const DAY = 86_400_000;
export const STRIPS = Object.freeze(["websites", "checkout", "emails", "backups", "jobs"]);

const counted = (rows) => rows.filter((row) => row?.testShop !== true && row.status === "live" && !row.closure && row.closing?.stage !== "deleted");
const mainOf = (row) => row.mainDomain ?? row.domains?.find((d) => d && !d.free && !d.redirectTo && !d.former)?.name ?? null;
/** The shop's own web address that stopped opening it, or null. */
export const brokenAddress = (row) => (row.domains ?? []).find((d) => d?.brokeAt && !d.free && (d.name === mainOf(row) || row.standInFor?.domain === d.name))?.name ?? null;
/** A job in trouble: its last run failed, or it is late. One that never ran isn't (nothing calls it yet), nor one waiting for a switch or for email (services/jobs). */
export const jobTrouble = (job) => !job.never && !job.waitsOn && (job.late || job.lastRun?.ok === false);

/** What is wrong now: for each strip, the shops (or jobs) in trouble. `jobs` null when they weren't read. */
export function troubleNow({ rows = [], jobs = null } = {}) {
  const shops = counted(rows);
  const failing = (name) => (row) => row.health?.checks?.[name]?.ok === false;
  const ids = (list) => list.map((row) => row.shopId).sort();
  return {
    websites: ids(shops.filter((row) => failing("pages")(row) || brokenAddress(row))),
    checkout: ids(shops.filter(failing("checkout"))),
    emails: ids(shops.filter((row) => row.newsletterPaused)),
    backups: ids(shops.filter(failing("backup"))),
    ...(jobs ? { jobs: jobs.filter(jobTrouble).map((job) => job.name).sort() } : {}),
  };
}

/** Adds what is wrong now to today's record. Writes only when it says something new. */
export async function recordDay({ rows, jobs = null, state, now = new Date() }) {
  const day = dayKey(now);
  const saved = (await state.get(THIRTY_DAYS))?.days ?? {};
  const before = saved[day] ?? {};
  const today = { ...before };
  for (const [strip, ids] of Object.entries(troubleNow({ rows, jobs }))) today[strip] = [...new Set([...(before[strip] ?? []), ...ids])].sort();
  if (saved[day] && JSON.stringify(today) === JSON.stringify(before)) return { day, written: false };
  const oldest = dayKey(new Date(now.getTime() - DAYS_KEPT * DAY));
  const days = Object.fromEntries(Object.entries({ ...saved, [day]: today }).filter(([key]) => key > oldest).sort(([a], [b]) => (a < b ? -1 : 1)));
  await state.set(THIRTY_DAYS, { days });
  return { day, written: true };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (names) => (names.length < 3 ? names.join(" and ") : `${names[0]} and ${names.length - 1} others`);

/** The five strips, each with how it is now in plain words, and the one line at the top of the page. */
export function runningView({ rows = [], jobs = null, emails = null, saved = {}, now = new Date() }) {
  const shops = counted(rows);
  const nameOf = new Map(rows.map((row) => [row.shopId, row.pressName ?? row.shopId]));
  const wrong = troubleNow({ rows, jobs });
  const keys = Array.from({ length: DAYS_KEPT }, (_, i) => dayKey(new Date(now.getTime() - (DAYS_KEPT - 1 - i) * DAY)));
  const names = (ids) => list(ids.map((id) => nameOf.get(id) ?? id));
  const checked = shops.map((row) => row.health?.checkedAt).filter(Boolean).sort().at(-1) ?? null;
  const lookedAt = shops.some((row) => row.health?.checks);
  const strip = (id, name, go, now_, ids) => ({
    id, name, go,
    level: ids === undefined ? "none" : ids.length ? "bad" : "good",
    words: now_,
    days: keys.map((day, i) => {
      const past = saved[day]?.[id];
      // Today's square also shows what is wrong this minute, before the next check writes it down.
      const bad = i === keys.length - 1 ? [...new Set([...(past ?? []), ...(ids ?? [])])] : past;
      if (!bad || (i === keys.length - 1 && !past && !ids)) return { day, state: "none" };
      return bad.length ? { day, state: "bad", who: id === "jobs" ? plural(bad.length, "job") : names(bad) } : { day, state: "good" };
    }),
  });
  const down = wrong.websites;
  const address = down.length === 1 ? brokenAddress(rows.find((row) => row.shopId === down[0])) : null;
  const ran = jobs?.filter((job) => !job.never && !job.waitsOn) ?? [];
  const forEmail = jobs?.filter((job) => job.waitsOn === "email").length ?? 0;
  const strips = [
    strip("websites", "Shops’ websites", "domains-watch", !lookedAt ? "Not checked yet" : down.length ? `${names(down)} ${down.length === 1 ? "is" : "are"} down` : shops.length === 1 ? "Open right now" : `All ${shops.length} open right now`, lookedAt ? down : undefined),
    strip("checkout", "Checkout", "shops", !lookedAt ? "Not checked yet" : wrong.checkout.length ? `Not working at ${names(wrong.checkout)}` : "Open right now", lookedAt ? wrong.checkout : undefined),
    strip("emails", "Emails", "deliverability", wrong.emails.length ? `${names(wrong.emails)}: newsletter stopped` : emails ? `${emails.sent.toLocaleString("en-CA")} sent this week` : "Going out", wrong.emails),
    strip("backups", "Backups", "backups", !lookedAt ? "Not checked yet" : wrong.backups.length ? `${names(wrong.backups)} ${wrong.backups.length === 1 ? "has" : "have"} no fresh copy` : "Last night, all shops", lookedAt ? wrong.backups : undefined),
    strip("jobs", "Daily jobs", "automatic", !jobs ? "Couldn’t be read" : !ran.length ? "None has run yet" : wrong.jobs.length ? `${plural(wrong.jobs.length, "job")} ${wrong.jobs.length === 1 ? "needs" : "need"} a look` : `${ran.length} ran on time${forEmail ? `, ${forEmail} ${forEmail === 1 ? "waits" : "wait"} for email` : ""}`, ran.length ? wrong.jobs : undefined),
  ];
  const trouble = strips.filter((s) => s.level === "bad");
  const first = (n, one, many) => (n === 1 ? `One ${one}` : `${n} ${many}`);
  const said = {
    websites: address && down.length === 1 ? "One web address is down." : `${first(down.length, "website is", "websites are")} down.`,
    checkout: `Checkout isn’t working at ${plural(wrong.checkout.length, "shop")}.`,
    emails: `${first(wrong.emails.length, "newsletter has", "newsletters have")} stopped.`,
    backups: `${first(wrong.backups.length, "shop has", "shops have")} no fresh backup.`,
    jobs: `${first(wrong.jobs?.length ?? 0, "daily job needs", "daily jobs need")} a look.`,
  };
  return {
    checkedAt: checked, strips,
    line: !trouble.length ? (lookedAt ? "Everything is running." : "The first check hasn’t run yet.")
      : trouble.length === 1 ? `${said[trouble[0].id]} The rest is running.` : `${trouble.length} things need a look. The rest is running.`,
  };
}

export function createThirtyDays({ admins, registry, platformState, jobs = null, delivery = null, now = () => new Date() }) {
  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, saved, jobRows] = await Promise.all([
        registry.listShops(), platformState.get(THIRTY_DAYS), jobs ? jobs.jobsStatus({ newestOnly: true }).catch(() => null) : null,
      ]);
      const sent = delivery ? await Promise.all(counted(rows).map((row) => delivery(row.shopId).then((d) => Number(d?.email?.sent) || 0, () => 0))) : null;
      return runningView({ rows, jobs: jobRows, emails: sent ? { sent: sent.reduce((a, b) => a + b, 0) } : null, saved: saved?.days ?? {}, now: now() });
    },
  };
}

//   GET /api/control/running   the five 30-day strips and how each is now (read only)
export function thirtyDaysRoutes(desk) {
  return { "GET /api/control/running": (claims) => desk.view(claims) };
}
