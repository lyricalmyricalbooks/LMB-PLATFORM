// Settings › Security › Who can get in: the people worth a second look. Pure.
import type { TeamMember } from "./teamApi";

/** Nobody needs a door they haven't used for this long. */
export const QUIET_DAYS = 90;
export const INVITE_DAYS = 14;

export function daysSince(iso?: string, now = Date.now()): number | null {
  const at = iso ? new Date(iso).getTime() : NaN;
  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / 864e5)) : null;
}

/** "Today", "3 days ago", "4 months ago". */
export function lastSeenWords(m: Pick<TeamMember, "lastSignInAt" | "joinedAt">, now = Date.now()): string {
  const d = daysSince(m.lastSignInAt || m.joinedAt, now);
  if (d === null) return "Not yet";
  if (d === 0) return "Today";
  if (d < 60) return `${d} ${d === 1 ? "day" : "days"} ago`;
  const months = Math.floor(d / 30);
  return months < 24 ? `${months} months ago` : `${Math.floor(d / 365)} years ago`;
}

export type AccessRow = { email: string; name: string; why: "full" | "quiet" | "invite"; full: boolean; note: string };

/** Everyone who can change everything, plus anyone who hasn't signed in for months or never used an invite. Those to check come first. */
export function accessRows(members: TeamMember[], now = Date.now()): AccessRow[] {
  const rows = members.flatMap((m): AccessRow[] => {
    const base = { email: m.email, name: m.name || m.email, full: m.role === "owner" };
    const invited = daysSince(m.addedAt, now);
    if (!m.joinedAt && !m.lastSignInAt) {
      if (invited !== null && invited >= INVITE_DAYS) return [{ ...base, why: "invite", note: `Invited ${invited} days ago, never signed in` }];
    } else if ((daysSince(m.lastSignInAt || m.joinedAt, now) ?? 0) >= QUIET_DAYS) return [{ ...base, why: "quiet", note: `Last here ${lastSeenWords(m, now)}` }];
    return base.full ? [{ ...base, why: "full", note: m.joinedAt || m.lastSignInAt ? `Last here ${lastSeenWords(m, now).toLowerCase()}` : "Hasn't signed in yet" }] : [];
  });
  return rows.sort((a, b) => Number(a.why === "full") - Number(b.why === "full"));
}
