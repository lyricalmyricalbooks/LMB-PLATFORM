// What each card of the link page shows right now, worked out from the shop's own products and services (pure). The owner's
// card only says which things; names, photos, prices, stock and free times always come from the shop, so an old card can't
// show an old price or lead to a page that is gone.
import { choicePhoto } from "../../../shared/productOptions";
import { FIRST_SERVICES, NEWEST_PRODUCTS, NEXT_DATES, type LinkCard } from "../../../shared/linkPage";
import { productHref, productSlugOf } from "../../lib/productHref";
import { editionPrices, shelfPrice } from "./displayPrice";
import { perLabel, soldAmount } from "../../../shared/soldByAmount";
import { isLiveBook } from "./liveBook";
import { notForSale } from "./comingSoon";
import { smallPhotoUrl } from "./photoSources";
import { isGiftCardProduct } from "./promotions";
import type { BookingServiceView } from "./bookTimeRules";
import { signUpPath, type TimetableInfo } from "./classesRules";
import { eventState, type EventView } from "./eventsRules";
import { dayOf } from "../../../shared/bookingTimes";

export type ProductNow = { id: string; title: string; href: string; photo: any; price: number; /** "m" or "100 g" for a product sold by amount, else "". */ per: string; from: boolean; left: number | null; soldOut: boolean; soon: boolean };

/** A product as the page shows it. `left` is only a number once stock is low (the shop's own low-stock line). */
export function productNow(book: any, lowAt = 5): ProductNow {
  const stock = Number(book.stockLevel ?? 999), soon = notForSale(book);
  return {
    id: book.id, title: String(book.title || ""), href: productHref(book.slug || book.id), photo: choicePhoto(book, null) ?? null,
    price: shelfPrice(book), per: soldAmount(book) ? perLabel(soldAmount(book)!) : "", from: new Set(editionPrices(book)).size > 1, left: stock > 0 && stock !== 999 && stock <= lowAt ? stock : null, soldOut: !soon && stock <= 0, soon,
  };
}

/** The products card: the ones picked, in order, or the newest. Sold out, hidden and not-yet-on-sale products leave it, and
 *  the newest never repeat `above`, the product on the big card. */
export function cardProducts(card: Pick<LinkCard, "items">, books: any[], lowAt?: number, above?: string): ProductNow[] {
  const live = (books || []).filter((b) => b?.id && isLiveBook(b) && !isGiftCardProduct(b));
  const picked = card.items.length ? card.items.flatMap((id) => live.find((b) => b.id === id) ?? []) : live;
  const ready = picked.map((b) => productNow(b, lowAt)).filter((p) => !p.soldOut && !p.soon);
  return card.items.length ? ready : ready.filter((p) => p.id !== above).slice(0, NEWEST_PRODUCTS);
}

/** The services card: the ones picked, in order, or the first few. */
export function cardServices(card: Pick<LinkCard, "items">, services: BookingServiceView[]): BookingServiceView[] {
  return card.items.length ? card.items.flatMap((id) => services.find((s) => s.id === id) ?? []) : services.slice(0, FIRST_SERVICES);
}

/** The product a card's address opens: undefined = not a product's page, null = a product that is gone. */
export function linkedProduct(to: string, books: any[]): any | null | undefined {
  const slug = productSlugOf(to.split(/[?#]/)[0]);
  if (!slug) return undefined;
  return (books || []).find((b) => (b.slug === slug || b.id === slug) && isLiveBook(b)) ?? null;
}

/** The gift card product shoppers can buy, if the shop sells one. */
export const giftCardProduct = (books: any[]): any | null => (books || []).find((b) => isGiftCardProduct(b) && isLiveBook(b)) ?? null;

export const photoUrl = (photo: any, width: number): string => (typeof photo === "string" ? photo : smallPhotoUrl(photo, width));

/** Tickets left across an event, once the server's count says so: it never says more than one order may hold, so a kind
 *  with plenty left gives null. */
export function ticketsLeft(event: EventView): number | null {
  const kinds = event.tickets.filter((t) => !t.soldOut);
  return kinds.length && kinds.every((t) => t.left < t.maxPerOrder) ? kinds.reduce((sum, t) => sum + t.left, 0) : null;
}

/** Still to come, on sale and not full. */
export const eventIsOn = (event: EventView, nowMs: number): boolean => eventState(event) === "open" && Date.parse(event.start) > nowMs;

/** The events card: the ones picked, or the next few, soonest first. Sold out, called off and past ones leave it. */
export function cardEvents(card: Pick<LinkCard, "items">, events: EventView[], nowMs: number, above?: string): EventView[] {
  const on = (events || []).filter((e) => eventIsOn(e, nowMs)).sort((a, b) => a.start.localeCompare(b.start));
  return card.items.length ? on.filter((e) => card.items.includes(e.id)) : on.filter((e) => e.id !== above).slice(0, NEXT_DATES);
}

export type ClassNow = { key: string; name: string; start: string; priceMinor: number; plusTax: boolean; left: number | null; /** A course's number of dates. */ dates: number; to: string };

/** The classes card: the next dates with a place left, courses among them. `weeks` are the timetable's answers, in order. */
export function cardClasses(card: Pick<LinkCard, "items">, weeks: TimetableInfo[], zone: string, nowMs: number): ClassNow[] {
  const wanted = (id: string) => !card.items.length || card.items.includes(id);
  const all: ClassNow[] = weeks.flatMap((w) => (w.sessions || []).flatMap((s) => {
    const k = (w.classes || []).find((one) => one.id === s.classId);
    return k ? [{ key: `${s.classId}-${s.start}`, id: k.id, name: k.name, start: s.start, priceMinor: k.priceMinor, plusTax: !!k.plusTax, left: s.left as number | null, dates: 1, to: signUpPath(k.id, s.day) }] : [];
  }).filter((s) => wanted(s.id)));
  for (const k of weeks[0]?.courses || []) {
    // Joining late: the next date still to come stands for the course.
    const start = k.starts.find((at) => Date.parse(at) > nowMs);
    if (start && wanted(k.id)) all.push({ key: k.id, name: k.name, start, priceMinor: k.priceMinor, plusTax: !!k.plusTax, left: k.left ?? null, dates: k.starts.length, to: signUpPath(k.id, dayOf(Date.parse(k.starts[0]), zone)) });
  }
  const seen = new Set<string>();
  return all.filter((k) => Date.parse(k.start) > nowMs && k.left !== 0 && !seen.has(k.key) && !!seen.add(k.key)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, card.items.length ? Math.max(NEXT_DATES, card.items.length) : NEXT_DATES);
}
