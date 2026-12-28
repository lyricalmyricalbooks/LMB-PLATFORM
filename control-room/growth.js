// Growth (control room, 24 December 2026): from the first look at Colophon's website to a shop's first sale, how people
// found it, and the shops so far on the way to GOAL.
//
//   part of GET /api/control/marketing (marketing.js), as `growth`: { days, countedSince, steps: [{ id, words, count }], found: [{ id, words, visits, people, shops }],
//     joined: [dates of every shop open or being made], goal, fees: { CAD: 500, … }, currency, unread }
//
// Visits are counted by the pages themselves (waitlist/visit.js): a number for each day and where it came from. No name,
// no cookie, no address and nothing kept on the visitor's device, so one person on two days is two visits.
//
// Clients passed in:
//   funnel    acrossShops(claims, { days }) (signupFunnel.js), for made, opened and first sale
//   visits    list(sinceDay) -> [{ day, visits, from: { google: 3, … } }] (clients/stores.js)
//   waitlist  optional list(); presses optional list(); signups list()
import { adminOf } from "./controlRoom.js";
import { CAME_BY, GO_NAME, cameByWords } from "../waitlist/cameBy.js";
import { feeIn } from "../services/billing/currencies.js";
import { PLAN } from "../services/billing/plans.js";
import { liveSettings } from "../signup/live.js";
import { dayOf } from "./marketingWords.js";
import { FUNNEL_STAGES, funnelTally } from "./signupFunnel.js";

const DAY = 86_400_000;
export const GROWTH_DAYS = 90;
export const GOAL = 50;
/** How far back a campaign's own numbers go. */
const LONG_AGO = 365;
const own = (record, admins) => admins.map((a) => String(a).toLowerCase()).includes(String(record?.ownerEmail ?? record?.email ?? "").toLowerCase());
const by = (record) => (record?.from ? "invite" : CAME_BY.includes(record?.cameBy) ? record.cameBy : null);
/** The campaign that brought someone: kept with their sign-up, or in how the waitlist says they came. */
export const goOf = (record) => { const go = record?.go || (/(?:^|[?&:])go[=:]([a-z0-9-]+)/.exec(record?.source ?? "")?.[1] ?? ""); return GO_NAME.test(go) ? go : null; };

export function createGrowth({ admins, registry, funnel, visits, signups, presses = null, waitlist = null, live = () => liveSettings(), settings = {}, now = () => new Date() }) {
  /** What the Growth page shows, and everyone who asked to join with the campaign that brought them (marketing.js). */
  async function gather(claims) {
    const nowMs = now().getTime();
    adminOf(claims, admins, nowMs);
    const since = nowMs - GROWTH_DAYS * DAY;
    const unread = [];
    const read = (words, ask, none) => Promise.resolve().then(ask).catch(() => { unread.push(words); return none; });
    const [days, asked, opened, waiting, reached, rows, prices] = await Promise.all([
      read("visits to the website", () => visits.list(dayOf(since)), []),
      read("sign-ups", () => signups.list(), []),
      read("shops being set up", () => presses?.list?.() ?? [], []),
      read("the waitlist", () => waitlist?.list?.() ?? [], []),
      read("how far shops got", () => funnel.acrossShops(claims, { days: LONG_AGO }), null),
      registry.listShops(),
      live(),
    ]);

    // One person each, however many of the three lists they are on.
    const people = new Map();
    for (const record of [...waiting, ...opened, ...asked]) {
      const email = String(record.ownerEmail ?? record.email ?? "").toLowerCase();
      if (!email || own(record, admins)) continue;
      const was = people.get(email) ?? { by: null, go: null, recent: false, shopIds: [] };
      people.set(email, {
        by: was.by ?? by(record) ?? (goOf(record) ? "campaign" : null), go: was.go ?? goOf(record), recent: was.recent || Date.parse(record.createdAt ?? record.firstSignedUpAt ?? record.at ?? "") >= since,
        shopIds: record.shopId && !was.shopIds.includes(record.shopId) ? [...was.shopIds, record.shopId] : was.shopIds,
      });
    }
    const recent = [...people.values()].filter((p) => p.recent);
    // The page looks back 90 days; a shop with no date is counted, as everywhere.
    const madeAt = new Map(rows.map((row) => [row.shopId, Date.parse(row.createdAt ?? "")]));
    const tally = reached ? funnelTally(reached.stopped.filter((one) => !(madeAt.get(one.shopId) < since)).map((one) => one.stage)) : null;
    const stage = (id) => tally?.find((s) => s.id === id)?.count ?? null;
    const total = days.reduce((sum, day) => sum + (day.visits ?? 0), 0);
    const found = CAME_BY.map((id) => ({
      id, words: cameByWords(id),
      visits: days.reduce((sum, day) => sum + (day.from?.[id] ?? 0), 0),
      people: recent.filter((p) => p.by === id).length,
      shops: recent.filter((p) => p.by === id).reduce((n, p) => n + p.shopIds.length, 0),
    })).filter((row) => row.visits || row.people).sort((a, b) => b.shops - a.shops || b.people - a.people || b.visits - a.visits);
    const answer = {
      days: GROWTH_DAYS, countedSince: days.map((day) => day.day).sort()[0] ?? null,
      steps: [
        { id: "saw", words: "Saw the website", count: total },
        { id: "asked", words: "Asked to join", count: recent.length },
        { id: "made", words: "Made a shop", count: stage("signedUp") },
        { id: "open", words: "Opened", count: stage("open") },
        { id: "sold", words: "First sale", count: stage("firstOrder") },
      ],
      found,
      joined: rows.filter((row) => row.testShop !== true && !row.closure && row.status !== "deleted").map((row) => row.createdAt).filter(Boolean).sort(),
      goal: GOAL, currency: settings.currency ?? "CAD",
      feeCents: feeIn(PLAN, prices, settings.currency ?? "CAD"),
      unread,
    };
    const open = FUNNEL_STAGES.findIndex((s) => s.id === "open");
    return { answer, rows, people: [...people.values()], opened: new Set((reached?.stopped ?? []).filter((one) => FUNNEL_STAGES.findIndex((s) => s.id === one.stage) >= open).map((one) => one.shopId)) };
  }
  return { gather, read: async (claims) => (await gather(claims)).answer };
}
