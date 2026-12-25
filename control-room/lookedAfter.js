// What a shop still has to look after when one of its features goes off (24 December 2026): times booked, tickets sold,
// members paying every month. When there is something, the shop's own switch stays on and `platform/features.closed.<id>`
// (or `kept`, for a feature it is told about by id) says nobody new may start. The shop's server keeps every sweep,
// member page and ticket working and its owner keeps the page; only the ways in close. With nothing there, the feature
// simply goes.
const RECORDS = {
  // Visits paid for ahead count too: a pack with visits on it, and a plan that includes some.
  bookings: [{ in: "bookings" }, { in: "bookingPacks", limit: 100, counts: (pack) => pack?.status !== "closed" }, { in: "membershipPlans", limit: 100, counts: (plan) => Number(plan?.includedVisits) > 0 }],
  events: { in: "events" },
  classes: { in: "bookingServices", limit: 100, counts: (one) => Number(one?.places) > 1 },
  giving: { in: "gifts" },
  memberships: { in: "memberships" },
  rentals: { in: "rentals" },
  repeats: { in: "repeats" },
  giftcards: { in: "giftCards" },
};

/** Whether the shop has anything of this feature to look after. Not being able to look counts as yes: nobody is dropped. */
export async function stillThere(shopData, shopId, id) {
  const looks = [RECORDS[id] ?? []].flat();
  if (!looks.length) return false;
  if (!shopData?.find) return true;
  try {
    for (const look of looks) {
      const found = await shopData.find(shopId, look.in, { limit: look.limit ?? 1 });
      if (found.some((doc) => (look.counts ? look.counts(doc.data) : true))) return true;
    }
    return false;
  } catch { return true; }
}

/**
 * Puts a way's (or Bookings') links out on the shop's website, or lets them back: settings/website `waysClosed`, read by
 * apps/shop/src/shared/featureSwitches.ts. A shop with no website settings yet has no links to put out.
 */
export async function closeOnWebsite(shopData, shopId, id, closed) {
  const website = await shopData.get(shopId, "settings/website");
  if (!website) return false;
  const was = Array.isArray(website.waysClosed) ? website.waysClosed : [];
  if (was.includes(id) === closed) return false;
  await shopData.set(shopId, "settings/website", { waysClosed: closed ? [...was, id] : was.filter((one) => one !== id) }, { fields: ["waysClosed"] });
  return true;
}

/** `platform/features` with one feature shut to anybody new, or open again. */
export function withClosed(saved, id, shut) {
  const { closed, ...features } = saved ?? {};
  const { [id]: _was, ...rest } = closed ?? {};
  const next = shut ? { ...rest, [id]: true } : rest;
  return Object.keys(next).length ? { ...features, closed: next } : features;
}
