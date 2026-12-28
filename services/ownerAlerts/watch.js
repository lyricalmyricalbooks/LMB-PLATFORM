// What is wrong right now, for the owner's phone (index.js decides who hears). Read from what the health run just wrote:
// each shop's own checks, the emails of the last hour, and the updates.
import { brokenAddress } from "../../control-room/thirtyDays.js";
import { SEND_REQUEST, nextUpdate } from "../../control-room/sendUpdate.js";
import { CONFIRM_RUNS } from "../health/runner.js";
import { notLive } from "../release-runner/rings.js";

/** This many emails in a row that couldn't go out, with none sent after them, means they stopped. */
export const EMAILS_IN_A_ROW = 3;
const HOUR = 3_600_000;
/** A question nobody answered buzzes after a day. */
export const WAITS_MS = 24 * HOUR;

/** Since when emails haven't gone out, or null. `openSince` keeps a known stop open until one email gets through. */
export function emailsStopped(entries, openSince = null) {
  // Only the platform's own mailbox, and only failures worth trying again: a mistyped address says nothing about it.
  const tried = entries.filter((e) => e?.at && !e.test && e.via !== "gmail" && (e.status === "sent" || (e.status === "failed" && e.retryable === true))).sort((a, b) => (a.at < b.at ? -1 : 1));
  const lastSent = tried.findLastIndex((e) => e.status === "sent");
  if (openSince) return tried.some((e) => e.status === "sent" && e.at > openSince) ? null : openSince;
  const failing = tried.slice(lastSent + 1);
  return failing.length >= EMAILS_IN_A_ROW ? failing[0].at : null;
}

/** Every trouble as { tag, kind, shopId, name, since, detail }. A test shop's website and checkout count, its backups don't. */
export function troubles({ rows = [], emailsSince = null, update = null, pause = null, autopilot = null, tickets = [], signups = [], now = new Date() }) {
  const found = [];
  for (const row of rows.filter((r) => !notLive(r))) {
    const name = row.pressName ?? row.shopId;
    const failing = (check) => { const c = row.health?.checks?.[check]; return c?.ok === false && (c.failures ?? 1) >= (CONFIRM_RUNS[check] ?? 1) ? c : null; };
    const add = (kind, since) => found.push({ tag: `${kind}-${row.shopId}`, kind, shopId: row.shopId, name, since });
    const pages = failing("pages");
    const address = brokenAddress(row);
    if (pages || address) add("website", pages?.since ?? row.domains.find((d) => d.name === address).brokeAt);
    if (failing("checkout")) add("checkout", failing("checkout").since);
    if (failing("backup") && row.testShop !== true) add("backup", failing("backup").since);
  }
  if (emailsSince) found.push({ tag: "emails", kind: "emails", since: emailsSince });
  // Autopilot stopped one of its jobs (control-room/autopilot.js): it acts on nothing until a person starts it again.
  for (const [id, run] of Object.entries(autopilot ?? {})) if (run?.stopped) found.push({ tag: `autopilot-${id}`, kind: "autopilot", name: run.stopped.title ?? "One of them", since: run.stopped.at, detail: run.stopped.why === "many" ? "found far more than usual, so it did nothing. Tap to see." : "failed three times in a row. Tap to see." });
  // Someone waiting: each question, and each new shop whose own tries are over (signup/shopMaker.js).
  // One each, so a new question buzzes while an older one is still open.
  for (const t of tickets) if (t.status === "open" && now.getTime() - Date.parse(t.updatedAt) >= WAITS_MS) found.push({ tag: `people-question-${t.id}`, kind: "people", about: "question", since: t.updatedAt });
  for (const row of signups) if (row.status === "needs-help" || (row.status === "waiting" && row.canRetry === true && !row.nextTryAt)) found.push({ tag: `people-shop-${row.shopId}`, kind: "people", about: "shop", since: row.lastTryAt ?? row.createdAt });
  if (pause?.paused && pause.automatic) found.push({ tag: `update-${pause.version}`, kind: "update", since: pause.at, detail: "It stopped by itself, because shops started failing after it. Tap to see what to do." });
  else if (update?.sending?.state === "failed") found.push({ tag: `update-${update.sending.version}`, kind: "update", since: update.sending.finishedAt ?? update.sending.at, detail: update.sending.untouched ? "It stopped on your test shops, so no real shop was touched." : "It stopped part-way. Tap to see what to do." });
  else if (update?.test?.error) found.push({ tag: `update-${update.test.version}`, kind: "update", since: update.test.at, detail: "It didn’t pass on your test shops, so no real shop got it." });
  return found;
}

export async function watchForPhone({ alerts, registry, state, sentLog, tickets = null, signups = null, now = () => new Date() }) {
  const { open } = await alerts.log();
  const hourAgo = new Date(now().getTime() - HOUR).toISOString();
  const openSince = open.emails?.since ?? null;
  const [rows, entries, pause, request, runs, autopilot, open_, stuck, helpless] = await Promise.all([
    registry.listShops(),
    sentLog.listSince ? sentLog.listSince(openSince && openSince < hourAgo ? openSince : hourAgo) : [],
    state.get("releasePause"), state.get(SEND_REQUEST), registry.listReleases ? registry.listReleases() : [],
    state.get("autopilotRuns"), tickets ? tickets.list({ status: "open", limit: 200 }).catch(() => null) : [], ...["waiting", "needs-help"].map((status) => (signups ? signups.listByStatus(status).catch(() => null) : [])),
  ]);
  // Who is waiting couldn't be read: those stay as they were, and a shop that is down still buzzes.
  const unread = (about) => Object.entries(open).filter(([, one]) => one.kind === "people" && (one.about ?? "question") === about).map(([tag, one]) => ({ ...one, tag }));
  const kept = [...(open_ ? [] : unread("question")), ...(stuck && helpless ? [] : unread("shop"))];
  const found = troubles({ rows, emailsSince: emailsStopped(entries, openSince), pause, autopilot, tickets: open_ ?? [], signups: [...(stuck ?? []), ...(helpless ?? [])], now: now(), update: nextUpdate({ runs, request, rows, now: now() }) });
  return alerts.sweep([...found, ...kept.filter((one) => !found.some((other) => other.tag === one.tag))]);
}
