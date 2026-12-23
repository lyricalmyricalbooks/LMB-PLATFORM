// What is wrong right now, for the owner's phone (index.js decides who hears). Read from what the health run just wrote:
// each shop's own checks, the emails of the last hour, and the updates.
import { brokenAddress } from "../../control-room/thirtyDays.js";
import { SEND_REQUEST, nextUpdate } from "../../control-room/sendUpdate.js";
import { CONFIRM_RUNS } from "../health/runner.js";
import { notLive } from "../release-runner/rings.js";

/** This many emails in a row that couldn't go out, with none sent after them, means they stopped. */
export const EMAILS_IN_A_ROW = 3;
const HOUR = 3_600_000;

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
export function troubles({ rows = [], emailsSince = null, update = null, pause = null }) {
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
  if (pause?.paused && pause.automatic) found.push({ tag: `update-${pause.version}`, kind: "update", since: pause.at, detail: "It stopped by itself, because shops started failing after it. Tap to see what to do." });
  else if (update?.sending?.state === "failed") found.push({ tag: `update-${update.sending.version}`, kind: "update", since: update.sending.finishedAt ?? update.sending.at, detail: update.sending.untouched ? "It stopped on your test shops, so no real shop was touched." : "It stopped part-way. Tap to see what to do." });
  else if (update?.test?.error) found.push({ tag: `update-${update.test.version}`, kind: "update", since: update.test.at, detail: "It didn’t pass on your test shops, so no real shop got it." });
  return found;
}

export async function watchForPhone({ alerts, registry, state, sentLog, now = () => new Date() }) {
  const { open } = await alerts.log();
  const hourAgo = new Date(now().getTime() - HOUR).toISOString();
  const openSince = open.emails?.since ?? null;
  const [rows, entries, pause, request, runs] = await Promise.all([
    registry.listShops(),
    sentLog.listSince ? sentLog.listSince(openSince && openSince < hourAgo ? openSince : hourAgo) : [],
    state.get("releasePause"), state.get(SEND_REQUEST), registry.listReleases ? registry.listReleases() : [],
  ]);
  return alerts.sweep(troubles({ rows, emailsSince: emailsStopped(entries, openSince), pause, update: nextUpdate({ runs, request, rows, now: now() }) }));
}
