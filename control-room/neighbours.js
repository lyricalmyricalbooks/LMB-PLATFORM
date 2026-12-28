// "Is it us, or them?" (control-room, 28 December 2026): what the companies Colophon stands on say about themselves right
// now, read from their own public status pages. Nothing is signed in to, nothing is sent and it costs nothing. The pages
// are read at most every two minutes, however often the room asks.
//
//   GET /api/control/neighbours   { checkedAt, services: [{ id, name, level, says, since, page }] } (read only)
//
// Only trouble with something shops use counts: Stripe's banking or one country's local payment method isn't ours. A page
// that couldn't be read is said as that, never as fine.
import { adminOf } from "./controlRoom.js";

/** The addresses, checked by hand on 28 December 2026. Stripe's help names stripestatus.com as its own; status.stripe.com's data stopped in 2024. */
export const FEEDS = Object.freeze({
  stripe: ["https://www.stripestatus.com/api/v2/summary.json"],
  google: ["https://status.cloud.google.com/incidents.json", "https://status.firebase.google.com/incidents.json", "https://www.google.com/appsstatus/dashboard/incidents.json"],
  github: ["https://www.githubstatus.com/api/v2/summary.json"],
});
export const PAGES = Object.freeze({ stripe: "https://www.stripestatus.com", google: "https://status.cloud.google.com", github: "https://www.githubstatus.com" });
const NAMES = { stripe: "Stripe", google: "Google", github: "GitHub" };

/** The parts of each that shops, sign-in, emails and updates stand on. */
const STRIPE_PARTS = new Set(["Stripe API", "Global payments", "Revenue and finance automation", "Stripe core components"]);
const GITHUB_PARTS = new Set(["Actions", "API Requests", "Git Operations", "Webhooks"]);
const GOOGLE_PARTS = new Set(["Cloud Firestore", "Cloud Run", "Google Cloud Storage", "Cloud Storage for Firebase", "Firebase Authentication", "Authentication", "Identity Platform", "Firebase Hosting", "Hosting",
  "Google Cloud Scheduler", "Secret Manager", "Cloud Load Balancing", "Identity and Access Management", "Gmail"]);
/** Where Colophon runs. Trouble only elsewhere isn't ours. */
const HOME = new Set(["northamerica-northeast1", "global"]);

const FRESH_MS = 2 * 60_000;
const WAIT_MS = 6_000;
const RANK = { good: 0, warn: 1, bad: 2 };
const worst = (levels) => levels.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "good");

/** The first sentence of what they wrote, without its marks: their pages put headings in it. */
export function firstWords(text) {
  const plain = String(text ?? "").replace(/^\s*\*\*[^*]*\*\*:?\s*$/gm, "").replace(/[#*_`]/g, "").split("\n").map((line) => line.trim()).find(Boolean) ?? "";
  const one = /^(.+?[.!?])(\s|$)/.exec(plain)?.[1] ?? plain;
  return (one.length > 140 ? `${one.slice(0, 137).replace(/\s+\S*$/, "")}…` : one).replace(/\.$/, "");
}

/** Stripe and GitHub use the same kind of page: parts with a state, and the problems still open. */
export function readParts(summary, ours) {
  if (!Array.isArray(summary?.components)) throw new Error("not a status page");
  const parts = summary.components.filter((c) => ours.has(c.name) && ["degraded_performance", "partial_outage", "major_outage"].includes(c.status));
  const open = (summary.incidents ?? []).filter((i) => !["resolved", "postmortem"].includes(i.status) && (i.components ?? []).some((c) => ours.has(c.name)));
  if (!parts.length && !open.length) return { level: "good", says: null, since: null };
  const first = [...open].sort((a, b) => ((a.started_at ?? a.created_at) < (b.started_at ?? b.created_at) ? -1 : 1))[0] ?? null;
  return {
    level: worst(["warn", ...parts.map((p) => (p.status === "major_outage" ? "bad" : "warn")), ...open.map((i) => (["critical", "major"].includes(i.impact) ? "bad" : "warn"))]),
    says: first ? firstWords(first.name) : `Trouble with ${parts.map((p) => p.name).join(" and ")}`,
    since: first?.started_at ?? first?.created_at ?? parts.map((p) => p.updated_at).filter(Boolean).sort()[0] ?? null,
  };
}

/** Google's three pages keep a list of incidents; one without an end is still going on. */
export function readIncidents(lists) {
  if (!lists.every(Array.isArray)) throw new Error("not a status page");
  const open = lists.flat().filter((i) => !i.end && ["SERVICE_OUTAGE", "SERVICE_DISRUPTION"].includes(i.status_impact)
    && (i.affected_products ?? [{ title: i.service_name }]).some((p) => GOOGLE_PARTS.has(p.title) || GOOGLE_PARTS.has(p.current_title))
    && (!i.currently_affected_locations?.length || i.currently_affected_locations.some((l) => HOME.has(l.id))));
  if (!open.length) return { level: "good", says: null, since: null };
  const [first] = [...open].sort((a, b) => Number(b.status_impact === "SERVICE_OUTAGE") - Number(a.status_impact === "SERVICE_OUTAGE") || (a.begin < b.begin ? -1 : 1));
  return { level: open.some((i) => i.status_impact === "SERVICE_OUTAGE") ? "bad" : "warn", says: firstWords(first.external_desc), since: first.begin ?? null };
}

const READ = { stripe: ([page]) => readParts(page, STRIPE_PARTS), google: readIncidents, github: ([page]) => readParts(page, GITHUB_PARTS) };

export function createNeighbours({ admins, fetch = globalThis.fetch, now = () => new Date() }) {
  let kept = null; // { at, view }
  let asking = null;
  async function look() {
    const services = await Promise.all(Object.keys(FEEDS).map(async (id) => {
      const about = { id, name: NAMES[id], page: PAGES[id] };
      try {
        const pages = await Promise.all(FEEDS[id].map(async (url) => {
          const answer = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(WAIT_MS) });
          if (!answer.ok) throw new Error(`answered ${answer.status}`);
          return answer.json();
        }));
        return { ...about, ...READ[id](pages) };
      } catch { return { ...about, level: "none", says: null, since: null }; }
    }));
    const view = { checkedAt: now().toISOString(), services };
    kept = { at: now().getTime(), view };
    return view;
  }
  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      if (kept && now().getTime() - kept.at < FRESH_MS) return kept.view;
      asking ??= look().finally(() => { asking = null; });
      return asking;
    },
  };
}

export const neighbourRoutes = (desk) => ({ "GET /api/control/neighbours": (claims) => desk.view(claims) });
