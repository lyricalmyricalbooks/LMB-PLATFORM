// Marketing › Refer a shop (Refer a shop, 24 December 2026): shops that brought other shops, what the free months cost, and what
// the new shops' fees have paid since. Read only; the offer itself is saved with the other settings
// (POST /api/control/settings, `referrals.*`). The pairs come from billing's own rows (services/billing/shopReferrals.js).
//
//   GET /api/control/referrals   { offer, pairs, totals: { paying, costs, paid } }, cents by currency
import { ControlError, adminOf } from "./controlRoom.js";

const add = (into, cents) => { for (const [code, n] of Object.entries(cents ?? {})) if (n) into[code] = (into[code] ?? 0) + n; return into; };

export function createReferralDesk({ admins, referrals, now = () => new Date() }) {
  return {
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      let read;
      try {
        read = await Promise.all([referrals.pairs(), referrals.offer()]);
      } catch (failure) {
        throw new ControlError(502, `The referrals can’t be read right now: ${failure.message}`);
      }
      const [pairs, offer] = read;
      return {
        offer, pairs,
        totals: {
          paying: pairs.filter((pair) => pair.state === "paying").length,
          costs: pairs.reduce((sum, pair) => add(sum, pair.costs), {}),
          paid: pairs.reduce((sum, pair) => add(sum, pair.paid), {}),
        },
      };
    },
  };
}

export const referralDeskRoutes = (desk) => ({ "GET /api/control/referrals": (claims) => desk.list(claims) });
