// Book a time page (features/site/BookTime.tsx): the pure rules. Days and times are the shop's own (the server sends its
// time zone), so a shopper abroad sees the times the shop keeps, with the zone named under the picker.
import { addDays, cleanZone, dayOf, depositOf, joinsVisit, lengthName, MAX_RUN_DAYS, MAX_RUN_VISITS, MAX_RUN_WEEKS, MAX_VISIT_PARTS, visitService } from "../../../shared/bookingTimes";

import type { BookingLinksConfig, BookingQuestion } from "../../../shared/bookingTimes";
export type BookingServiceView = { id: string; name: string; description: string; /** The owner's own words for Google. */ searchTitle?: string; searchDescription?: string; minutes: number; priceMinor: number; payment: "free" | "full" | "deposit" | "atShop"; /** With payment "deposit": the deposit as an amount, or as a percent of the price. */ depositMinor?: number; depositPercent?: number; location: string; questions?: BookingQuestion[]; /** Above 1: a group class with this many places at each time. */ places?: number; /** Card on file: the customer saves a card, and missing the booking may cost `lateFeeMinor`. */ holdCard?: boolean; lateFeeMinor?: number;
  /** Closed to anybody new, and open to this person because the visit is already paid for (a pack, or their membership). */ prepaid?: boolean;
  /** A pack of visits sold with it: `packVisits` visits for `packPriceMinor`, to use within `packDays` (0: no end). */ packVisits?: number; packPriceMinor?: number; packDays?: number;
  /** Sales tax added on top of `priceMinor` when booked (the service charges tax). */ taxMinor?: number;
  /** The tax rate as tax on a million cents, for working out the tax on another price (add-ons, a person's own). */ taxPpm?: number;
  /** A course: every one of its dates, earliest first. One sign-up takes a place on them all. */ courseStarts?: string[];
  /** Its group heading on the booking page ("Cuts") and one photo (plan 4, 2.3). */
  group?: string; photo?: string;
  /** A video call (plan 4, 2.9): the page offers the client their own clock. */ online?: boolean;
  /** Joining a course already under way: the dates missed, of how many, and the whole course's price. */
  joining?: { missed: number; of: number; fullPriceMinor: number };
  /** Clients may book it as a standing appointment: the same time every few weeks, several visits at once. */ repeats?: boolean;
  /** The shop answers each booking first: the client sends a request (plan 4, 2.5). */ approval?: boolean;
  /** At the client's address (plan 4, 2.8): the form asks for it; `areas` are the postal code starts it travels to. */ atClient?: boolean; areas?: string[];
  /** A class that runs only with at least this many signed up (otherwise cancelled and refunded). */ minPlaces?: number;
  /** Its pack is a class pass: it books any weekly class. */ packAnyClass?: boolean;
  /** What someone new to the shop pays the first time (the server decides who is new). */ introPriceMinor?: number;
  /** Group / party booking (plan 5, phase 4): allow 2..maxGroup guests together. */ allowGroup?: boolean; maxGroup?: number;
  /** Multiple locations (plan 5, phase 6): location IDs offering this service. */ locationIds?: string[];
  /** How the price shows (booking menu plan, part 2): "from" ("From $45") or "varies" (set at the visit). */ priceShown?: "from" | "varies";
  /** The visit can run longer than its length: "1 hr 30 min+". */ lengthAtLeast?: boolean;
  /** Add-ons and options the client may tick: each adds minutes and, on a paid service, money. */ extras?: BookingExtraView[];
  /** Service options (plan 4, 2.2): the lengths it comes in, each with its own price; the first is the service's own. */ lengths?: BookingLengthView[] };
/** One length of a service with options. */
export type BookingLengthView = { id: string; name: string; minutes: number; priceMinor: number };
/** An add-on or option of a one-to-one service. */
export type BookingExtraView = { id: string; name: string; minutes: number; priceMinor: number };
/** The service as the client picked it: its length and price with the ticked extras added (the tax grows in step).
 *  Display only: the server works the same out again from the ids. */
export function withPicked<S extends BookingServiceView>(service: S, ids: readonly string[]): S {
  const picked = (service.extras || []).filter((x) => ids.includes(x.id));
  if (!picked.length) return service;
  const minutes = picked.reduce((n, x) => n + x.minutes, 0);
  const money = picked.reduce((n, x) => n + x.priceMinor, 0);
  const taxMinor = taxAt(service, service.priceMinor + money);
  return { ...service, minutes: service.minutes + minutes, priceMinor: service.priceMinor + money, ...(taxMinor !== undefined ? { taxMinor } : {}) };
}
/** The tax on another price of this service, rounded once on the whole amount as the server does. */
function taxAt(service: Pick<BookingServiceView, "taxMinor" | "taxPpm" | "priceMinor">, priceMinor: number): number | undefined {
  if (!service.taxMinor) return service.taxMinor;
  if (service.taxPpm) return Math.round((priceMinor * service.taxPpm) / 1_000_000);
  return service.priceMinor > 0 ? Math.round((service.taxMinor * priceMinor) / service.priceMinor) : service.taxMinor;
}
/**
 * The service in the length the client chose ("" = the first), its tax in step: like the server's `withLength`, so
 * the times asked for and every price shown fit. Display only: the server works it out again from the id.
 */
export function withLengthPick<S extends BookingServiceView>(service: S, id: string): S {
  const lengths = service.lengths || [];
  const length = lengths.length >= 2 ? lengths.find((l) => l.id === id) || lengths[0] : null;
  if (!length) return service;
  const taxMinor = taxAt(service, length.priceMinor);
  return { ...service, minutes: length.minutes, priceMinor: length.priceMinor, ...(taxMinor !== undefined ? { taxMinor } : {}) };
}
/** "From 50.00" on a service list: the cheapest of its lengths (the service's own price when it has none). */
export const fromPrice = (service: Pick<BookingServiceView, "priceMinor" | "lengths">): number =>
  (service.lengths?.length || 0) >= 2 ? Math.min(...service.lengths!.map((l) => l.priceMinor)) : service.priceMinor;
/** What a length is called on the page: its own name, else its length. */
export const lengthLabel = lengthName;
/** The ticked extras that cost something (a pack can't pay for those). */
export const pricedPicks = (service: Pick<BookingServiceView, "extras"> | null | undefined, ids: readonly string[]): boolean =>
  (service?.extras || []).some((x) => ids.includes(x.id) && x.priceMinor > 0);
export type BookingLocationView = { id: string; name: string; address: string; phone?: string };
export type BookingInfo = { on: boolean; /** Some kinds take nobody new just now: a signed-in member asks again for the ones their plan includes. */ someClosed?: boolean; zone?: string; currency?: string; cancelHours?: number; maxDaysAhead?: number; today?: string; services?: BookingServiceView[]; locations?: BookingLocationView[]; links?: BookingLinksConfig;
  /** The shop's opening hours, Sunday first ("09:00" to "17:00" windows; none = closed). */
  hours?: Array<Array<{ start: string; end: string }>>;
  /** The next seven days as the shop is really open (holidays and days off counted), today first. */
  week?: Array<{ day: string; hours: Array<{ start: string; end: string }> }>;
  /** Approved reviews of visits, newest first, for the Client reviews section (empty while the shop doesn't take them). */
  reviews?: VisitReview[];
  /** The shop has a discount code that works on bookings, so the form offers a code box. */
  codes?: boolean;
  /** The shop has gift cards, so the form offers a gift card box on paid services. */
  giftCards?: boolean;
  /** The shop sends reminders by text, so the form offers "Text me reminders" next to the phone number. */
  texts?: boolean;
  /** The shop sends promo texts (plan 4, 5.6), so the form offers "Text me offers", its own yes apart from reminders. */
  promoTexts?: boolean;
  /** The shop sends birthday emails (plan 4, 5.4), so the form asks for a birthday (optional, month and day). */
  birthday?: boolean;
  /** The people who take bookings (none when the shop lists nobody): who does which service (no services listed = all). */
  staff?: BookingPerson[];
  /** False when the shop books "anyone available" (plan 4, 2.4): the client never picks a person. */
  staffPick?: boolean };
/** Someone who takes bookings, as the Book a time page sees them. */
export type BookingPerson = { id: string; name: string; serviceIds: string[];
  /** Their photo (https) and a short line about them, both optional (plan 4, 2.4). */
  photo?: string; bio?: string;
  /** The weekdays they usually work (0 = Sunday), for a service's own page. */ days?: number[];
  /** Their own length and price for some one-to-one services (null = the service's own). */
  rates?: Array<{ serviceId: string; minutes: number | null; priceMinor: number | null }> };
/** The service as this person does it: their own length and price for a one-to-one service (the tax grows in step).
 *  Display only: the server works the same out again from the person's id. Never a class, a course or a free service's price. */
export function asPerson<S extends BookingServiceView>(service: S, person: BookingPerson | null | undefined): S {
  // A service offered in several lengths has one price per length, whoever takes it.
  if (!person || (service.places || 1) > 1 || service.courseStarts?.length || (service.lengths?.length || 0) >= 2) return service;
  const rate = person.rates?.find((r) => r.serviceId === service.id);
  if (!rate) return service;
  const priceMinor = service.payment === "free" ? service.priceMinor : rate.priceMinor ?? service.priceMinor;
  const taxMinor = taxAt(service, priceMinor);
  return { ...service, minutes: rate.minutes ?? service.minutes, priceMinor, ...(taxMinor !== undefined ? { taxMinor } : {}) };
}
/** True when anyone who does this service has their own length or price for it (the picker then shows each one's). */
export const ratesDiffer = (service: BookingServiceView, people: readonly BookingPerson[]): boolean =>
  people.some((p) => { const s = asPerson(service, p); return s.minutes !== service.minutes || s.priceMinor !== service.priceMinor; });
/**
 * What a service card shows as its price (plan 4, 2.3): the lowest the client could pay, and whether that is a "from"
 * price because the lengths, or the people who do it, cost different amounts. Display only.
 */
export function cardPrice(service: BookingServiceView, people: readonly BookingPerson[] = []): { minor: number; from: boolean; varies: boolean } {
  const varies = service.priceShown === "varies" && service.priceMinor > 0;
  if ((service.lengths?.length || 0) >= 2) return { minor: fromPrice(service), from: true, varies };
  const prices = [service.priceMinor, ...people.map((p) => asPerson(service, p).priceMinor)];
  const minor = Math.min(...prices);
  return { minor, from: service.priceShown === "from" || prices.some((p) => p !== minor), varies };
}
/** A length as the page shows it, with "+" when the visit can run longer: "1 hr 30 min+". */
export const shownLength = (minutes: number, atLeast?: boolean): string => `${lengthText(minutes)}${atLeast ? "+" : ""}`;
export { groupServices } from "../../../shared/bookingTimes";
/** The people a client may pick for a service: those who do it (an empty list of services means every one). */
export const peopleFor = (info: Pick<BookingInfo, "staff" | "staffPick"> | null | undefined, serviceId: string): BookingPerson[] =>
  info?.staffPick === false ? [] : (info?.staff || []).filter((p) => !p.serviceIds.length || p.serviceIds.includes(serviceId));
/** A pack the server accepted for this service: its code as typed, last four, visits left of how many. */
export type BookingPackUse = { code: string; last4: string; left: number; visits: number };
/** A pack as its own page shows it (`bookingPackView`). */
export type BookingPackView = { activity?: { start: string; outcome: "returned" | "retained" | "applied" }[]; last4: string; serviceId: string; serviceName: string; visits: number; left: number; status: "held" | "active" | "closed"; expiresOn: string | null; priceMinor: number; currency: string; coming: string[] };
/** What a pack saves against booking each visit on its own, in cents (never below nothing). */
export const packSaving = (s: Pick<BookingServiceView, "priceMinor" | "packVisits" | "packPriceMinor">): number =>
  Math.max(0, (s.packVisits || 0) * s.priceMinor - (s.packPriceMinor || 0));
/** A pack's code from the address (`/book?pack=…` opens the pack, `usepack=…` books with it), or "". */
export function packFromSearch(search: string, name: "pack" | "usepack" = "pack"): string {
  const raw = (new URLSearchParams(search).get(name) || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return raw.length === 12 ? raw.match(/.{4}/g)!.join("-") : "";
}
/** "16 December 2026" for a shop day. */
export const longDayText = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(bookingLocale(), { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
/** A gift card the server accepted: its last four, what it pays now and what is left for the card page. */
export type BookingGift = { code: string; last4: string; giftMinor: number; payNowMinor: number };
/** A discount code the server accepted for one service: what it takes off, the price after it and what is paid now. */
export type BookingCode = { code: string; discountMinor: number; priceMinor: number; /** The sales tax in priceMinor. */ taxMinor?: number; payNowMinor: number };
/** The service as booked: its price with the sales tax added (the server works the deposit out on that too). */
export function withTax<S extends BookingServiceView>(service: S): S {
  return service.taxMinor ? { ...service, priceMinor: service.priceMinor + service.taxMinor } : service;
}
/** The service as priced with a code (the server's figures), so every line and button shows what will really be asked. */
export function withCode<S extends BookingServiceView>(service: S, code: BookingCode | null): S {
  if (!code) return service;
  return { ...service, priceMinor: code.priceMinor, ...(service.payment === "deposit" ? { depositMinor: code.payNowMinor, depositPercent: 0 } : {}) };
}
export type BookingView = {
  guests?: number;
  id: string; serviceId: string; serviceName: string; minutes: number; location: string; /** A Google Meet link, for a video-call service. */ meetUrl?: string; /** An online visit booked from another time zone: the client's own (plan 4, 2.9). */ clientZone?: string; start: string; end: string;
  /** Who takes it, when the shop lists people. */
  staffId?: string; staffName?: string;
  /** A course: every date this sign-up holds a place on. `canMove` false: it can be cancelled online but not moved. */
  courseStarts?: string[]; canMove?: boolean;
  /** "Tell me if an earlier time opens": whether this visit can ask, and whether it has. */
  canEarlier?: boolean; earlier?: boolean;
  /** Confirm requests (plan 4, 3.3): the page asks for "Yes, I'll be there", and whether the client said it. */
  askConfirm?: boolean; clientConfirmed?: boolean;
  /**
   * The next form to sign before the visit (plan 4, 3.1: several, `renew` when a signature ran out) with how many are
   * left, while any is waiting; or when the last was signed.
   */
  form?: { id?: string; title: string; text: string; questions: BookingQuestion[]; renew?: boolean }; formsLeft?: number; formSigned?: string;
  /** Several services in one visit: each in turn, with its time and who takes it (the first is the booking's own). */
  visit?: { serviceName: string; staffName: string; start: string; end: string }[];
  /** Add-ons and options booked with it (minutes and priceMinor already include them). */
  extras?: BookingExtraView[];
  /** The length chosen of a service offered in several (its name already says which). */ lengthId?: string;
  /** A standing appointment: which visit of the run this is, how many there are and how often. */
  run?: { visit: number; visits: number; everyWeeks: number };
  status: "held" | "requested" | "confirmed" | "cancelled"; payment: "free" | "card" | "deposit" | "atShop" | "pack"; paid: boolean; priceMinor: number; currency: string;
  /** A request waiting for the shop: when it must answer by, and that the client can withdraw it. A request the shop said no to is `declined`. */
  answerBy?: string; canWithdraw?: boolean; declined?: boolean;
  /** With payment "deposit": what was asked by card when booking, whether it is paid, and what is left for the visit. */
  depositMinor?: number; depositPaid?: boolean; dueMinor?: number;
  name: string; email: string; refunded: boolean; canChange: boolean; cancelHours: number;
  /** Card on file: whether one is kept, its last four numbers, the fee for missing it, and a fee once charged. */
  cardHold?: boolean; cardLast4?: string; lateFeeMinor?: number; feeMinor?: number;
  /** Pay the rest: whether what is left can be paid by card from this page, and what was paid that way. */
  canPayRest?: boolean; restPaidMinor?: number;
  /** A discount code used when booking, and what it took off (priceMinor is after it). */
  discountCode?: string; discountMinor?: number;
  /** Sales tax: the part of priceMinor that is tax. */ taxMinor?: number;
  /** A gift card that paid part or all of it when booked, and whether that went back onto the card. */
  giftCardLast4?: string; giftMinor?: number; giftReturned?: boolean;
  /** A visit booked with a pack: its last four, which visit of how many, and whether it went back on the pack. */
  packLast4?: string; packVisit?: number; packVisits?: number; packReturned?: boolean;
  /** Tips: the shop's choices (empty when it doesn't ask), whether a tip can be added on its own, the tip given and the most one may be. */
  tipPercents?: number[]; canTip?: boolean; tipMinor?: number; tipLimitMinor?: number;
  /** The code to show at the desk while the visit is still to come, and whether the shop has checked them in. */
  checkInCode?: string; checkedIn?: boolean;
  /** A review of the visit on the shop's website: whether one can be written now, and whether it was. */
  canReview?: boolean; reviewed?: boolean;
};

/** A tip pick on the booking page: a percent of the price, none, or an amount the client types. */
export type TipPick = { kind: "percent"; percent: number } | { kind: "none" } | { kind: "other"; text: string };
/** The tip a pick comes to, in cents (0 for none or for a typed amount that isn't money). */
export function tipMinorOf(pick: TipPick, priceMinor: number): number {
  if (pick.kind === "percent") return Math.round((Math.max(0, priceMinor) * pick.percent) / 100);
  if (pick.kind === "none") return 0;
  const n = Number(pick.text.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}
/** Is the typed or chosen tip one the server takes? 0 is fine (no tip) unless a tip is required. */
export const tipOk = (tipMinor: number, limitMinor: number, required = false): boolean =>
  tipMinor === 0 ? !required : tipMinor >= 50 && tipMinor <= limitMinor;

/** How many days the picker shows at once. */
export const DAYS_SHOWN = 7;

/** What the card page takes when this service is booked: the whole price, its deposit, or nothing. */
export const upFrontMinor = (s: Pick<BookingServiceView, "payment" | "priceMinor" | "depositMinor" | "depositPercent">) => depositOf(s);
/** A service is paid up front (all of it, or a deposit) only when the owner asked for payment when booking. */
export const paysUpFront = (s: Pick<BookingServiceView, "payment" | "priceMinor" | "depositMinor" | "depositPercent">) => upFrontMinor(s) > 0;
/** A service that takes only a deposit when booked, the rest at the visit. */
export const takesDeposit = (s: Pick<BookingServiceView, "payment" | "priceMinor" | "depositMinor" | "depositPercent">) => s.payment === "deposit" && upFrontMinor(s) > 0 && upFrontMinor(s) < s.priceMinor;

/** Dates and prices follow the page when it is read in Spanish, German or French; else the shopper's own device. */
export const bookingLocale = () => (frenchBooking() ? "fr-CA" : typeof document !== "undefined" ? /^(es|de)\b.*/.exec(document.documentElement.lang)?.[0] : undefined);
export const frenchBooking = () => typeof document !== "undefined" && /^fr(-|$)/i.test(document.documentElement.lang);

export function moneyText(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(bookingLocale(), { style: "currency", currency, currencyDisplay: "narrowSymbol", trailingZeroDisplay: "stripIfInteger" } as Intl.NumberFormatOptions).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

/** "45 min", "1 hr", "1 hr 30 min": the way a salon's menu writes a length (Booking menu plan, part 1). */
export function lengthText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  if (frenchBooking()) return m ? `${h} h ${m} min` : `${h} h`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/**
 * The one place every listed service is at, shown once above the menu instead of on each row ("" when they differ,
 * when any is at the client's place, or when none names a place).
 */
export function sharedLocation(services: readonly { location?: string; atClient?: boolean }[]): string {
  const first = services[0]?.location || "";
  if (!first || services.some((s) => s.atClient || (s.location || "") !== first)) return "";
  return first;
}

/** The days a picker page shows, from `from`, never past the last bookable day. */
export function pageDays(from: string, lastDay: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < DAYS_SHOWN; i++) {
    const day = addDays(from, i);
    if (day > lastDay) break;
    out.push(day);
  }
  return out;
}

/** Where the earlier / later arrows go, or null when there is nothing that way. */
export function pageStep(from: string, today: string, lastDay: string, dir: -1 | 1): string | null {
  if (dir < 0) {
    if (from <= today) return null;
    const back = addDays(from, -DAYS_SHOWN);
    return back < today ? today : back;
  }
  const next = addDays(from, DAYS_SHOWN);
  return next > lastDay ? null : next;
}

/** The first day on the page with a free time, else the first day. */
export function firstOpenDay(days: string[], times: Record<string, string[]>): string {
  return days.find((d) => (times[d] || []).length > 0) || days[0] || "";
}

/** The hour (0–23) a time falls on in the shop's zone. */
export function hourIn(iso: string, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  return Number(parts.find((p) => p.type === "hour")?.value || 0);
}

export type TimeGroup = "morning" | "afternoon" | "evening";

/** A day's times as Morning (before noon) / Afternoon (before 5 pm) / Evening, empty groups left out. */
export function groupTimes(times: string[], zone: string): { group: TimeGroup; times: string[] }[] {
  const groups: Record<TimeGroup, string[]> = { morning: [], afternoon: [], evening: [] };
  for (const t of times) {
    const h = hourIn(t, zone);
    groups[h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"].push(t);
  }
  return (["morning", "afternoon", "evening"] as const).filter((g) => groups[g].length).map((g) => ({ group: g, times: groups[g] }));
}

export const timeText = (iso: string, zone: string) => new Date(iso).toLocaleTimeString(bookingLocale(), { timeZone: zone, hour: "numeric", minute: "2-digit" });

/** The browser's own time zone, "" when it can't say (plan 4, 2.9). */
export function browserZone(): string {
  try { return cleanZone(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return ""; }
}

/** A time on another clock than the shop's: "9:00 PM", with the weekday when it falls on another day there ("1:00 AM Wed"). */
export function slotText(iso: string, view: string, shop: string): string {
  const time = timeText(iso, view);
  const ms = Date.parse(iso);
  if (view === shop || dayOf(ms, view) === dayOf(ms, shop)) return time;
  return `${time} ${new Date(iso).toLocaleDateString(bookingLocale(), { timeZone: view, weekday: "short" })}`;
}

/** "Tuesday 17 November, 10:00 – 11:00". */
/** A course's dates, one line each: "Saturday, November 28, 6:00 PM". */
export function courseDateLines(starts: readonly string[], zone: string): string[] {
  return starts.map((iso) => `${new Date(iso).toLocaleDateString(bookingLocale(), { timeZone: zone, weekday: "long", day: "numeric", month: "long" })}, ${timeText(iso, zone)}`);
}

/** "Friday 20 November, 3:00 PM": when the shop answers a request by. */
export function answerByText(iso: string, zone: string): string {
  const day = new Date(iso).toLocaleDateString(bookingLocale(), { timeZone: zone, weekday: "long", day: "numeric", month: "long" });
  return `${day}, ${timeText(iso, zone)}`;
}

/** The server measures notice in elapsed hours, even across a daylight saving change. */
export function cancellationDeadline(start: string, hours: number | undefined, zone: string): string {
  if (typeof hours !== "number" || !Number.isInteger(hours) || hours < 0 || hours > 336) return "";
  const cutoff = Date.parse(start) - hours * 3_600_000;
  if (!Number.isFinite(cutoff) || !cleanZone(zone)) return "";
  return new Intl.DateTimeFormat(bookingLocale(), {
    timeZone: zone, year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "shortOffset",
  }).format(cutoff);
}

export function movePreview(start: string, end: string, next: string, zone: string, clientZone?: string) {
  const duration = Date.parse(end) - Date.parse(start);
  const from = Date.parse(next);
  if (!Number.isFinite(from) || !Number.isFinite(duration) || duration <= 0) return null;
  const nextEnd = new Date(from + duration).toISOString();
  const local = cleanZone(clientZone);
  return [zone, ...(local && local !== zone ? [local] : [])].map(clock => ({
    clock,
    current: bookingRange(start, end, clock),
    proposed: bookingRange(next, nextEnd, clock),
  }));
}

export function bookingRange(start: string, end: string, zone: string): string {
  const locale = bookingLocale();
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, {
    timeZone: zone, day: "numeric", month: "long", year: "numeric", weekday: "long",
  });
  const from = date(start);
  const to = date(end);
  return from + ", " + timeText(start, zone) + " – " + (from === to ? "" : to + ", ") + timeText(end, zone) + " · " + zone.replaceAll("_", " ");
}

export function whenText(start: string, end: string, zone: string): string {
  const day = new Date(start).toLocaleDateString(bookingLocale(), { timeZone: zone, weekday: "long", day: "numeric", month: "long" });
  return `${day}, ${timeText(start, zone)} – ${timeText(end, zone)}`;
}

/** A day pill's parts: short weekday, day number, short month. */
export function dayParts(day: string): { weekday: string; date: string; month: string } {
  const d = new Date(`${day}T12:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(bookingLocale(), { timeZone: "UTC", ...o });
  return { weekday: f({ weekday: "short" }), date: String(d.getUTCDate()), month: f({ month: "short" }) };
}

/** "November 2026", or across months "Nov – Dec 2026", over the days a page shows. */
export function monthLabel(days: string[]): string {
  if (!days.length) return "";
  const a = new Date(`${days[0]}T12:00:00Z`);
  const b = new Date(`${days[days.length - 1]}T12:00:00Z`);
  const f = (d: Date, month: "long" | "short") => d.toLocaleDateString(bookingLocale(), { timeZone: "UTC", month });
  return f(a, "long") === f(b, "long") ? `${f(a, "long")} ${b.getUTCFullYear()}` : `${f(a, "short")} – ${f(b, "short")} ${b.getUTCFullYear()}`;
}

/** The manage link's parts from the address, or null. Ids and keys keep the server's own shapes. */
/** An earlier time held for a booking (`/book?earlier=…&ekey=…`, the link in its email), or null. */
export function earlierFromSearch(search: string): { id: string; ekey: string } | null {
  const q = new URLSearchParams(search);
  const id = q.get("earlier") || "";
  const ekey = q.get("ekey") || "";
  return /^[A-Za-z0-9_-]{6,40}$/.test(id) && /^[a-f0-9]{48}$/.test(ekey) ? { id, ekey } : null;
}
/** The earlier time as its page shows it (`bookingEarlierView` / `bookingEarlierTake`). */
export type EarlierOfferView = { serviceName: string; staffName: string; minutes: number; start: string; offerStart?: string; offerUntil?: string; taken?: boolean };
export function manageFromSearch(search: string): { id: string; key: string } | null {
  const q = new URLSearchParams(search);
  const id = q.get("booking") || "";
  const key = q.get("key") || "";
  return /^[A-Za-z0-9_-]{6,40}$/.test(id) && /^[a-f0-9]{48}$/.test(key) ? { id, key } : null;
}

/**
 * The booking page's query with a service's times chosen (`service`, on `day`), keeping the rest (`with`, a preview
 * flag): moving between the list, a service's page and the times never drops who was picked.
 */
export function pageSearch(search: string, pick: { service?: string; day?: string }): string {
  const q = new URLSearchParams(search);
  q.delete("about"); q.delete("service"); q.delete("day"); q.delete("offer"); q.delete("offerKey");
  if (pick.service) q.set("service", pick.service);
  if (pick.day) q.set("day", pick.day);
  const out = q.toString();
  return out ? `?${out}` : "";
}
/** The service and day a waiting-list email links to (`/book?service=…&day=…`), each empty when missing or misshapen. */
export function wantedFromSearch(search: string): { service: string; day: string; offer: string; offerKey: string; person: string; about: string } {
  const q = new URLSearchParams(search);
  const service = q.get("service") || "";
  // A service's details before it had a page of its own (`/book?about=<id>`): moves on to /book/<slug>.
  const about = q.get("about") || "";
  // Someone picked already (the team section's "Book with …" button).
  const person = q.get("with") || "";
  const day = q.get("day") || "";
  // A place held for this person from the waiting list (the email's link): both parts or neither.
  const offer = q.get("offer") || "";
  const offerKey = q.get("offerKey") || "";
  const held = /^[a-f0-9]{32}$/.test(offer) && /^[a-f0-9]{48}$/.test(offerKey);
  return {
    service: /^[A-Za-z0-9_-]{1,60}$/.test(service) ? service : "", day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "",
    offer: held ? offer : "", offerKey: held ? offerKey : "",
    person: /^[A-Za-z0-9_-]{1,60}$/.test(person) ? person : "",
    about: /^[A-Za-z0-9_-]{1,60}$/.test(about) ? about : "",
  };
}

/** The services a "Book a time" section shows: none while bookings are off, else the first few in the shop's order. */
export function sectionServices(info: BookingInfo | null, max: unknown): BookingServiceView[] {
  if (!info?.on || !info.services?.length) return [];
  const n = Math.round(Number(max));
  return info.services.slice(0, Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 3);
}

/** An approved review of a visit, as the website shows it (first name and initial only). */
export type VisitReview = { authorName: string; rating: number; body: string; serviceName: string; date: string; reply?: string };

/** A standing appointment the client picked: every `everyWeeks` weeks, `visits` times. */
export type BookingRun = { everyWeeks: number; visits: number };
/** One visit of a run as the booking page lists it (`current`: the booking on screen). */
export type RunVisit = { canCancelWithRun?: boolean; id: string; start: string; status: "held" | "confirmed" | "cancelled"; current?: boolean };

/** The "how often" choices: 1 to 12 weeks apart. */
export const RUN_WEEK_CHOICES = Array.from({ length: MAX_RUN_WEEKS }, (_, i) => i + 1);

/** How many visits a run may have at that gap: 2 to 12, all within a year of the first. */
export function runVisitChoices(everyWeeks: number): number[] {
  return Array.from({ length: MAX_RUN_VISITS - 1 }, (_, i) => i + 2).filter((n) => (n - 1) * everyWeeks * 7 <= MAX_RUN_DAYS);
}

/** Keeps the number of visits allowed when the gap changes (the most that still fits, if it no longer does). */
export function fitRun(run: BookingRun): BookingRun {
  const choices = runVisitChoices(run.everyWeeks);
  return choices.includes(run.visits) ? run : { ...run, visits: choices[choices.length - 1] ?? 2 };
}

/** Words compared without case, punctuation or a trailing "(optional)", so "Anything we should know?" matches the note box. */
function sameQuestion(a: string, b: string): boolean {
  const plain = (s: string) => s.toLowerCase().replace(/\([^)]*\)\s*$/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return plain(a) !== "" && plain(a) === plain(b);
}

/** The built-in note box hides when the shop's own questions already ask the same thing, so the form never asks twice. */
export function showNoteBox(questions: readonly { label: string }[], noteLabel: string): boolean {
  return !questions.some((q) => sameQuestion(q.label, noteLabel));
}

// ── Several services in one visit (bookings plan 4, 2.1) ─────────────────────────────────────────────────────────────

/** A service added to the visit, and who takes it ("" = anyone free). */
export type VisitPick = { serviceId: string; staffId: string };

/** Whether a client may add more services to this one: one-to-one services only, never a class or a course. */
export const canJoinVisit = (s: Pick<BookingServiceView, "places" | "courseStarts"> | null | undefined): boolean =>
  !!s && joinsVisit({ places: s.places }) && !s.courseStarts?.length;

/** The services that may still be added after `first` and those already added (up to three in one visit, none twice). */
export function visitChoices<S extends BookingServiceView>(offered: readonly S[], first: S | null, added: readonly VisitPick[]): S[] {
  if (!first || !canJoinVisit(first) || added.length >= MAX_VISIT_PARTS - 1) return [];
  const taken = new Set([first.id, ...added.map((a) => a.serviceId)]);
  return offered.filter((s) => canJoinVisit(s) && !taken.has(s.id));
}

/**
 * The visit as one service on the page: names joined ("Cut + Colour"), lengths and prices added, the way to pay made from
 * each service's own (the server's `visitService`), the tax added up. Display only: the server works it all out again.
 */
export function withVisit<S extends BookingServiceView>(first: S, more: readonly BookingServiceView[]): S {
  if (!more.length) return first;
  const all = [first, ...more];
  const v = visitService({ ...first, gapAfter: 0 }, more.map((m) => ({ ...m, gapAfter: 0 })));
  const taxMinor = all.reduce((n, s) => n + (s.taxMinor || 0), 0);
  return {
    ...first, name: all.map((s) => s.name).join(" + "), minutes: all.reduce((n, s) => n + s.minutes, 0),
    priceMinor: v.priceMinor, payment: v.payment, depositMinor: v.depositMinor, depositPercent: 0, introPriceMinor: 0,
    taxMinor: taxMinor || undefined, taxPpm: undefined, packVisits: 0, repeats: false,
  };
}
