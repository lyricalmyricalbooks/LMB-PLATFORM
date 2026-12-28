// The website a new shop starts with (the new way to start a shop, 27 December 2026): one made for what they said they sell,
// out of the ones the control room offers. Sign-up saves it with the answers and the shop's admin puts it on by itself
// (apps/shop/src/app/admin/overview/startSetup.ts, which falls back to stageStarters.ts for a shop without one). Pure.
import { answersFor, kindList } from "./kinds.js";

/** What each pick (kinds.js) suits, best first. */
export const FITS = Object.freeze({
  clothing: ["starter-wardrobe", "aurel-editorial"],
  home: ["starter-homeware", "juniper-slow-season"],
  food: ["starter-larder"],
  furniture: ["starter-residence", "starter-homeware"],
  books: ["starter-photobooks", "juniper-catalogue"],
  prints: ["starter-gallery"],
  beauty: ["starter-salon"],
  classes: ["starter-workshop"],
  booked: ["starter-salon", "starter-commission"],
  other: [],
});
/** For everything else, and when nothing above is offered. */
export const ANY = Object.freeze({
  products: ["juniper-slow-season", "aurel-editorial", "juniper-catalogue"],
  services: ["starter-salon", "starter-workshop", "starter-commission"],
});

/** The id of the website for these picks, from `offered` (ids, in the control room's order); "" when none is offered. */
export function siteFor(picks, offered) {
  const ids = kindList((picks ?? []).join(",")), { sellsProducts, leadSide, sells } = answersFor(ids);
  const booked = ids.filter((id) => FITS[id] && ["beauty", "classes", "booked"].includes(id)), things = ids.filter((id) => !booked.includes(id));
  // A shop doing both starts with the side it leads with.
  const bookingsFirst = booked.length > 0 && !(sellsProducts && leadSide === "products") && Boolean(sells);
  const first = bookingsFirst ? [...booked, ...things] : [...things, ...booked];
  const wanted = [...first.flatMap((id) => FITS[id]), ...ANY[bookingsFirst ? "services" : "products"]];
  return wanted.find((id) => offered.includes(id)) ?? offered[0] ?? "";
}
