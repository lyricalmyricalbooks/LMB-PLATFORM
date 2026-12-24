// Growth (control room, 24 December 2026): from the first look at Colophon's website to a shop's first sale, how people
// found it, and the shops so far on the way to GOAL.
//
//   GET /api/control/growth -> { days, countedSince, steps: [{ id, words, count }], found: [{ id, words, visits, shops }],
//                                joined: [dates of every shop open or being made], goal, fees: { CAD: 500, … }, currency, unread }
//
// Visits are counted by the pages themselves (waitlist/visit.js): a number for each day and where it came from. No name,
// no cookie, no address and nothing kept on the visitor's device, so one person on two days is two visits.
//
// Clients passed in:
//   funnel    acrossShops(claims, { days }) (signupFunnel.js), for made, opened and first sale
//   visits    list(sinceDay) -> [{ day, visits, from: { google: 3, … } }] (clients/stores.js)
//   waitlist  optional list(); presses optional list(); signups list()
import { adminOf } from "./controlRoom.js";
import { CAME_BY, cameByWords } from "../waitlist/cameBy.js";
import { feeIn } from "../services/billing/currencies.js";
import { PLAN } from "../services/billing/plans.js";
import { liveSettings } from "../signup/live.js";

const DAY = 86_400_000;
export const GROWTH_DAYS = 90;
export const GOAL = 50;
const own = (record, admins) => admins.map((a) => String(a).toLowerCase()).includes(String(record?.ownerEmail ?? record?.email ?? "").toLowerCase());
const by = (record) => (record?.from ? "invite" : CAME_BY.includes(record?.cameBy) ? record.cameBy : null);

export function createGrowth({ admins, registry, funnel, visits, signups, presses = null, waitlist = null, live = () => liveSettings(), settings = {}, now = () => new Date() }) {
  return {
    async read(claims) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      const since = nowMs - GROWTH_DAYS * DAY;
      const recent = (at) => Date.parse(at ?? "") >= since;
      const unread = [];
      const read = (words, ask, none) => Promise.resolve().then(ask).catch(() => { unread.push(words); return none; });
      const [days, asked, opened, waiting, reached, rows, prices] = await Promise.all([
        read("visits to the website", () => visits.list(new Date(since).toISOString().slice(0, 10)), []),
        read("sign-ups", () => signups.list(), []),
        read("shops being set up", () => presses?.list?.() ?? [], []),
        read("the waitlist", () => waitlist?.list?.() ?? [], []),
        read("how far shops got", () => funnel.acrossShops(claims, { days: GROWTH_DAYS }), null),
        registry.listShops(),
        live(),
      ]);

      // One person each, however many of the three lists they are on.
      const people = new Map();
      for (const record of [...waiting, ...opened, ...asked]) {
        const email = String(record.ownerEmail ?? record.email ?? "").toLowerCase();
        if (!email || own(record, admins) || !recent(record.createdAt ?? record.firstSignedUpAt ?? record.at)) continue;
        people.set(email, { by: people.get(email)?.by ?? by(record), shop: people.get(email)?.shop || Boolean(record.shopId && asked.includes(record)) });
      }
      const stage = (id) => reached?.stages.find((s) => s.id === id)?.count ?? null;
      const total = days.reduce((sum, day) => sum + (day.visits ?? 0), 0);
      const found = CAME_BY.map((id) => ({
        id, words: cameByWords(id),
        visits: days.reduce((sum, day) => sum + (day.from?.[id] ?? 0), 0),
        people: [...people.values()].filter((p) => p.by === id).length,
      })).filter((row) => row.visits || row.people).sort((a, b) => b.people - a.people || b.visits - a.visits);
      return {
        days: GROWTH_DAYS, countedSince: days.map((day) => day.day).sort()[0] ?? null,
        steps: [
          { id: "saw", words: "Saw the website", count: total },
          { id: "asked", words: "Asked to join", count: people.size },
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
    },
  };
}

export const growthRoutes = (growth) => ({ "GET /api/control/growth": (claims) => growth.read(claims) });
