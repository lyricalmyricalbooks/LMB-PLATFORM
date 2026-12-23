// The words that describe a service on the booking page and on its own page (/book/<slug>): its price, lengths, how it is
// paid, the days its people work and its next free times. Every fixed word is Text & labels › Bookings page.
import { addDays, dayOf } from "../../../shared/bookingTimes";
import { asPerson, cardPrice, frenchBooking, lengthText, moneyText, paysUpFront, shownLength, takesDeposit, timeText, upFrontMinor, withTax, type BookingInfo, type BookingPerson, type BookingServiceView } from "./bookTimeRules";

export type Copy = (key: string, vars?: Record<string, string | number>) => string;

/** A service's lengths for its listing: "45 min", or "45 min – 1 hr 30 min" when it comes in several. */
export function lengthsText(s: BookingServiceView): string {
  const all = (s.lengths?.length || 0) >= 2 ? s.lengths!.map((l) => l.minutes) : [s.minutes];
  const lo = Math.min(...all), hi = Math.max(...all);
  return lo === hi ? shownLength(lo, s.lengthAtLeast) : `${lengthText(lo)} – ${shownLength(hi, s.lengthAtLeast)}`;
}

/** What a client should know before picking a service: first-visit price, class minimum, course, how and when it's paid, packs. */
export function serviceNotes(s: BookingServiceView, currency: string, c: Copy): string[] {
  return [
    s.introPriceMinor && s.introPriceMinor < s.priceMinor ? c("bookTimeIntroPrice", { price: moneyText(s.introPriceMinor, currency) }) : "",
    s.minPlaces ? c("bookTimeClassMinimum", { count: s.minPlaces }) : "",
    s.courseStarts?.length ? (s.joining ? c("bookTimeCourseLate", { count: s.courseStarts.length, of: s.joining.of }) : c("bookTimeCourseCount", { count: s.courseStarts.length })) : "",
    s.priceMinor > 0 && !paysUpFront(s) ? c("bookTimePayAtShop") : "",
    takesDeposit(s) ? depositNote(s, currency, c) : "",
    s.holdCard ? c("bookTimeCardNote", { fee: moneyText(s.lateFeeMinor || 0, currency) }) : "",
    s.packVisits ? `${c("bookTimePackOffer", { visits: s.packVisits, price: `${moneyText(s.packPriceMinor || 0, currency)}${s.taxMinor ? ` ${c("bookTimePlusTax")}` : ""}` })}${s.packAnyClass ? ` · ${c("bookTimePackAnyClass")}` : ""}` : "",
  ].filter(Boolean);
}

/** The deposit line: what is taken now and what is left, or "the rest" when the price is set at the visit. */
export function depositNote(s: BookingServiceView, currency: string, c: Copy, addTax = true): string {
  const p = addTax ? withTax(s) : s;
  const deposit = moneyText(upFrontMinor(p), currency);
  return s.priceShown === "varies" ? c("bookTimeDepositVaries", { deposit }) : c("bookTimeDepositNote", { deposit, rest: moneyText(p.priceMinor - upFrontMinor(p), currency) });
}

/** Its price as listed: "From $68", "$45", "Free", "Price varies", with "plus tax" when tax comes on top. */
export function priceLine(s: BookingServiceView, people: readonly BookingPerson[], currency: string, c: Copy): string {
  const shown = cardPrice(s, people);
  if (shown.varies) return c("bookTimePriceVaries");
  if (shown.minor <= 0) return c("bookTimeFree");
  const price = shown.from ? c("bookTimeFromPrice", { price: moneyText(shown.minor, currency) }) : moneyText(shown.minor, currency);
  return s.taxMinor ? `${price} ${c("bookTimePlusTax")}` : price;
}

/** Where it happens: "At your place", or the place the shop gave it ("" when it gave none). */
export const placeLine = (s: BookingServiceView, c: Copy): string => (s.atClient ? c("bookTimeAtYourPlace") : s.location || "");

const lang = () => (frenchBooking() ? "fr-CA" : undefined);
const capital = (word: string) => word.charAt(0).toLocaleUpperCase() + word.slice(1);

/** A free time as short as it can be said: "Today 2:30 PM", "Tomorrow 10:00 AM", "Thu 11:15 AM", "Thu, Jan 8 11:15 AM". */
export function nextTimeText(iso: string, zone: string, today: string): string {
  const day = dayOf(Date.parse(iso), zone);
  const time = timeText(iso, zone);
  if (day === today || day === addDays(today, 1)) return `${capital(new Intl.RelativeTimeFormat(lang(), { numeric: "auto" }).format(day === today ? 0 : 1, "day"))} ${time}`;
  const near = day < addDays(today, 7);
  return `${capital(new Date(iso).toLocaleDateString(lang(), { timeZone: zone, weekday: "short", ...(near ? {} : { day: "numeric", month: "short" }) }))} ${time}`;
}

/** The first `max` times free in a `bookingTimes` answer, spread over at least two days when it can; full class times are left out. */
export function firstFreeTimes(days: Record<string, string[]>, left: Record<string, number> = {}, max = 3): string[] {
  const byDay = Object.keys(days).sort().map((day) => (days[day] || []).filter((iso) => left[iso] !== 0)).filter((list) => list.length);
  if (!byDay.length) return [];
  const first = byDay[0].slice(0, byDay.length > 1 ? max - 1 : max);
  return [...first, ...byDay.slice(1).map((list) => list[0])].slice(0, max);
}

/** The weekdays someone works (0 = Sunday): "Mon to Thu", "Mon, Wed, Fri", "Every day"; "" when they aren't said. */
export function workDaysText(days: readonly number[] | undefined, c: Copy): string {
  const week = [1, 2, 3, 4, 5, 6, 0].filter((d) => days?.includes(d));
  if (!week.length) return "";
  if (week.length === 7) return c("bookTimeEveryDay");
  // 4 January 2026 was a Sunday, so 4 + weekday is that weekday.
  const name = (d: number) => capital(new Date(Date.UTC(2026, 0, 4 + d, 12)).toLocaleDateString(lang(), { timeZone: "UTC", weekday: "short" }));
  const at = (d: number) => (d + 6) % 7;
  const run = week.length > 2 && at(week[week.length - 1]) - at(week[0]) === week.length - 1;
  return run ? c("bookTimeDayRange", { from: name(week[0]), to: name(week[week.length - 1]) }) : week.map(name).join(", ");
}

/** Someone's own price for this service when it isn't the listed one ("" otherwise). */
export function ownPrice(s: BookingServiceView, person: BookingPerson, currency: string): string {
  const minor = asPerson(s, person).priceMinor;
  return minor !== s.priceMinor && minor > 0 && s.priceShown !== "varies" ? moneyText(minor, currency) : "";
}

/** Up to `max` other services to look at next: the same group first, then those with a photo, in the shop's order. */
export function otherServices(info: BookingInfo, s: BookingServiceView, max = 3): BookingServiceView[] {
  const score = (o: BookingServiceView) => (o.group && o.group === s.group ? 0 : 2) + (o.photo ? 0 : 1);
  return (info.services || []).filter((o) => o.id !== s.id).map((o, i) => ({ o, i })).sort((a, b) => score(a.o) - score(b.o) || a.i - b.i).slice(0, max).map(({ o }) => o);
}

/** What search results say about a service: "Cut and style, from $68", and its description with length, place and "Book online". The owner's own words for Google win. */
export function serviceSearchWords(s: BookingServiceView, people: readonly BookingPerson[], currency: string, c: Copy): { title: string; description: string } {
  const shown = cardPrice(s, people);
  const money = moneyText(shown.minor, currency).replace(/[.,]00(?!\d)/, "");
  const price = shown.varies || shown.minor <= 0 ? "" : shown.from ? c("bookTimeFromPrice", { price: money }).replace(/^./, (l) => l.toLocaleLowerCase()) : money;
  const facts = c("bookTimeSearchLine", { facts: [lengthsText(s), s.atClient ? c("bookTimeAtYourPlace") : s.location || ""].filter(Boolean).join(", ") });
  const about = s.description.replace(/\s+/g, " ").trim();
  const room = 158 - facts.length - 1;
  const short = about.length <= room ? about : `${about.slice(0, room - 1).replace(/\s+\S*$/, "").replace(/[\s,;:.]+$/, "")}…`;
  return { title: s.searchTitle || [s.name, price].filter(Boolean).join(", "), description: s.searchDescription || [short && !/[.!?…]$/.test(short) ? `${short}.` : short, facts].filter(Boolean).join(" ") };
}
