import { expect, it } from "vitest";
import { bookingPageData, servicePageData, eventData, eventsPageData } from "./sectionSeo";
import { canonicalUrl } from "./canonicalUrl";
import { bookStructuredData } from "./bookSeo";

const shop = { name: "Studio North", siteBase: "https://north.example/", sells: "hair", home: "Home" };
const event: any = { id: "abc123def", title: "Zine night", description: "Bring scissors", start: "2027-01-10T23:00:00Z", end: "2027-01-11T01:00:00Z", venue: "The Hall", address: "1 Main St", tickets: [{ id: "t", name: "Seat", priceMinor: 1500, maxPerOrder: 4, left: 3, soldOut: false }] };

it("names a booking shop as its own kind, with its services and hours", () => {
  const [place, crumbs]: any[] = bookingPageData({ on: true, currency: "CAD", services: [{ id: "s", name: "Cut", description: "", minutes: 30, priceMinor: 8500, payment: "full", location: "" }], hours: [[], [{ start: "10:00", end: "18:00" }]] } as any, shop, "Book a time") as any;
  expect(place["@type"]).toBe("HairSalon");
  expect(place["@id"]).toBe("https://north.example/#organization");
  expect(JSON.stringify(place)).toContain("85.00");
  expect(place.openingHoursSpecification).toEqual([{ "@type": "OpeningHoursSpecification", dayOfWeek: "https://schema.org/Monday", opens: "10:00", closes: "18:00" }]);
  expect(crumbs["@type"]).toBe("BreadcrumbList");
});
it("gives each event its own address, its price and whether it is still on", () => {
  const one: any = eventData(event, "CAD", shop);
  expect(one.url).toMatch(/\/events\?event=abc123def$/);
  expect(one.eventStatus).toBe("https://schema.org/EventScheduled");
  expect((eventData({ ...event, cancelled: true }, "CAD", shop) as any).eventStatus).toBe("https://schema.org/EventCancelled");
  expect(eventData({ ...event, venue: "", address: "" }, "CAD", shop)).toBeNull();
  expect(eventsPageData([event, { ...event, id: "zzz999yyy" }], undefined, "CAD", shop, "Events")).toHaveLength(3);
  expect(eventsPageData([event, { ...event, id: "zzz999yyy" }], event, "CAD", shop, "Events")).toHaveLength(2);
});
it("keeps an event in the page's address, and drops every other question", () => {
  expect(canonicalUrl("https://north.example/events/?event=abc123def&utm_source=x")).toMatch(/\/events\?event=abc123def$/);
  expect(canonicalUrl("https://north.example/events?event=<x>")).toMatch(/\/events$/);
  expect(canonicalUrl("https://north.example/books/a?event=abc123def")).toMatch(/\/books\/a$/);
});
it("sends a real barcode and never an empty list of photos", () => {
  const tote: any = bookStructuredData({ id: "t", title: "Tote", price: 20, category: "Bags", kind: "other", barcode: "4006381333931", photos: [] } as any, { currency: "CAD", url: "https://north.example/products/tote" } as any);
  expect(tote.gtin).toBe("4006381333931");
  expect(tote).not.toHaveProperty("image");
});
it("tells Google one service, its price as shown, and who offers it", () => {
  const cut: any = { id: "s", name: "Cut", description: "A wash and a cut.", minutes: 30, priceMinor: 8500, payment: "full", location: "12 King St", group: "Hair" };
  const read = (s: any) => servicePageData(s, "CAD", shop, "Book a time", "/book/cut") as any[];
  const [service, trail] = read(cut);
  expect(service).toMatchObject({ "@type": "Service", url: "https://north.example/book/cut", serviceType: "Hair", offers: { price: "85.00", priceCurrency: "CAD" }, provider: { "@type": "HairSalon", address: "12 King St" } });
  expect(trail.itemListElement).toHaveLength(3);
  expect(read({ ...cut, priceShown: "varies" })[0].offers).toBeUndefined();
  expect(read({ ...cut, priceShown: "from" })[0].offers.priceSpecification.minPrice).toBe("85.00");
  expect(read({ ...cut, lengths: [{ minutes: 30, priceMinor: 8500 }, { minutes: 60, priceMinor: 12000 }] })[0].offers).toMatchObject({ lowPrice: "85.00", highPrice: "120.00", offerCount: 2 });
});
