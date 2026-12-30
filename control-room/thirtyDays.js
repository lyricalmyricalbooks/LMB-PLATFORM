// The last 30 days, one square a day: shops' websites, checkout, emails, backups, the daily jobs, web addresses, errors
// and new shops. Behind the scenes draws each as a tile.
//
// The health checks run every 15 minutes; each run looks at what is wrong and adds it to today's record (`recordDay`),
// so a day keeps every trouble it had even after it was fixed. One small record for the whole platform, written only
// when something new went wrong or a new day began:
//
//   platformState/thirtyDays { days: { "2026-12-22": { websites: ["lantern-zines"], checkout: [], emails: [],
//                              backups: [], jobs: [], addresses: [], making: [] } } }
//
// Errors come from their own book, which already counts each day (services/errors/errorBook.js), so they aren't
// written here. A day is bad for new shops when the job that makes them failed or a sign-up got stuck (`making`).
//
// A day with no record was before this began, or nothing ran that day: it is drawn as "not looked at", never as fine.
// Test shops never count.
import { adminOf } from "./controlRoom.js";
import { TODAY_HITS } from "./errorsDesk.js";
import { dayKey } from "./incomeHistory.js";

export const THIRTY_DAYS = "thirtyDays";
export const DAYS_KEPT = 30;
const DAY = 86_400_000;
/** The job that makes new shops: a day it was in trouble was a day nobody could join. */
const MAKER = "shop-maker";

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
    addresses: ids(shops.filter(brokenAddress)),
    ...(jobs ? { jobs: jobs.filter(jobTrouble).map((job) => job.name).sort() } : {}),
  };
}

/** Adds what is wrong now to today's record. `stuck` are the sign-ups that stopped half way (setup/openingDoctor.js), null when they weren't read. Writes only when it says something new. */
export async function recordDay({ rows, jobs = null, stuck = null, state, now = new Date() }) {
  const day = dayKey(now);
  const saved = (await state.get(THIRTY_DAYS))?.days ?? {};
  const before = saved[day] ?? {};
  const today = { ...before };
  for (const [strip, ids] of Object.entries({ ...troubleNow({ rows, jobs }), ...(stuck ? { making: stuck.map((s) => s.shopId) } : {}) })) today[strip] = [...new Set([...(before[strip] ?? []), ...ids])].sort();
  if (saved[day] && JSON.stringify(today) === JSON.stringify(before)) return { day, written: false };
  const oldest = dayKey(new Date(now.getTime() - DAYS_KEPT * DAY));
  const days = Object.fromEntries(Object.entries({ ...saved, [day]: today }).filter(([key]) => key > oldest).sort(([a], [b]) => (a < b ? -1 : 1)));
  await state.set(THIRTY_DAYS, { days });
  return { day, written: true };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (names) => (names.length < 3 ? names.join(" and ") : `${names[0]} and ${names.length - 1} others`);

/**
 * What the errors' book says about each day: a day is bad when one error was met `TODAY_HITS` times. Days before the first
 * one kept were before the book began. `rows` null when it couldn't be read. The book counts by UTC days, like the Errors page.
 */
function errorDays(rows, now) {
  if (!rows) return { now: undefined, today: 0, on: () => undefined };
  const keys = Array.from({ length: DAYS_KEPT }, (_, i) => new Date(now.getTime() - (DAYS_KEPT - 1 - i) * DAY).toISOString().slice(0, 10));
  const first = rows.flatMap((row) => Object.keys(row.days ?? {})).sort()[0] ?? keys.at(-1);
  const often = (day) => rows.filter((row) => (Number(row.days?.[day]) || 0) >= TODAY_HITS).map((row) => row.id);
  const today = keys.at(-1);
  return {
    now: rows.filter((row) => row.state !== "fixed" && often(today).includes(row.id)).map((row) => row.id),
    today: rows.reduce((n, row) => n + (Number(row.days?.[today]) || 0), 0),
    on: (day) => (day >= first && day <= today ? often(day) : undefined),
  };
}

/**
 * The eight tiles, each with how it is now in plain words, and the one line at the top of the page. `errors` are the rows
 * of the errors' book, `opening` what the check before a new shop says (setup/openingDoctor.js); null when they weren't read.
 */
export function runningView({ rows = [], jobs = null, emails = null, sending = true, errors = null, opening = null, saved = {}, now = new Date() }) {
  const shops = counted(rows);
  const nameOf = new Map(rows.map((row) => [row.shopId, row.pressName ?? row.shopId]));
  const wrong = troubleNow({ rows, jobs });
  const keys = Array.from({ length: DAYS_KEPT }, (_, i) => dayKey(new Date(now.getTime() - (DAYS_KEPT - 1 - i) * DAY)));
  const names = (ids) => list(ids.map((id) => nameOf.get(id) ?? id));
  const checked = shops.map((row) => row.health?.checkedAt).filter(Boolean).sort().at(-1) ?? null;
  const lookedAt = shops.some((row) => row.health?.checks);
  const strip = (id, name, go, now_, ids, past_ = (day) => saved[day]?.[id]) => ({
    id, name, go,
    level: ids === undefined ? "none" : ids.length ? "bad" : "good",
    words: now_,
    days: keys.map((day, i) => {
      const past = past_(day);
      // Today's square also shows what is wrong this minute, before the next check writes it down.
      const bad = i === keys.length - 1 ? [...new Set([...(past ?? []), ...(ids ?? [])])] : past;
      if (!bad || (i === keys.length - 1 && !past && !ids)) return { day, state: "none" };
      return bad.length ? { day, state: "bad", who: id === "jobs" ? plural(bad.length, "job") : id === "errors" ? plural(bad.length, "error") : id === "making" ? (bad.includes(MAKER) ? "none could be made" : `${plural(bad.length, "sign-up")} got stuck`) : names(bad) } : { day, state: "good" };
    }),
  });
  const down = wrong.websites;
  const address = down.length === 1 ? brokenAddress(rows.find((row) => row.shopId === down[0])) : null;
  const ran = jobs?.filter((job) => !job.never && !job.waitsOn) ?? [];
  const forEmail = jobs?.filter((job) => job.waitsOn === "email").length ?? 0;
  const at = (ids, page) => (ids.length === 1 ? `shop/${encodeURIComponent(ids[0])}` : page);
  const own = shops.filter((row) => (row.domains ?? []).some((d) => d && !d.free && !d.redirectTo && !d.former)).length;
  const lost = wrong.addresses.length;
  const book = errorDays(errors, now);
  const often = book.now?.length ?? 0;
  const stuck = opening?.stuckSignups?.length ?? 0;
  // Switched off is a choice, not trouble: the Launch list has the steps.
  const shut = opening && !opening.healthy;
  const strips = [
    strip("websites", "Shops’ websites", at(down, "shops"), !lookedAt ? "Not checked yet" : down.length ? `${names(down)} ${down.length === 1 ? "is" : "are"} down` : shops.length === 1 ? "Open right now" : `All ${shops.length} open right now`, lookedAt ? down : undefined),
    strip("checkout", "Checkout", at(wrong.checkout, "shops"), !lookedAt ? "Not checked yet" : wrong.checkout.length ? `Not working at ${names(wrong.checkout)}` : "Open right now", lookedAt ? wrong.checkout : undefined),
    // With no sending set up, nothing reaches anyone: that is never green. Switching it on is a step on the Launch list.
    !sending ? { ...strip("emails", "Emails", "email-setup", "Not switched on yet", undefined), level: "warn" } : strip("emails", "Emails", "deliverability", wrong.emails.length ? `${names(wrong.emails)}: newsletter stopped` : emails ? `${emails.sent.toLocaleString("en-CA")} sent this week` : "Going out", wrong.emails),
    strip("backups", "Backups", "backups", !lookedAt ? "Not checked yet" : wrong.backups.length ? `${names(wrong.backups)} ${wrong.backups.length === 1 ? "has" : "have"} no fresh copy` : "Last night, all shops", lookedAt ? wrong.backups : undefined),
    strip("jobs", "Daily jobs", "automatic", !jobs ? "Couldn’t be read" : !ran.length ? "None has run yet" : wrong.jobs.length ? `${plural(wrong.jobs.length, "job")} ${wrong.jobs.length === 1 ? "needs" : "need"} a look` : `${ran.length} ran on time${forEmail ? `, ${forEmail} ${forEmail === 1 ? "waits" : "wait"} for email` : ""}`, ran.length ? wrong.jobs : undefined),
    // A web address that broke is the shop's website being down, counted once above: here it is amber, not one more thing.
    { ...strip("addresses", "Web addresses", "domains-watch", !own ? "No shop has its own yet" : lost ? (lost === 1 ? (own === 1 ? "It doesn’t open" : "All but one open") : `${lost} of ${own} don’t open`) : own === 1 ? "It opens" : `All ${own} open`, wrong.addresses), ...(lost ? { level: "warn" } : own ? {} : { level: "none" }) },
    strip("errors", "Errors", "errors", !errors ? "Couldn’t be read" : often ? `${plural(often, "keeps", "keep")} happening today` : book.today ? `${book.today} today, all small` : "None today", book.now, book.on),
    strip("making", "New shops", "signups", !opening ? "Couldn’t be read" : stuck ? `${plural(stuck, "sign-up is", "sign-ups are")} stuck` : shut ? "Not switched on yet" : "Can be made right now", !opening || (shut && !stuck) ? undefined : stuck ? opening.stuckSignups.map((s) => s.shopId) : [],
      (day) => saved[day]?.jobs && [...saved[day].jobs.filter((name) => name === MAKER), ...(saved[day].making ?? [])]),
  ];
  const trouble = strips.filter((s) => s.level === "bad");
  const first = (n, one, many) => (n === 1 ? `One ${one}` : `${n} ${many}`);
  const said = {
    websites: address && down.length === 1 ? "One web address is down." : `${first(down.length, "website is", "websites are")} down.`,
    checkout: `Checkout isn’t working at ${plural(wrong.checkout.length, "shop")}.`,
    emails: `${first(wrong.emails.length, "newsletter has", "newsletters have")} stopped.`,
    backups: `${first(wrong.backups.length, "shop has", "shops have")} no fresh backup.`,
    jobs: `${first(wrong.jobs?.length ?? 0, "daily job needs", "daily jobs need")} a look.`,
    errors: `${first(often, "thing keeps", "things keep")} going wrong.`,
    making: `${first(stuck, "sign-up is", "sign-ups are")} stuck.`,
  };
  return {
    checkedAt: checked, strips,
    line: !trouble.length ? (lookedAt ? (sending ? "Everything is running." : "Everything is running, but emails aren’t switched on yet.") : "The first check hasn’t run yet.")
      : trouble.length === 1 ? `${said[trouble[0].id]} The rest is running.` : `${trouble.length} things need a look. The rest is running.`,
  };
}

export function createThirtyDays({ admins, registry, platformState, jobs = null, delivery = null, sending = () => true, errors = null, opening = null, now = () => new Date() }) {
  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      const since = new Date(now().getTime() - DAYS_KEPT * DAY).toISOString();
      const [rows, saved, jobRows, errorRows, making] = await Promise.all([
        registry.listShops(), platformState.get(THIRTY_DAYS), jobs ? jobs.jobsStatus({ newestOnly: true }).catch(() => null) : null,
        errors ? errors.list({ since }).catch(() => null) : null, opening ? opening(claims).catch(() => null) : null,
      ]);
      const sent = delivery ? await Promise.all(counted(rows).map((row) => delivery(row.shopId).then((d) => Number(d?.email?.sent) || 0, () => 0))) : null;
      return runningView({ rows, jobs: jobRows, emails: sent ? { sent: sent.reduce((a, b) => a + b, 0) } : null, sending: await sending(), errors: errorRows, opening: making, saved: saved?.days ?? {}, now: now() });
    },
  };
}

//   GET /api/control/running   the eight tiles of 30 days and how each is now (read only)
export function thirtyDaysRoutes(desk) {
  return { "GET /api/control/running": (claims) => desk.view(claims) };
}
