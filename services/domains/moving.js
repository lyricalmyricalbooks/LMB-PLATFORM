// A move with no gap, and what an unfinished address waits for (24 December 2026, "Get your web address" plan, step
// five). An owner whose address opens a website people use now can keep it open: first the two lines that prove the
// address is theirs and let Google make the padlock ("prepare"), then, once the padlock is ready, the address itself
// ("switch"). Google calls this its advanced setup.
const DAY = 86_400_000;
const ADDRESS_TYPES = ["A", "AAAA", "CNAME"];
const PADLOCK_READY = ["CERT_ACTIVE", "CERT_EXPIRING_SOON"];

/** Days after the owner started (or their switch was ready) that they are reminded, and when we stop. */
export const REMINDER_DAYS = Object.freeze([1, 7]);
const REMIND_FOR_DAYS = 14;
/** A name just bought: the owner gets an hour to carry on by themselves before the email. */
export const BOUGHT_GRACE_MS = 3_600_000;

/** The host a padlock's proof line goes on. */
export const padlockHost = (name) => `_acme-challenge.${name}`;

/** Whether Hosting could open the shop at the address the moment it points here: ours, with a padlock made. */
export const readyToSwitch = (found) => found?.ownershipState === "OWNERSHIP_ACTIVE" && PADLOCK_READY.includes(found?.cert?.state);

/** The lines that can go in while the old website stays open: whose the address is, and the padlock's proof. */
export function prepareRecords(found, asked = []) {
  const lines = asked.filter((r) => r.action === "add" && !ADDRESS_TYPES.includes(r.type));
  for (const set of found?.cert?.verification?.dns?.desired ?? []) {
    for (const r of set?.records ?? []) {
      if (r?.type !== "TXT" || !r.rdata || !["ADD", undefined].includes(r.requiredAction)) continue;
      lines.push({ action: "add", host: String(r.domainName ?? set.domainName ?? "").replace(/\.$/, ""), type: "TXT", value: r.rdata });
    }
  }
  return lines.filter((l, i) => lines.findIndex((o) => o.host === l.host && o.value === l.value) === i);
}

/** What shows on the address and on its padlock host, as one look. A name that is an alias can't carry a text line. */
export function prepareLines(name, asked, before, seen, padlock) {
  const alias = seen.records.some((r) => r.type === "CNAME");
  const can = (l) => !ADDRESS_TYPES.includes(l.type) && !(alias && l.host === name);
  return {
    asked: asked.filter(can),
    before: before.filter(can),
    // Only the padlock host's own text lines: the old website's address and locks aren't in the way yet.
    seen: { ...seen, records: [...seen.records.filter((r) => r.type === "TXT" || r.type === "CAA"), ...padlock.records.filter((r) => r.type === "TXT")], unknown: [...new Set([...seen.unknown, ...padlock.unknown])] },
  };
}

/** Whether to ask about the old website: one shows there, and none of the shop's own address lines are in yet. */
export function asksAboutOldSite(report) {
  if (!report) return false;
  const address = report.lines.filter((l) => ADDRESS_TYPES.includes(l.type));
  if (address.some((l) => l.action === "add" && l.status === "in")) return false;
  return report.trouble.some((t) => t.kind === "proxy") || address.some((l) => l.action === "remove" && l.status === "in_the_way");
}

/**
 * What an address waits for, for the reminders and the control room: `{ kind, left }`, or null once it is live.
 * "us" is Google making the padlock; everything else is the owner's to do.
 */
export function needsOf({ state, answer = {} }) {
  if (state === "live") return null;
  if (state === "conflict") return { kind: "taken", left: 0 };
  const lines = answer.guide?.lines ?? [];
  const left = lines.filter((l) => l.action === "add" && l.status !== "in").length;
  const old = lines.filter((l) => l.action === "remove").length;
  const has = (kind) => (answer.trouble ?? []).some((t) => t.kind === kind);
  if (answer.move === "ask") return { kind: "choose", left: 0 };
  if (state !== "securing") {
    if (answer.move === "switch" && left) return { kind: "switch", left };
    if (answer.allowUrl) return { kind: "allow", left };
    if (has("proxy")) return { kind: "cloud", left };
    if (left) return { kind: "lines", left };
  }
  if (has("proxy")) return { kind: "cloud", left: 0 };
  if (old) return { kind: "old", left: old };
  if (has("locked")) return { kind: "locked", left: 0 };
  return { kind: "us", left: 0 };
}

/** When the owner's part started: when their switch was ready, or when they connected the address. */
export const startedAt = (entry) => entry?.switchReadyAt ?? entry?.connect?.askedAt ?? entry?.addedAt ?? null;

/** The reminder due now (1 or 7 days), or null. One missed by the sweep is never sent late on top of the next. */
export function reminderDue(entry, nowMs) {
  if (!entry || entry.free || entry.redirectTo || entry.brokeAt || entry.state === "live") return null;
  if (!entry.needs || entry.needs.kind === "us") return null;
  const from = startedAt(entry);
  const days = (nowMs - Date.parse(from ?? "")) / DAY;
  if (!(days >= REMINDER_DAYS[0]) || days >= REMIND_FOR_DAYS) return null;
  const sent = entry.reminded?.for === from ? entry.reminded.sent ?? {} : {};
  const due = REMINDER_DAYS.filter((d) => days >= d).at(-1);
  return sent[due] ? null : { from, day: due, sent };
}
