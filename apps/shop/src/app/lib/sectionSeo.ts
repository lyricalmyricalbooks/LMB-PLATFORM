// What search engines are told about the Book a time and Events pages (bookSeo.ts holds the shared builders). Pure.
import { bookingReserveJsonLd } from "../../shared/bookingTimes";
import { breadcrumbData, eventStructuredData, schemaTypeForShop } from "./bookSeo";
import { canonicalUrl } from "./canonicalUrl";
import { cardPrice, type BookingInfo, type BookingServiceView } from "../features/site/bookTimeRules";
import { eventState, lowestPrice, type EventView } from "../features/site/eventsRules";

export type ShopSeo = { name: string; siteBase: string; sells?: unknown; home: string };

const crumbs = (shop: ShopSeo, name: string, url: string) => breadcrumbData([{ name: shop.home, url: shop.siteBase }, { name, url }]);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The shop as a place that takes bookings: its services with their prices, its opening hours and the way to book. */
export function bookingPageData(info: BookingInfo | null, shop: ShopSeo, title: string, pathOf?: (id: string) => string) {
  const url = new URL("book", shop.siteBase).href;
  if (!info?.on || !info.services?.length) return crumbs(shop, title, url);
  const services = info.services.map((s) => ({ name: s.name, description: s.description, payment: s.payment, priceMinor: s.priceShown === "varies" ? 0 : s.priceMinor, ...(pathOf ? { url: new URL(pathOf(s.id).slice(1), shop.siteBase).href } : {}) }));
  const hours = (info.hours || []).flatMap((windows, day) => (windows || []).map((w) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAYS[day]}`, opens: w.start, closes: w.end })));
  return [
    {
      ...bookingReserveJsonLd({ shopName: shop.name, url, services, currency: info.currency || "CAD" }),
      "@type": schemaTypeForShop(shop.sells),
      "@id": `${shop.siteBase}#organization`,
      url: shop.siteBase,
      ...(hours.length ? { openingHoursSpecification: hours } : {}),
    },
    crumbs(shop, title, url),
  ];
}

/** One service on its own page: what it is, its price (or its lengths' prices), where it happens and who offers it. */
export function servicePageData(s: BookingServiceView, currency: string, shop: ShopSeo, title: string, path: string) {
  const url = new URL(path.slice(1), shop.siteBase).href;
  const shown = cardPrice(s);
  const money = (minor: number) => (minor / 100).toFixed(2);
  const lengths = (s.lengths?.length || 0) >= 2 ? s.lengths! : [];
  const offers = shown.varies ? null
    : lengths.length ? { "@type": "AggregateOffer", lowPrice: money(Math.min(...lengths.map((l) => l.priceMinor))), highPrice: money(Math.max(...lengths.map((l) => l.priceMinor))), offerCount: lengths.length, priceCurrency: currency, url }
    : shown.from ? { "@type": "Offer", url, priceSpecification: { "@type": "PriceSpecification", minPrice: money(shown.minor), priceCurrency: currency } }
    : { "@type": "Offer", url, price: money(shown.minor), priceCurrency: currency };
  return [
    {
      "@context": "https://schema.org", "@type": "Service", "@id": `${url}#service`, name: s.name, url,
      ...(s.description ? { description: s.description } : {}),
      ...(s.photo ? { image: s.photo } : {}),
      ...(s.group ? { serviceType: s.group } : {}),
      ...(offers ? { offers } : {}),
      provider: { "@type": schemaTypeForShop(shop.sells), "@id": `${shop.siteBase}#organization`, name: shop.name, url: shop.siteBase, ...(s.location && !s.atClient && !s.online ? { address: s.location } : {}) },
      potentialAction: { "@type": "ReserveAction", target: url },
    },
    breadcrumbData([{ name: shop.home, url: shop.siteBase }, { name: title, url: new URL("book", shop.siteBase).href }, { name: s.name, url }]),
  ];
}

/** One event for Google's event results. Null when it has no place to name: Google refuses an event without one. */
export function eventData(event: EventView, currency: string, shop: ShopSeo) {
  if (!event.title || !event.start || !(event.online || event.venue || event.address)) return null;
  const url = canonicalUrl(new URL(`events?event=${encodeURIComponent(event.id)}`, shop.siteBase).href);
  const from = lowestPrice(event);
  return eventStructuredData({
    name: event.title, description: event.description, startDate: event.start, endDate: event.end, url, image: event.photo,
    locationName: event.venue, locationAddress: event.address || event.venue,
    // The joining link is only for ticket holders, so an online event names its own page.
    ...(event.online && !event.venue && !event.address ? { onlineUrl: url } : {}),
    ...(from === null || from === undefined ? {} : { price: from / 100 }), currency,
    availability: eventState(event) === "soldOut" ? "SoldOut" : "InStock",
    cancelled: event.cancelled, organizerName: shop.name, organizerUrl: shop.siteBase,
  });
}

/** The Events page: one event on its own address, or every event coming up. */
export function eventsPageData(events: EventView[], picked: EventView | undefined, currency: string, shop: ShopSeo, title: string) {
  const list = new URL("events", shop.siteBase).href;
  const shown = (picked ? [picked] : events).map((e) => eventData(e, currency, shop)).filter((e) => e !== null);
  return [...shown, picked
    ? breadcrumbData([{ name: shop.home, url: shop.siteBase }, { name: title, url: list }, { name: picked.title, url: canonicalUrl(`${list}?event=${encodeURIComponent(picked.id)}`) }])
    : crumbs(shop, title, list)];
}
