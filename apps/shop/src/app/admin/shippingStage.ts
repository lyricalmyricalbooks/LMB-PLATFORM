// Get started: shipping (plan 17.11). Pure: which starter fits the press's country, the ship-from
// address checks (step 1's details), the shipping profile the step makes, and whether the step still shows.
// The profile itself is made by the shipping rules already in Settings (shippingProfileStarters.ts, plan 6.9 step 4);
// this step only confirms one starter and never makes a second profile when the shop already has one, so a re-run is safe.

import { buildNewProfile, starterPrices, type ProfileStarterId, type QuickZonePrice } from "./shippingProfileStarters";
import { POSTAL_LABEL } from "./moneySign";
import { countryCode } from "./shippingCountries";

/** The starters a press can confirm here. "copy" needs another profile, and "blank" makes nothing (see below). */
export type ShippingStarter = Exclude<ProfileStarterId, "copy">;

/** What the step records once it is finished or skipped (firstWeek/start › shipping). */
export interface ShippingMarker {
  at: string;
  /** The starter that was confirmed and made. Left out when nothing was made. */
  starter?: ShippingStarter;
  /** True when the step made no profile: the shop already had one, the press chose to set shipping up later, or the country needs it by hand. */
  skipped?: boolean;
}

/** The name the starter profile is saved under. */
export const STARTER_PROFILE_NAME = "Standard shipping";

/** Canada gets the Canada and rest-of-world set, the United States the two-country set. Other countries start empty: their zones need the press's own choices. */
export function shippingStarterFor(country: string): ShippingStarter {
  const code = countryCode(country);
  if (code === "CA") return "world";
  if (code === "US") return "north-america";
  return "blank";
}

/** The ship-from address (plan 17.2's details), checked the same way step 1 checks it. Returns plain sentences, one per gap. */
export function shipFromProblems(location: any): string[] {
  const out: string[] = [];
  if (!String(location?.street || "").trim()) out.push("Add the street address your orders ship from.");
  if (!String(location?.city || "").trim()) out.push("Add your city.");
  if (!String(location?.zip || "").trim()) out.push(`Add your ${POSTAL_LABEL.toLowerCase().replace("zip", "ZIP")}.`);
  if (!String(location?.country || "").trim()) out.push("Choose your country.");
  return out;
}

/** The address as one line for the step, or nothing when it isn't complete. */
export function shipFromLine(location: any): string {
  if (shipFromProblems(location).length) return "";
  return [location.street, location.city, location.state, location.zip, location.country]
    .map(part => String(part || "").trim()).filter(Boolean).join(", ");
}

/** The post's usual time, in business days after a parcel is sent (checkout says "business days"), and in the page's words. */
export const USUAL_DAYS: Record<"home" | "neighbour" | "world", { days: string; words: string }> = {
  home: { days: "3–7", words: "3 to 7 days" },
  neighbour: { days: "6–10", words: "6 to 10 days" },
  world: { days: "10–20", words: "2 to 4 weeks" },
};

/** What the opener's delivery page changed before the shipping was made. */
export type StarterEdits = {
  /** First-item prices by zone key ("ca", "us", "world"). A home price carries its far-off zone along. */
  prices?: Record<string, number>;
  /** Orders of this much and over ship free at home; null or 0 = never. */
  freeOver?: number | null;
  /** People can collect their order. */
  pickup?: boolean;
};

const roundCents = (n: number) => Math.round(n * 100) / 100;

/** The starter's zones with the owner's prices on them. Each extra item never costs more than the first. */
export function editedPrices(starter: ShippingStarter, sells?: string | null, edits: StarterEdits = {}): QuickZonePrice[] {
  const rows = starterPrices(starter, sells);
  const home = rows[0];
  const typed = home ? edits.prices?.[home.key] : undefined;
  const scale = home && typed !== undefined && Number(home.first) > 0 ? typed / Number(home.first) : 1;
  return rows.map((row, i) => {
    const first = row.key === "far" ? (scale === 1 ? Number(row.first) : roundCents(Number(row.first) * scale)) : edits.prices?.[row.key] ?? Number(row.first);
    const usual = i === 0 || row.key === "far" ? USUAL_DAYS.home : row.restOfWorld ? USUAL_DAYS.world : USUAL_DAYS.neighbour;
    return { ...row, first: first.toFixed(2), extra: Math.min(Number(row.extra), first).toFixed(2), days: row.key === "far" ? "" : usual.days };
  });
}

/**
 * The profile for the confirmed starter, shaped the way Settings saves a new one. `blank` returns null: nothing is made,
 * and the press sets its zones in Settings › Shipping.
 */
export function starterProfile(starter: ShippingStarter, newId: () => string, sells?: string | null, edits: StarterEdits = {}) {
  if (starter === "blank") return null;
  const profile = buildNewProfile({ name: STARTER_PROFILE_NAME, starter, prices: editedPrices(starter, sells, edits) }, newId);
  const home: any = profile.zones[0];
  if (home && edits.freeOver && edits.freeOver > 0) home.rates[0].freeOver = edits.freeOver;
  if (home && edits.pickup) home.rates.push({ id: newId(), name: "Pick up your order", type: "pickup", enabled: true, base: 0, additional: 0, deliveryDays: "", minPrice: null, maxPrice: null });
  return profile;
}

/** Whether the step is still to show: a press that went through step 1 (its details), is not a stockroom-only plan, has its look, and hasn't finished this step. Shops made before Get started never see it. */
export function shippingStepShows(doc: { details?: unknown; plan?: string; welcome?: unknown; shipping?: unknown } | null): boolean {
  return !!doc && !!doc.details && doc.plan !== "stockroom" && !!doc.welcome && !doc.shipping;
}
