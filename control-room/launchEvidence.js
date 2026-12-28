// The launch sign-offs as they are kept (`platformState/launchEvidence`) and what makes one count: dated, short of
// anything private, and about this project and the very version that is live. The Launch page reads them through here
// (platformControls.js launch), and signing one off writes them (launchDesk.js), so both follow the same rules.
//
//   { project, revision, transactions|journeys|recovery|reviews|monitoring|owner: { reference, verifiedAt, by },
//     monitoring also { startedAt, criticalIncidents }, journeys also { cases: { <journey id>: { reference, verifiedAt,
//     passed, testers, independent, withinHour, by } } }, previous: the last version's, once this one's were started }
import { JOURNEYS } from "./launch.js";

export const EVIDENCE = "launchEvidence";
/** Stripe’s public test key for the test shops’ checkout, once it’s added on Launch: { key, by, at }. */
export const TEST_CARD = "testCardKey";
export const SIGN_OFFS = Object.freeze(["transactions", "journeys", "recovery", "reviews", "monitoring", "owner"]);
export const CALM_DAYS = 7;
const DAY = 86_400_000;
const REFERENCE = /^[a-zA-Z0-9_-]{1,60}$/;

const timeOf = (item, nowMs) => {
  const time = typeof item?.verifiedAt === "string" ? Date.parse(item.verifiedAt) : NaN;
  return Number.isFinite(time) && time <= nowMs && typeof item.reference === "string" && REFERENCE.test(item.reference) ? time : null;
};

/** One tried journey, or null when it doesn't count. */
export function journeyOf(item, nowMs) {
  const time = item?.passed === true ? timeOf(item, nowMs) : null;
  if (time === null) return null;
  const { testers, independent, withinHour } = item;
  if (![testers, independent, withinHour].every((n) => Number.isSafeInteger(n) && n >= 0) || !testers || independent > testers || withinHour > testers) return null;
  return { reference: item.reference, verifiedAt: new Date(time).toISOString(), testers, independent, withinHour };
}

/** What counts, for this project and version: { reviews, journeys, signedBefore }. Nothing else may leave the server. */
export function evidenceFor(evidence, { project, revision, nowMs }) {
  const reviews = {};
  const journeys = {};
  if (!project || !revision || !evidence) return { reviews, journeys, signedBefore: false };
  if (evidence.project !== project || evidence.revision !== revision) return { reviews, journeys, signedBefore: SIGN_OFFS.some((id) => Boolean(evidence[id])) };
  for (const { id } of JOURNEYS) {
    const kept = journeyOf(evidence.journeys?.cases?.[id], nowMs);
    if (kept) journeys[id] = kept;
  }
  for (const id of SIGN_OFFS) {
    const item = evidence[id];
    const time = timeOf(item, nowMs);
    if (time === null) continue;
    if (id === "monitoring" && !(time - Date.parse(item.startedAt) >= CALM_DAYS * DAY && item.criticalIncidents === 0)) continue;
    if (id === "journeys" && Object.values(journeys).some((row) => Date.parse(row.verifiedAt) > time)) continue;
    if (id === "owner" && Object.values(reviews).some((row) => Date.parse(row.verifiedAt) > time)) continue;
    reviews[id] = { verifiedAt: new Date(time).toISOString(), reference: item.reference };
  }
  return { reviews, journeys, signedBefore: false };
}

/** A short name for what shows it, made safe to keep: "Refund check, 3 Jan" becomes Refund-check-3-Jan. Null when nothing is left. */
export const referenceOf = (words) => String(words ?? "").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || null;
