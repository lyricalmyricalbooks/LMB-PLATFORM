// The public website's visit counter (24 December 2026): POST /api/visit { by } adds one to today's number, under how the
// visitor came. Only the day, the number and the kind are kept (waitlist/cameBy.js): no address, no device, no page.
// Search engines' own readers aren't people, so they aren't counted. For the control room's Growth page (growth.js).
import { CAME_BY } from "../waitlist/cameBy.js";

const NOT_A_PERSON = /bot|crawl|spider|slurp|headless|preview|monitor|lighthouse|facebookexternalhit/i;

export function createVisits({ store, now = () => new Date(), log = console.error }) {
  return {
    async count(request) {
      const by = request?.body?.by;
      const reader = String(request?.headers?.["user-agent"] ?? "");
      if (!CAME_BY.includes(by) || !reader || NOT_A_PERSON.test(reader)) return {};
      try { await store.add(now().toISOString().slice(0, 10), by); } catch (failure) { log(`a visit wasn't counted: ${failure?.message ?? failure}`); }
      return {};
    },
  };
}

export const visitPublicRoutes = (visits) => ({ "POST /api/visit": (request) => visits.count(request) });
