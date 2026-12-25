// Marketing › Newsletter: one newsletter as the server stores it (functions/newsletterSend.js), and the plain words the
// page shows for it.
import type { BadgeTone } from "./riso/components";

export type NewsletterStatus = "scheduled" | "queued" | "sending" | "sent" | "cancelled" | "paused";
export type NewsletterItem = { id: string; title: string; photo?: string; url?: string };
export type NewsletterResults = {
  opened: number; clicked: number; bought: number; sold: number;
  items: { id: string; title: string; quantity: number; amount: number }[]; links: { label: string; count: number }[]; at?: string; final?: boolean;
};
export type NewsletterTo = "list" | "buyers" | "everyone" | "group" | "launch" | "unopened";
/** A group saved on the Customers page, as the server counts it now: only the people in it who are on the mailing list. */
/** For "launch", the product people waited for; for "unopened", the newsletter they missed. */
export type NewsletterGroup = { id: string; name: string };
export type GroupReach = NewsletterGroup & { audience: number; leftOut: number; names: string[] };
export type Audiences = { counts: Record<"list" | "buyers" | "everyone", number>; groups: GroupReach[] };

export type NewsletterIssue = {
  id: string; subject: string; body?: string; buttonText?: string; buttonUrl?: string; items?: NewsletterItem[]; to?: NewsletterTo; group?: NewsletterGroup | null;
  status: NewsletterStatus; audience?: number; sent?: number; failed?: number; lastError?: string;
  sendAt?: string; tracked?: boolean; results?: NewsletterResults;
  createdAt?: string; startedAt?: string; finishedAt?: string; createdBy?: string;
};

export const NEWSLETTER_STATUS: Record<NewsletterStatus, { label: string; tone: BadgeTone }> = {
  scheduled: { label: "Waiting", tone: "info" },
  queued: { label: "Starting soon", tone: "info" },
  sending: { label: "Sending", tone: "info" },
  sent: { label: "Sent", tone: "success" },
  cancelled: { label: "Stopped", tone: "neutral" },
  paused: { label: "Paused", tone: "warning" },
};

export const isActiveIssue = (issue: Pick<NewsletterIssue, "status">) => issue.status === "queued" || issue.status === "sending";

export const peopleText = (n: number) => `${n.toLocaleString("en-CA")} ${n === 1 ? "person" : "people"}`;

/** "38 people in Best customers" when it went to a group, "145 people still waiting for Dipped mug", else "412 people". */
export const readersText = (issue: Pick<NewsletterIssue, "to" | "group">, n: number) => (!issue.group ? peopleText(n) : issue.to === "group" ? `${peopleText(n)} in ${issue.group.name}` : issue.to === "launch" ? `${peopleText(n)} still waiting for ${issue.group.name}` : issue.to === "unopened" ? `${peopleText(n)} who didn't open “${issue.group.name}”` : peopleText(n));

/** "120 of 340 people", or "340 people" once finished. */
export function reachedText(issue: Pick<NewsletterIssue, "status" | "sent" | "audience">): string {
  const sent = Number(issue.sent) || 0;
  const audience = Number(issue.audience) || 0;
  if (issue.status === "sent") return peopleText(sent);
  return audience ? `${sent.toLocaleString("en-CA")} of ${peopleText(audience)}` : peopleText(sent);
}

/** How the counted issues did together: the share who opened and what they sold. Null when none is counted yet. */
export function newsletterSoFar(issues: readonly NewsletterIssue[]): { share: number; sold: number; count: number } | null {
  const counted = issues.filter((i) => i.results && (i.sent || 0) > 0);
  if (!counted.length) return null;
  const sent = counted.reduce((n, i) => n + (i.sent || 0), 0);
  return { share: counted.reduce((n, i) => n + i.results!.opened, 0) / sent, sold: counted.reduce((n, i) => n + i.results!.sold, 0), count: counted.length };
}

/** "56 in 100", or "" when it went to nobody. */
export const inHundred = (part: number, whole: number) => (whole > 0 ? `${Math.min(100, Math.round((part / whole) * 100))} in 100` : "");

/** The people one issue missed, and whether it is time to try them again: most open within a day, so not before that. */
export function missedBy(issue: NewsletterIssue, all: readonly NewsletterIssue[], now = Date.now()): { n: number; soon: boolean; again: NewsletterIssue | null } | null {
  const sent = Number(issue.sent) || 0;
  if (!issue.tracked || !issue.results || isActiveIssue(issue) || issue.status === "paused") return null;
  const n = Math.max(0, sent - issue.results.opened);
  const again = all.find((i) => i.to === "unopened" && i.group?.id === issue.id && i.status !== "cancelled") || null;
  return n || again ? { n, soon: now - Date.parse(issue.finishedAt || issue.startedAt || issue.createdAt || "") < 86_400_000, again } : null;
}

/** Why the send button is off, or "" when the draft can go. Mirrors the server's newsletterDraftProblem. */
export function draftProblem(d: { subject: string; body: string; buttonText: string; buttonUrl: string }): string {
  if (!d.subject.trim()) return "Give the newsletter a subject line.";
  if (!d.body.trim()) return "Write something in the newsletter before sending it.";
  if (d.buttonText.trim() && !d.buttonUrl.trim()) return "Add the web address the button opens, or clear the button words.";
  if (d.buttonUrl.trim() && !/^https:\/\/[^\s<>"']+$/i.test(d.buttonUrl.trim())) return "The button's web address must start with https://.";
  return "";
}
