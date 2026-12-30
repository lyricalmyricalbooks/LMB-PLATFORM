// A services shop's website (bookings plan 4, fix 2): a salon or a tutor with nothing to sell online shows no bag,
// wishlist or currency picker, no "Shop" or "Track your order" footer links and no shipping or returns policy links.
// Pure; useSiteData applies it to the settings shoppers read. The stored settings are never changed.
import { sellsServices } from "../../../shared/shopSells";
import { SERVICES_ABOUT, SERVICES_ANNOUNCEMENT } from "../../admin/sells";
import { SIGNS } from "./openingDay";

/** The header switches a services website starts with; an owner who sets one in Studio is followed. */
const HIDDEN_UNTIL_SET = ["hideCartButton", "hideHeaderWishlist", "hideCurrencySelector"] as const;
/** Policies only a shop that ships things needs. */
const SHIPPING_POLICIES = ["shipping", "returns"] as const;

/**
 * A services shop's website is for booking, not buying: one whose type is Services (settings/website `shopKind`, copied
 * by the server when the owner changes type; products a product shop had stay out of sight), or, before that copy
 * existed, a services shop with no products on sale. A product shop keeps the bag, and Products and services shows it
 * once it has a product on sale.
 */
export function isServicesStorefront(sells: string | null | undefined, productCount: number, shopKind?: string | null): boolean {
  if (shopKind === "services") return true;
  if (shopKind === "products") return false;
  return sellsServices(sells) && productCount === 0;
}

/** The settings a services website shows; any other shop's settings come back unchanged. */
export function withServicesStorefront<T extends Record<string, any>>(settings: T, productCount: number): T {
  if (!settings || !isServicesStorefront(settings.sells, productCount, settings.shopKind)) return settings;
  const design: Record<string, any> = { ...(settings.design || {}) };
  for (const key of HIDDEN_UNTIL_SET) if (design[key] === undefined) design[key] = true;
  // Nothing is on sale, so a "Shop" link in the menu (some starters set one) would open an empty page.
  design.navShopLink = "off";
  const out: Record<string, any> = { ...settings, design, servicesStorefront: true };
  if (settings.policies && typeof settings.policies === "object") {
    out.policies = { ...settings.policies };
    for (const key of SHIPPING_POLICIES) delete out.policies[key];
  }
  return out as T;
}

/**
 * Whether the shop has never taken a booking online (openingDay.ts): the server writes `bookingsLive` the first time it does,
 * and a shop that closes for a while keeps it as false. The designer says so itself (admin/studio/designerBookings.ts).
 */
export const neverTookBookings = (settings: Record<string, any> | null | undefined, preview: boolean): boolean =>
  preview ? settings?.previewBookings?.unopened === true : settings?.bookingsLive == null;

/** The starting banner and footer say "book online, any time": both wait while the "Booking opens soon" sign is out. An owner's
 *  own words stay. */
export function withoutEarlyBanner<T extends Record<string, any>>(settings: T, preview: boolean): T {
  const design = settings?.design;
  const banner = design?.announcementText === SERVICES_ANNOUNCEMENT, about = design?.copy?.footerAbout === SERVICES_ABOUT;
  if ((!banner && !about) || design.openingDay === false || !Object.hasOwn(SIGNS, String(design.themeBase?.id || "")) || !neverTookBookings(settings, preview)) return settings;
  return { ...settings, design: { ...design, ...(banner && { announcementText: "" }), ...(about && { copy: { ...design.copy, footerAbout: "" } }) } };
}

/**
 * Whether the website leads with booking (make bookings real, part 1): a services website, or a Products and services
 * shop whose owner said most customers come for the services (settings/website `shopLead`, copied by the server from
 * firstWeek/start `leadSide`; services when not said, as in the admin's leadSideOf). Such a website shows a "Book a
 * time" button where a product shop shows its bag, instead of a small calendar icon. A product shop never leads.
 */
export function leadsWithBooking(settings: Record<string, any> | null | undefined, productCount: number): boolean {
  if (!settings || settings.shopKind === "products") return false;
  if (settings.shopKind === "services") return true;
  if (settings.shopKind === "both") return settings.shopLead !== "products";
  // A shop whose type was never copied: a services shop leads, with products on sale too (a Both shop's default).
  if (!sellsServices(settings.sells)) return false;
  return isServicesStorefront(settings.sells, productCount, settings.shopKind) || settings.shopLead !== "products";
}
