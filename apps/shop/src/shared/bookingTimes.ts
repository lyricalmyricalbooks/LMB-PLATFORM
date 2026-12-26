// Bookings (beta, 14 November 2026; tasks/todo/2026-11-14-bookings-beta.md): the times a customer can book, worked out
// the same way by the Book a time page, the admin and the server (src/shared/CLAUDE.md). Pure: no Firebase, no network.
//
// A service is one thing a customer books (a studio visit, a printing class for one, a portfolio review): how long it
// lasts, the rest the owner wants after it, and its price. The opening hours say when the shop takes bookings, week by
// week, with days off. A time is free when it fits inside the day's hours, is far enough ahead, isn't past the last day
// customers may book, and overlaps no other booking (with its rest after it). One customer at a time, unless the service is a group class
// (`places` above 1): then several people share one start, up to its places.

import { cleanMessages, type BookingMessages } from "./bookingMessages";
import { hourlyOf } from "./timeClock";
import { cleanLoyalty, type LoyaltySettings } from "./loyalty";

/**
 * When the customer pays: nothing ("free"), all of it by card when booking ("full"), part of it by card when booking and
 * the rest at the visit ("deposit"), or all of it at the visit ("atShop").
 */
export type BookingPayment = "free" | "full" | "deposit" | "atShop";

export type BookingService = {
  id: string;
  name: string;
  description: string;
  /** What Google shows for its page instead of the name, price and description (Marketing › Search). */
  searchTitle?: string; searchDescription?: string;
  minutes: number;
  /** Rest after each booking, in minutes, so the owner isn't booked back to back. */
  gapAfter: number;
  /** Time before each booking, in minutes (plan 4, 1.6): set-up or travel, kept free like the rest after. One-to-one only. */
  gapBefore?: number;
  /** In the shop's smallest money unit (cents). 0 with payment "free". */
  priceMinor: number;
  /** Product used per visit, like colour or wax (plan 4, 4.5): taken off a person's takings before commission. Never shown to clients. */
  costMinor?: number;
  payment: BookingPayment;
  /** With payment "deposit": the deposit as an amount (cents), or 0 when it is a share of the price. */
  depositMinor: number;
  /** With payment "deposit" and no amount: the deposit as a whole percent of the price (1 to 99), else 0. */
  depositPercent: number;
  location: string;
  active: boolean;
  order: number;
  /** The owner's own questions on the booking form, asked after name and email. */
  questions: BookingQuestion[];
  /** How many people can book the same time: 1 is one customer at a time, more is a group class. */
  places: number;
  /** A class's own weekly start times ("Saturdays at 14:00"). Empty: every free time in the opening hours. */
  classTimes: ClassTime[];
  /**
   * A course (Classes, 17 November 2026): its dated sessions as shop-clock "YYYY-MM-DDTHH:MM", earliest first. Set (two
   * or more), the class is sold only as a whole: one sign-up, one price, a place in every session. Empty: not a course.
   */
  courseDates?: string[];
  /** A course people may still join after it starts, paying for the dates left (while at least 2 are left). */
  lateJoin?: boolean;
  /**
   * Minimum number to run (Classes, 17 November 2026): a class at set times (weekly or a course) runs only when at least
   * this many have signed up `decideHours` before it starts; otherwise everyone is cancelled and refunded and that time
   * closes. Left out: it always runs.
   */
  minPlaces?: number;
  /** With `minPlaces`: how many hours before the start it is decided (1 to MAX_DECIDE_HOURS). */
  decideHours?: number;
  /**
   * Card on file: the customer saves a card when booking (nothing is taken for it), so the owner can charge `lateFeeMinor`
   * after a missed booking or a late cancellation. Not with payment "full" (all of it is already paid).
   */
  holdCard: boolean;
  /** With `holdCard`: the most the owner may charge for a missed booking or a late cancellation, in cents. */
  lateFeeMinor: number;
  /** A video call: with bookings going into Google Calendar, each booking gets its own Google Meet link. */
  meet: boolean;
  /**
   * A pack of visits sold on the Book a time page (16 November 2026): `packVisits` visits (0 = no pack) for
   * `packPriceMinor`, paid by card up front, each visit then booked with the pack's code. `packDays`: how many days the
   * pack lasts from the day it is bought (0 = it never runs out).
   */
  packVisits: number;
  packPriceMinor: number;
  packDays: number;
  /** A class pass (Classes, 17 November 2026): this class's pack books any weekly class, not only this one. */
  packAnyClass?: boolean;
  /**
   * First-visit price (17 November 2026): someone who has never booked with the shop pays this instead of the price (at
   * least MIN_CARD_MINOR and below the price; not with a pack). Left out: no first-visit price.
   */
  introPriceMinor?: number;
  /**
   * How the price shows on the booking page (booking menu plan, part 2): "from" (the price is the lowest, "From $45") or
   * "varies" (set at the visit, "Price varies"; only with a deposit or paying at the visit, so the card is never charged
   * a price the page didn't show). Left out: the price shows as it is. Display only; charges are unchanged.
   */
  priceShown?: "from" | "varies";
  /** The visit can run longer than its length (booking menu plan, part 2): the page shows "1 hr 30 min+". Display only. */
  lengthAtLeast?: boolean;
  /** The room or chair the service needs (Services plan phase 4): "" for none. Two bookings never share a room. */
  roomId: string;
  /**
   * Charge sales tax (17 November 2026): the shop's own tax rate for where it is (Settings › Taxes, matched to Settings ›
   * General › Location) is added on top of the price when someone books. Only for a priced service.
   */
  chargeTax: boolean;
  /**
   * Rebook reminder (Services plan phase 7): this many weeks after a visit the client gets one "time for your next
   * visit?" email with a Book again button, unless they have booked again since. 0 = never.
   */
  rebookWeeks?: number;
  /**
   * Standing appointments (Services plan 2, B1): clients may book a run of visits at once ("every 5 weeks, 6 times").
   * Only for one-to-one services paid at the visit or free, with no card kept: nothing is taken by card when booked,
   * so every visit can stand alone. The shop can set up a run for any one-to-one service whatever this says.
   */
  repeats?: boolean;
  /**
   * Add-ons and options (Services plan 2, B2): extras the client may tick, like "Deep conditioning, +15 min, +20.00" or
   * "Long hair, +30 min". Each adds its minutes to the booking's length and its price to the price. One-to-one only.
   */
  extras?: BookingExtra[];
  /**
   * Processing time (plan 4, 1.5): `processMinutes` inside the service, starting `processAfter` minutes in, when the
   * person is free to see someone else (colour setting, a glaze drying) but the room stays in use. 0: none. One-to-one only.
   */
  processAfter?: number;
  processMinutes?: number;
  /**
   * Service options (plan 4, 2.2): one service in several lengths, each with its own price ("30 min, 50.00", "60 min,
   * 90.00"). Two or more, or none; the first is the service's own `minutes` and `priceMinor`. One-to-one only.
   */
  lengths?: BookingLength[];
  /**
   * Service groups and photos (plan 4, 2.3): the heading the service sits under on the booking page ("Cuts", "Colour"),
   * up to 40 characters, and one https picture. Both left out when empty.
   */
  group?: string;
  photo?: string;
  /**
   * Owner approves (plan 4, 2.5): a request, not a booking. The time is held for the client until the owner accepts or
   * declines, or for at most APPROVAL_HOURS (never past the start), then it is let go. Only for one-to-one services
   * where nothing is paid when booking (free or paid at the visit, no card kept), never with standing appointments.
   */
  approval?: boolean;
  /**
   * At the client's address (plan 4, 2.8): the client gives the visit's address when booking, and it becomes the
   * booking's place. One-to-one only. `areas` are the postal or ZIP code starts the shop travels to (none: anywhere).
   * Travel is the Time before and the rest after, so a visit never starts right after another one across town.
   */
  atClient?: boolean;
  areas?: string[];
  /** Group / party booking (plan 5, phase 4): allow 2..MAX_GROUP_GUESTS guests on a one-to-one non-course service. */
  allowGroup?: boolean;
  maxGroup?: number;
  /** Multiple locations (plan 5, phase 6): location IDs offering this service (empty = all locations). */
  locationIds?: string[];
};

/** How long a request waits for the owner's answer before its time is let go (plan 4, 2.5). */
export const APPROVAL_HOURS = 48;
/** When a request made at `createdMs` for a visit at `startMs` must be answered by: APPROVAL_HOURS later, or the start. */
export function answerBy(createdMs: number, startMs: number): number {
  return Math.min(createdMs + APPROVAL_HOURS * 3_600_000, startMs);
}
/** A service the owner may approve first: one-to-one, nothing paid when booking, no card kept. */
export function approvalAllowed(s: { places?: number; courseDates?: readonly string[]; payment?: string; holdCard?: boolean }): boolean {
  return (s.places ?? 1) <= 1 && !s.courseDates?.length && (s.payment === "free" || s.payment === "atShop") && !s.holdCard;
}

/**
 * Where a website booking came from (plan 4, 2.7): the Share dialog's ready links carry `from=<channel>`, the booking
 * page keeps it for the visit and the server stores the channel on the booking. Anything else is no channel.
 */
export const BOOKING_CHANNELS = ["instagram", "tiktok", "facebook", "google", "qr", "button"] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];
export function bookingChannel(value: unknown): BookingChannel | "" {
  return typeof value === "string" && (BOOKING_CHANNELS as readonly string[]).includes(value) ? (value as BookingChannel) : "";
}
/** The channel in plain words, for the owner. */
export const CHANNEL_NAMES: Record<BookingChannel, string> = { instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", google: "Google", qr: "QR code", button: "Book now button" };

/** The most postal or ZIP code starts one service may travel to. */
export const MAX_AREAS = 40;
const areaCode = (v: unknown): string => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7) : "");
/** The postal or ZIP code starts a service travels to, from a list or the owner's typing ("M6G, M5V 1"), each once. */
export function cleanAreas(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[,;\n]+/) : [];
  return [...new Set(list.map(areaCode).filter(Boolean))].slice(0, MAX_AREAS);
}
/** True when a postal or ZIP code is in a service's area (any code when it has none). */
export function inArea(postcode: unknown, areas: readonly string[] | undefined): boolean {
  const code = areaCode(postcode);
  return !areas?.length || (!!code && areas.some((a) => code.startsWith(a)));
}
/** The address a client gives for a visit at their place: street, city and postal code, all needed. */
export type VisitAddress = { street: string; city: string; postcode: string };
export function cleanVisitAddress(raw: unknown): VisitAddress | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const street = line(r.street, 120);
  const city = line(r.city, 60);
  const postcode = line(r.postcode, 12).toUpperCase();
  return street && city && postcode ? { street, city, postcode } : null;
}
/** "12 Main St, Toronto M6G 1A1": the visit's address on one line, as the booking's place. */
export const addressLine = (a: VisitAddress): string => `${a.street}, ${a.city} ${a.postcode}`;

/** One weekly start of a group class: weekday 0 = Sunday … 6 = Saturday, time "HH:MM" on the shop's clock. */
export type ClassTime = { weekday: number; time: string };
export const MAX_PLACES = 100;
export const MAX_CLASS_TIMES = 21;
/** A service that takes more than one person at a time. */
export const isClass = (s: { places?: number } | null | undefined): boolean => Number(s?.places) > 1;
/** The most sessions one course can have. */
export const MAX_COURSE_DATES = 30;
/** A course: a group class with its own dated sessions, signed up for as a whole. */
export const isCourse = (s: { places?: number; courseDates?: readonly string[] } | null | undefined): boolean => isClass(s) && (s?.courseDates?.length || 0) >= 2;

/** A question the customer answers when booking this service ("What would you like to work on?"). */
export type BookingQuestion = { id: string; label: string; /** A few lines instead of one. */ long: boolean; required: boolean };
/** What the customer answered, kept with the question's words as they were asked. */
export type BookingAnswer = { label: string; answer: string };
export const MAX_QUESTIONS = 5;
/** One length of a service with options: its own minutes and price, and an optional name ("Full set"). */
export type BookingLength = { id: string; name: string; minutes: number; priceMinor: number };
/** The most lengths one service can be offered in. */
export const MAX_LENGTHS = 6;
/** Add-ons and options on one service, and the most minutes one may add. */
export const MAX_EXTRAS = 8;
export const MAX_EXTRA_MINUTES = 240;

export type HoursWindow = { start: string; end: string };

/** One person's own length and price for one service: null keeps the service's own. */
export type PersonRate = { serviceId: string; minutes: number | null; priceMinor: number | null };

/**
 * One person clients can book (Services plan phase 4, 17 November 2026). With nobody listed the shop books as one
 * calendar, as before.
 */
export type StaffMember = {
  id: string;
  name: string;
  /** Off: kept with their bookings, but not offered for new ones. */
  active: boolean;
  /** The services they do; empty means every service. */
  serviceIds: string[];
  /** Their own weekly hours instead of the shop's opening hours. */
  ownHours: boolean;
  hours: HoursWindow[][];
  /** Their own days off (holidays), on top of the shop's. */
  daysOff: string[];
  /** Their own hours for a stretch of dates (plan 4, 1.7), over their weekly ones. Left out while none. */
  specialHours?: SpecialHours[];
  /** Their sign-in address on the Team page, so they can see their own day (phase 4 part 2). */
  email: string;
  /** Their own length or price for a service, when it differs from the service's (Services plan 2, B3). */
  rates?: PersonRate[];
  /** Their share of what their visits take, 0.5 to 100 (Services plan 2, team pay). Shown on the pay report, never paid out. */
  commissionPercent?: number;
  /**
   * A higher share once their month's takings pass an amount (plan 4, 4.4), like 50% over $3,000: each step's share
   * applies only to the part above it, so a better month never pays less. Lowest first; left out for none.
   */
  commissionSteps?: CommissionStep[];
  /** What they earn an hour on the clock, in cents (plan 4, 4.2). Team pay multiplies their hours by it. Left out for none. */
  hourlyMinor?: number;
  /** Their photo (an https link) and a few words about them for the booking page (plan 4, 2.4). Left out when empty. */
  photo?: string;
  bio?: string;
  /** Multiple locations (plan 5, phase 6): location IDs this person works at (empty = all locations). */
  locationIds?: string[];
};
/**
 * A room, chair or machine a service needs. One booking uses it at a time, unless `units` says how many it takes at
 * once (equipment counts, plan 4, 1.9: three massage tables in one room, two kilns).
 */
export type BookingRoom = { id: string; name: string; units?: number; locationId?: string };
export const MAX_ROOM_UNITS = 20;
/** The counts the admin offers for a room. */
export const ROOM_UNIT_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20] as const;
/** "One at a time" or "3 at once". */
export const roomUnitsText = (n: number): string => (n > 1 ? `${n} at once` : "One at a time");

/** How many bookings a room takes at once (1 when it isn't listed or has no count). */
export function roomUnits(settings: { rooms?: readonly BookingRoom[] }, roomId: string | undefined): number {
  const units = roomId ? settings.rooms?.find((r) => r.id === roomId)?.units : undefined;
  return units && units > 1 ? units : 1;
}
export const MAX_STAFF = 20;
export const MAX_ROOMS = 10;

export type BookingSettings = {
  /** Shown on the website (the Book a time page answers) once the owner turns it on. */
  live: boolean;
  /** Opening hours by weekday, 0 = Sunday … 6 = Saturday. An empty list is a closed day. */
  hours: HoursWindow[][];
  /** Days the shop takes no bookings, YYYY-MM-DD in the shop's time zone. */
  daysOff: string[];
  /** How far ahead a booking must be made. */
  minNoticeHours: number;
  /** How many days ahead customers may book. */
  maxDaysAhead: number;
  /** Customers may cancel or move online until this many hours before; later, they contact the shop. */
  cancelHours: number;
  /** Start times are offered every this many minutes (15, 30 or 60). */
  step: number;
  /** Customers are emailed a reminder this many hours before; 0 sends none. */
  reminderHours: number;
  /** Tips: clients may add one when paying what's left, and get an "Add a tip" email after a paid visit. */
  tips: boolean;
  /** The tip choices, as a share of the price (1 to 4 of them, each 1 to 50). */
  tipPercents: number[];
  /** A place freed for the waiting list is held this many minutes for the first person in line (WAIT_HOLD_MINUTES). */
  waitHoldMinutes: number;
  /** A second, shorter reminder this many hours before (SECOND_REMINDER_HOURS); 0 sends none. Always under `reminderHours`. */
  secondReminderHours: number;
  /** The owner gets one email each morning (DAILY_SUMMARY_HOUR, the shop's time) listing the day's bookings. */
  dailySummary: boolean;
  /** Each confirmed booking goes into the shop's Colophon calendar in the owner's Google account (Connect Google's Calendar box). */
  googleCalendar: boolean;
  /** Pickup times: shoppers who choose pickup at checkout pick a time inside these same opening hours. */
  pickupTimes: boolean;
  /** Pickup times are offered every this many minutes (PICKUP_SLOT_MINUTES). */
  pickupSlotMinutes: number;
  /** How many orders may be picked up in one slot (1 to MAX_PICKUP_PER_SLOT). */
  pickupPerSlot: number;
  /** The first pickup time is at least this many hours after the order (0 to 72), so there's time to pack it. */
  pickupReadyHours: number;
  /** The people clients book with; empty: the shop is one calendar. */
  staff: StaffMember[];
  /** Rooms and chairs services can need. */
  rooms: BookingRoom[];
  /** How the booking page shows the team (plan 4, 2.4); left out = clients pick a person. */
  teamShown?: TeamShown;
  /** A thank-you email a couple of hours after each visit, with Book again (and `reviewUrl` when set). */
  thankYou: boolean;
  /** Where clients leave a review (a Google review link, say): https only, "" for none. */
  reviewUrl: string;
  /**
   * Reviews on the shop's own website (Services plan phase 7): the after-visit email asks for a review on the client's
   * booking page; the owner approves each one before it shows in the Client reviews section.
   */
  siteReviews?: boolean;
  /**
   * Text-message reminders (Services plan phase 7): the reminder and the second reminder also go by text to a client who
   * ticked "Text me reminders" and gave a mobile number. Sent through the platform, billed to the shop at cost.
   */
  textReminders?: boolean;
  /** Clients answer a reminder text with Y, C or M (plan 4, 3.4). Needs textReminders and the platform's replies. */
  textReplies?: boolean;
  /** The owner's own words for booking emails and texts (plan 4, 3.5; bookingMessages.ts). Absent: the standard words. */
  messages?: BookingMessages;
  /**
   * Confirm requests (plan 4, 3.3): the reminder email asks the client to tap "Yes, I'll be there", and the calendar shows
   * who has and who hasn't yet. Needs the reminder email on.
   */
  askToConfirm?: boolean;
  /**
   * Away reply (plan 4, 3.7): a message sent through the website's contact form while the shop is closed (outside its
   * hours, a day off or holiday hours) is answered with `awayWords` and the time the shop opens again.
   */
  awayReply?: boolean;
  /** The owner's away words, at most MAX_AWAY_WORDS characters; empty or left out: the standard words. */
  awayWords?: string;
  /** Keep in touch (plan 4, 5.4): a welcome email the day after a client's first visit. */
  welcomeEmail?: boolean;
  /** Keep in touch: the booking form asks for a birthday (optional) and the client gets an email on the day. */
  birthdayEmail?: boolean;
  /** Keep in touch: a "we miss you" email this many weeks after a client's last visit (MISS_YOU_WEEKS); 0 or left out: off. */
  missYouWeeks?: number;
  /** Loyalty points (plan 4 step 5.5, shared/loyalty.ts). Kept while off too, so switching back on keeps the numbers. */
  loyalty?: LoyaltySettings;
  /** Promo texts (plan 4 step 5.6): the booking form asks "Text me offers", and the owner can send one to a group. */
  promoTexts?: boolean;
  /** The most bookings clients can make online on one day (plan 4, 1.8); 0 or left out: no limit. The owner can add more. */
  dailyCap?: number;
  /**
   * Forms clients fill in before a visit (Services plan 2, B4; several, with renewal, plan 4, 3.1): a health form, a
   * waiver, a contract. Left out while there are none. An older saved `intakeForm` is read as the first, id "main".
   */
  intakeForms?: IntakeForm[];
  /** Time the owner blocked on the calendar (plan 4, 1.3): lunch, a dentist visit, a weekly team meeting. Left out while none. */
  blocks?: TimeBlock[];
  /** Holiday hours (plan 4, 1.7): different opening hours for a stretch of dates. Left out while none. */
  specialHours?: SpecialHours[];
  /** Multiple locations (plan 5, phase 6): up to MAX_LOCATIONS branches. Empty = single-location shop. */
  locations?: BookingLocation[];
  /** Link-in-bio mobile hub (/links, plan 6): short bio, featured services, and quick links. */
  links?: BookingLinksConfig;
};

export const MAX_BIO_CUSTOM_LINKS = 5;
export type BioCustomLink = { label: string; url: string };
export type BookingLinksConfig = {
  bio?: string;
  featuredServiceIds?: string[];
  showShop?: boolean;
  showGiftCards?: boolean;
  showMemberships?: boolean;
  showHours?: boolean;
  customLinks?: BioCustomLink[];
};

export const MAX_LOCATIONS = 10;

export type BookingLocation = {
  id: string;
  name: string;
  address: string;
  phone?: string;
  active: boolean;
  hours?: HoursWindow[][];
  daysOff?: string[];
};

/**
 * Holiday hours: from `from` to `to` (shop days, both included) the day's hours are `hours` instead of the weekly
 * ones; an empty `hours` is closed. Where two stretches cover one day, the one that starts later wins (a closed
 * Christmas Day inside shorter December hours).
 */
export type SpecialHours = { id: string; label: string; from: string; to: string; hours: HoursWindow[] };
export const MAX_SPECIAL_HOURS = 30;
/** The longest stretch, in days. */
export const MAX_SPECIAL_DAYS = 92;

/** Holiday hours, cleaned: real days in order, at most MAX_SPECIAL_DAYS long, earliest first; ones ended before `today` dropped. */
export function cleanSpecialHours(raw: unknown, today = ""): SpecialHours[] {
  const taken = new Set<string>();
  const out: SpecialHours[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const r = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const from = typeof r.from === "string" && DAY.test(r.from) ? r.from : "";
    const to = typeof r.to === "string" && DAY.test(r.to) ? r.to : from;
    if (!from || to < from || to > addDays(from, MAX_SPECIAL_DAYS - 1) || (today && to < today)) continue;
    out.push({ id: ownId(r.id, "h", taken, out.length), label: text(r.label, 60), from, to, hours: cleanHours([r.hours, [], [], [], [], [], []], [[], [], [], [], [], [], []])[0] });
  }
  return out.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)).slice(-MAX_SPECIAL_HOURS);
}

/** The holiday hours that cover `day`, if any (the latest-starting one). */
export function specialOn(special: readonly SpecialHours[] | undefined, day: string): SpecialHours | undefined {
  let found: SpecialHours | undefined;
  for (const h of special || []) if (h.from <= day && day <= h.to && (!found || h.from >= found.from)) found = h;
  return found;
}

/** The shop's opening hours on one day: its holiday hours when a stretch covers it, else the weekday's. */
export function hoursOnDay(settings: Pick<BookingSettings, "hours" | "specialHours">, day: string): HoursWindow[] {
  return specialOn(settings.specialHours, day)?.hours ?? settings.hours[weekdayOf(day)] ?? [];
}

/** The next seven days as the shop will really be open: holiday hours and days off counted, today first. */
export function weekAhead(settings: Pick<BookingSettings, "hours" | "specialHours" | "daysOff">, today: string): { day: string; hours: HoursWindow[] }[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => ({ day, hours: (settings.daysOff || []).includes(day) ? [] : hoursOnDay(settings, day) }));
}

/**
 * One person's working hours on one day: their own holiday hours first, then their own weekly hours, else the shop's
 * (holiday hours included). Days off are the caller's to apply.
 */
export function personHoursOn(settings: Pick<BookingSettings, "hours" | "specialHours">, p: Pick<StaffMember, "ownHours" | "hours" | "specialHours">, day: string): HoursWindow[] {
  const own = specialOn(p.specialHours, day);
  if (own) return own.hours;
  return p.ownHours ? p.hours[weekdayOf(day)] || [] : hoursOnDay(settings, day);
}

/**
 * Blocked time: nobody can book it online (a person's, or the whole shop's when `staffId` is ""). `start`/`end` are the
 * shop's clock ("00:00" to "24:00" is all day). `weekly` repeats it on the same weekday from `day`, until `until` ("" for
 * no end); `days` (0 is Sunday) repeats it on those weekdays instead. `to` keeps the same hours on every day up to that
 * one (a holiday). The owner can still book over it from the calendar.
 */
export type TimeBlock = { id: string; title: string; staffId: string; day: string; start: string; end: string; weekly: boolean; until: string; days?: number[]; to?: string };
export const MAX_BLOCKS = 100;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

/** The owner's blocks, cleaned: a real day and a start before the end; at most MAX_BLOCKS, one-off ones before `today` dropped. */
export function cleanBlocks(raw: unknown, today = ""): TimeBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: TimeBlock[] = [];
  for (const b of raw) {
    if (!b || typeof b !== "object") continue;
    const r = b as Record<string, unknown>;
    const start = String(r.start || ""), end = String(r.end || "");
    if (!isDay(r.day) || !CLOCK.test(start) || !CLOCK.test(end) || minutesOf(start) >= minutesOf(end)) continue;
    const weekly = r.weekly === true;
    const until = weekly && isDay(r.until) && r.until >= r.day ? r.until : "";
    const days = weekly && Array.isArray(r.days) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => (r.days as unknown[]).includes(d)) : [];
    const to = !weekly && isDay(r.to) && r.to > r.day ? r.to : "";
    if (today && (weekly ? until && until < today : (to || r.day) < today)) continue;
    const id = typeof r.id === "string" && /^[\w-]{1,40}$/.test(r.id) ? r.id : `b${out.length}${String(r.day).replace(/-/g, "")}`;
    if (out.some((x) => x.id === id)) continue;
    out.push({ id, title: String(r.title || "").trim().slice(0, 60), staffId: typeof r.staffId === "string" ? r.staffId.slice(0, 40) : "", day: r.day, start, end, weekly, until, ...(days.length ? { days } : {}), ...(to ? { to } : {}) });
    if (out.length >= MAX_BLOCKS) break;
  }
  return out;
}

/** Does a block fall on this shop day? */
export const blockOn = (b: TimeBlock, day: string): boolean =>
  b.weekly ? day >= b.day && (!b.until || day <= b.until) && (b.days?.length ? b.days.includes(weekdayOf(day)) : weekdayOf(day) === weekdayOf(b.day))
    : b.to ? b.day <= day && day <= b.to : b.day === day;

/** A block's stretch on one shop day, in milliseconds ("24:00" is the next midnight). */
export function blockSpan(b: Pick<TimeBlock, "start" | "end">, day: string, zone: string): { start: number; end: number } {
  const at = (hhmm: string) => (hhmm === "24:00" ? zonedTime(addDays(day, 1), "00:00", zone) : zonedTime(day, hhmm, zone));
  return { start: at(b.start), end: at(b.end) };
}

/** The busy stretches the owner's blocks make around a day (the day before and after too, for times that cross midnight). */
export function blockedBusy(blocks: readonly TimeBlock[] | undefined, day: string, zone: string): Busy[] {
  const out: Busy[] = [];
  for (const d of [addDays(day, -1), day, addDays(day, 1)]) {
    for (const b of blocks || []) if (blockOn(b, d)) out.push({ ...blockSpan(b, d, zone), ...(b.staffId ? { staffId: b.staffId } : {}) });
  }
  return out;
}

/**
 * A health form, waiver or contract a client fills in, signed with their typed name and a tick (the date is kept). It
 * asks again when its words change, and after `renewMonths` (0: never). `serviceIds` empty: every service.
 */
export type IntakeForm = { id: string; on: boolean; title: string; text: string; questions: BookingQuestion[]; serviceIds: string[]; renewMonths: number };
export const MAX_FORM_TEXT = 6000;
/** How many forms a shop can ask for. */
export const MAX_FORMS = 5;
/** How long a signature lasts, in months (0: until the words change). */
export const FORM_RENEW_CHOICES = [0, 6, 12, 24] as const;

/** The form as saved: words trimmed and capped, its questions cleaned; null when it has no words at all. */
export function cleanIntakeForm(raw: unknown, fallbackId = "main"): IntakeForm | null {
  const f = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const body = typeof f.text === "string" ? f.text.trim().slice(0, MAX_FORM_TEXT) : "";
  const questions = cleanQuestions(f.questions);
  if (!body && !questions.length) return null;
  const serviceIds = [...new Set((Array.isArray(f.serviceIds) ? f.serviceIds : []).filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(x)))].slice(0, MAX_SERVICES);
  const id = typeof f.id === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(f.id) ? f.id : fallbackId;
  const renew = Number(f.renewMonths);
  const renewMonths = (FORM_RENEW_CHOICES as readonly number[]).includes(renew) ? renew : 0;
  return { id, on: f.on === true, title: text(f.title, 80) || "Before your first visit", text: body, questions, serviceIds, renewMonths };
}

/** The shop's forms, cleaned: at most MAX_FORMS, ids unique (the first keeps "main"), an older single `intakeForm` read as one. */
export function cleanIntakeForms(list: unknown, older?: unknown): IntakeForm[] {
  const raw = Array.isArray(list) ? list : older ? [older] : [];
  const out: IntakeForm[] = [];
  for (const [i, f] of raw.entries()) {
    const form = cleanIntakeForm(f, i === 0 ? "main" : `f${i + 1}`);
    if (!form) continue;
    while (out.some((o) => o.id === form.id)) form.id = `${form.id}x`.slice(-24);
    out.push(form);
    if (out.length >= MAX_FORMS) break;
  }
  return out;
}

/** The forms a booking of this service asks for, in the shop's order. */
export const formsFor = (forms: readonly IntakeForm[] | null | undefined, serviceId: string): IntakeForm[] =>
  (forms || []).filter((f) => f.on && (!f.serviceIds.length || f.serviceIds.includes(serviceId)));

/** The first form a booking of this service asks for (older callers). */
export const formFor = (forms: readonly IntakeForm[] | null | undefined, serviceId: string): IntakeForm | null =>
  formsFor(forms, serviceId)[0] || null;

/** When a signature made at `signedAt` stops counting: never (null) without renewal. */
export function formRunsOut(signedAt: string, renewMonths: number): number | null {
  if (!renewMonths) return null;
  const d = new Date(signedAt);
  if (!Number.isFinite(d.getTime())) return 0;
  d.setUTCMonth(d.getUTCMonth() + renewMonths);
  return d.getTime();
}

/**
 * Whether a signed record still counts for a visit at `atMs`: this wording, and not run out by then. A record with no
 * signature (or another form's) never counts.
 */
export function formStillSigned(record: { version?: string; signedAt?: string } | null | undefined, form: IntakeForm, atMs: number): boolean {
  if (!record?.signedAt || record.version !== formVersion(form)) return false;
  const ends = formRunsOut(record.signedAt, form.renewMonths);
  return ends === null || ends > atMs;
}

/** Which wording of the form a client signed: changing the title, words or questions asks everyone again. */
export function formVersion(form: Pick<IntakeForm, "title" | "text" | "questions">): string {
  const source = JSON.stringify([form.title, form.text, form.questions.map((q) => [q.label, q.long, q.required])]);
  let h = 5381;
  for (let i = 0; i < source.length; i += 1) h = ((h * 33) ^ source.charCodeAt(i)) >>> 0;
  return `v${h.toString(36)}${source.length.toString(36)}`;
}

/**
 * A booked or held stretch of time: [start, end) in milliseconds, its rest after it included. `staffId` is the person
 * booked (none: the whole shop, as every booking made before there were people), `roomId` the room it uses.
 */
export type Busy = { start: number; end: number; /** Whose booking it is, so a class can tell its own from another's. */ serviceId?: string; staffId?: string; roomId?: string;
  /** Processing time inside it (plan 4, 1.5): the person is free for another booking that fits wholly in here. */ free?: { start: number; end: number };
  /** A class time cancelled for too few people: closes that class at that start, and nothing else. */ closed?: boolean;
  /** Not a booking: a person's own calendar busy time. It closes the time but doesn't count towards the daily limit. */ away?: boolean };

/** How many bookings start on `day` (the daily limit's count, plan 4, 1.8): not a closed class time or a person's own busy time. */
export function bookingsOnDay(busy: readonly Busy[], day: string, zone: string): number {
  return busy.filter((b) => !b.away && !b.closed && dayOf(b.start, zone) === day).length;
}

/** What the free-time rules need of a service. Without `id` and `places` it is one customer at a time. */
/** An add-on or option on a service: its own name, the minutes it adds (0 to 240) and the price it adds (cents). */
export type BookingExtra = { id: string; name: string; minutes: number; priceMinor: number };

export type Bookable = Pick<BookingService, "minutes" | "gapAfter"> & Partial<Pick<BookingService, "id" | "places" | "classTimes" | "roomId" | "courseDates" | "processAfter" | "processMinutes" | "gapBefore">>;

/** Processing time: it starts at least this far in, lasts at least this long, and ends before the service does. */
export const MIN_PROCESS_AFTER = 5;
/** The most time before a booking (set-up or travel), in minutes. */
export const MAX_GAP_BEFORE = 120;
export const MIN_PROCESS_MINUTES = 10;
export const MAX_PROCESS_MINUTES = 240;

/**
 * A booking's processing time as [start, end) in milliseconds (plan 4, 1.5), or null: none set, or it no longer fits
 * inside the booking (a booking shortened on the calendar loses it).
 */
export function processingStretch(service: Pick<Bookable, "minutes" | "processAfter" | "processMinutes">, start: number): { start: number; end: number } | null {
  const after = Math.round(Number(service.processAfter) || 0);
  const length = Math.round(Number(service.processMinutes) || 0);
  if (!Number.isFinite(start) || after < MIN_PROCESS_AFTER || length < MIN_PROCESS_MINUTES || after + length >= service.minutes) return null;
  return { start: start + after * 60_000, end: start + (after + length) * 60_000 };
}

export const BOOKING_STEPS = [15, 30, 60] as const;
/** The daily limit's choices (plan 4, 1.8); 0 is no limit. */
export const DAILY_CAPS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50] as const;
export const MAX_SERVICES = 30;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MINUTE = 60_000;

/** Monday to Friday, ten to five: what a new shop starts with, so the page is never empty. */
export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  live: false,
  hours: [[], [{ start: "10:00", end: "17:00" }], [{ start: "10:00", end: "17:00" }], [{ start: "10:00", end: "17:00" }], [{ start: "10:00", end: "17:00" }], [{ start: "10:00", end: "17:00" }], []],
  daysOff: [],
  minNoticeHours: 12,
  maxDaysAhead: 60,
  cancelHours: 24,
  step: 30,
  reminderHours: 24,
  tips: false,
  tipPercents: [15, 18, 20],
  waitHoldMinutes: 60,
  secondReminderHours: 0,
  dailySummary: false,
  googleCalendar: false,
  pickupTimes: false,
  pickupSlotMinutes: 30,
  pickupPerSlot: 4,
  pickupReadyHours: 2,
  thankYou: false,
  reviewUrl: "",
  siteReviews: false,
  textReminders: false,
  textReplies: false,
  askToConfirm: false,
  awayReply: false,
  staff: [],
  rooms: [],
};

/** How long a freed place may be held for the first person on the waiting list. */
export const WAIT_HOLD_MINUTES = [15, 30, 60, 120, 240, 720] as const;

/** The reminder choices the owner picks from: none, or this many hours before. */
export const REMINDER_HOURS = [0, 2, 12, 24, 48, 72] as const;
/** The second reminder's choices: none, or this many hours before. */
export const SECOND_REMINDER_HOURS = [0, 1, 2, 3] as const;
/** The owner's day summary goes out from this hour of the shop's morning. */
export const DAILY_SUMMARY_HOUR = 7;

const text = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "");
const whole = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** What a service takes by card when it is booked, in cents: all of it, its deposit, or nothing. */
export function depositOf(s: { payment?: string; priceMinor?: number; depositMinor?: number; depositPercent?: number } | null | undefined): number {
  const price = Math.max(0, Math.round(Number(s?.priceMinor) || 0));
  if (s?.payment === "full") return price;
  if (s?.payment !== "deposit") return 0;
  const amount = Math.round(Number(s.depositMinor) || 0);
  if (amount > 0) return Math.min(amount, price);
  return Math.min(price, Math.round((price * (Number(s.depositPercent) || 0)) / 100));
}

/**
 * Sales tax on a booking (17 November 2026). A service with `chargeTax` adds the shop's rate on top of its price when it
 * is booked: the booking's `priceMinor` is then the whole amount with the tax, `taxMinor` the tax in it and `taxLines`
 * the tax by its name in the books ([{ name, cents }]). The tax in `amountMinor` of what was paid or kept: the same share
 * of the tax as of the price, so a deposit, a part refund or a kept fee each carry their own part.
 */
export function taxIn(b: { priceMinor?: number; taxMinor?: number } | null | undefined, amountMinor: number): number {
  const price = Math.round(Number(b?.priceMinor) || 0);
  const tax = Math.round(Number(b?.taxMinor) || 0);
  if (!(tax > 0) || !(price > 0) || !(amountMinor > 0)) return 0;
  return Math.min(tax, Math.round((tax * Math.min(amountMinor, price)) / price));
}

/**
 * The money side of one booking, in cents. `payment` on a booking: "free", "card" (all by card when booked), "deposit"
 * (part by card when booked, the rest at the visit) or "atShop". `paid` means all of it is paid; `depositPaid` that the
 * deposit is. `rest` is what was left, paid later by card from the client's own booking page. Every screen, email and
 * the server read a booking's money through these. `giftCard` is a gift card's part of what is paid when booked: it is
 * taken off the card page (`cardAsk`) and counts as received once the booking is paid (`giftTaken`).
 */
export type BookingMoney = { payment?: string; priceMinor?: number; depositMinor?: number; paid?: boolean; depositPaid?: boolean; refund?: { amountMinor?: number } | null; status?: string; fee?: { amountMinor?: number } | null; rest?: { amountMinor?: number } | null; giftCard?: { amountMinor?: number; returned?: boolean } | null };
/** What the card page asks for when this booking is made. */
export const cardAsk = (b: BookingMoney): number => Math.max(0, bookedAsk(b) - giftMinor(b));
/** What is paid when booked, card and gift card together: the whole price, the deposit or nothing. */
const bookedAsk = (b: BookingMoney): number => (b.payment === "card" ? b.priceMinor || 0 : b.payment === "deposit" ? b.depositMinor || 0 : 0);
/** Did the booking's own payment (card page, gift card or both) go through? */
const bookedPaid = (b: BookingMoney): boolean => (b.payment === "card" ? !!b.paid : b.payment === "deposit" ? !!b.depositPaid : false);
/** The gift card's part of what is paid when booked. */
const giftMinor = (b: BookingMoney): number => Math.max(0, Math.min(b.giftCard?.amountMinor || 0, bookedAsk(b)));
/** What a gift card paid towards this booking (counted once the booking's payment went through). */
export const giftTaken = (b: BookingMoney): number => (bookedPaid(b) ? giftMinor(b) : 0);
/** What went back onto the gift card when the booking was cancelled. */
export const giftReturned = (b: BookingMoney): number => (b.giftCard?.returned ? giftTaken(b) : 0);
/**
 * How much of `available` on a gift card goes towards `upFront` (what is paid when booked). What is left for the card
 * page is never between nothing and the smallest card payment, so the gift card then covers a little less.
 */
export function giftCardPart(upFront: number, available: number): number {
  const due = Math.max(0, Math.round(upFront) || 0);
  const part = Math.min(due, Math.max(0, Math.floor(available) || 0));
  const left = due - part;
  return left > 0 && left < MIN_CARD_MINOR ? Math.max(0, due - MIN_CARD_MINOR) : part;
}
/** What was taken by card for this booking (the most that can go back to the card). */
export const cardTaken = (b: BookingMoney): number => bookedCardTaken(b) + restTaken(b);
/** What the card page took when the booking was made (the deposit, or the whole price). */
export const bookedCardTaken = (b: BookingMoney): number => (bookedPaid(b) ? cardAsk(b) : 0);
/** What was left and later paid by card from the booking page. */
export const restTaken = (b: BookingMoney): number => Math.max(0, b.rest?.amountMinor || 0);
/** A missed-booking or late-cancellation fee charged to the saved card. */
export const feeTaken = (b: BookingMoney): number => Math.max(0, b.fee?.amountMinor || 0);
/** What was received towards the price itself (not counting a fee). */
const priceTaken = (b: BookingMoney): number => (b.paid ? b.priceMinor || 0 : cardTaken(b) + giftTaken(b));
/** Everything the shop has received for this booking, a fee included, before refunds. */
export const moneyTaken = (b: BookingMoney): number => priceTaken(b) + feeTaken(b);
/** What the shop keeps: received less refunded (to the card, or back onto the gift card). */
export const moneyKept = (b: BookingMoney): number => Math.max(0, moneyTaken(b) - (b.refund?.amountMinor || 0) - giftReturned(b));
/** What is still to pay at the visit. Nothing for a cancelled booking. */
export const balanceDue = (b: BookingMoney): number => (b.status === "cancelled" ? 0 : Math.max(0, (b.priceMinor || 0) - priceTaken(b)));
/** The smallest amount a card page takes. */
export const MIN_CARD_MINOR = 50;
/** Can the client pay what is left by card from their booking page? A confirmed booking with at least 0.50 still due. */
export const restPayable = (b: BookingMoney): boolean => b.status === "confirmed" && balanceDue(b) >= MIN_CARD_MINOR;

// ── Tips (16 November 2026) ─────────────────────────────────────────────────────────────────────────────────────

/** The owner's tip choices: 1 to 4 whole percents from 1 to 50, smallest first; anything else is the defaults. */
export function cleanTipPercents(raw: unknown): number[] {
  const list = [...new Set((Array.isArray(raw) ? raw : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 50))].sort((a, b) => a - b).slice(0, 4);
  return list.length ? list : [...DEFAULT_BOOKING_SETTINGS.tipPercents];
}
/** The tip given, by card. Never part of the price, a refund or the shop's takings. */
export const tipTaken = (b: { tip?: { amountMinor?: number } | null }): number => Math.max(0, b.tip?.amountMinor || 0);
/** Each tip choice in money, from the price. */
export const tipChoices = (priceMinor: number, percents: readonly number[]): { percent: number; amountMinor: number }[] =>
  percents.map((percent) => ({ percent, amountMinor: Math.round((Math.max(0, priceMinor) * percent) / 100) }));
/** The biggest tip a client may type: the price itself, and never under 100.00 for a cheap service. */
export const tipLimitMinor = (priceMinor: number): number => Math.max(10_000, Math.max(0, priceMinor));
/** A tip amount the server takes: whole cents, at least the card minimum, at most the limit. */
export const tipFits = (tipMinor: unknown, priceMinor: number): boolean =>
  Number.isInteger(tipMinor) && (tipMinor as number) >= MIN_CARD_MINOR && (tipMinor as number) <= tipLimitMinor(priceMinor);
/**
 * Can the client add a tip on its own (nothing else left to pay)? The shop asks for tips, the visit has started and
 * was kept (not a no-show), it had a price, no tip yet, and at most 14 days have passed since it ended.
 */
export function tipOpen(b: BookingMoney & { noShow?: boolean; tip?: unknown; start?: string; end?: string }, tipsOn: boolean, nowMs: number): boolean {
  if (!tipsOn || b.status !== "confirmed" || b.noShow || b.tip || !((b.priceMinor || 0) > 0)) return false;
  return Date.parse(b.start || "") <= nowMs && nowMs <= Date.parse(b.end || "") + 14 * 24 * 3_600_000;
}

/** The most a missed-booking fee may be: the price for a priced service, else this. */
export const MAX_FREE_LATE_FEE = 50_000;

/** A booking's saved card (server-side ids; the admin shows only the brand and last four). */
export type SavedCard = { customer: string; paymentMethod: string; brand?: string; last4?: string };
/**
 * Can the owner charge the missed-booking fee now? Only with a saved card and no fee yet, once the booking has started
 * (a no-show) or after the shop cancelled it. A customer who cancelled online did so in time, so they are never charged.
 */
export function feeChargeable(b: { card?: SavedCard | null; fee?: unknown; lateFeeMinor?: number; status?: string; cancelledBy?: string; start?: string }, nowMs: number): boolean {
  if (!b.card?.paymentMethod || b.fee || !((b.lateFeeMinor || 0) >= 50)) return false;
  if (b.status === "cancelled") return b.cancelledBy !== "customer" && b.cancelledBy !== "hold ran out";
  return b.status === "confirmed" && Date.parse(b.start || "") <= nowMs;
}

/** A service as the owner typed it, cleaned, or { problem } in plain words. */
/** Longest group name (plan 4, 2.3). */
export const MAX_GROUP_LENGTH = 40;
/** A service's group as saved: one line, at most MAX_GROUP_LENGTH characters ("" = no group). */
export const serviceGroup = (value: unknown): string => text(value, MAX_GROUP_LENGTH);
/** A service's photo as saved: an https link with no spaces or quotes ("" = none). */
export const servicePhoto = (value: unknown): string => {
  const link = text(value, 500);
  return /^https:\/\/[^\s<>"']+$/i.test(link) ? link : "";
};
/**
 * The services under their group headings, in the order the owner put them: each group where its first service
 * sits, and the services with no group last under "" (plan 4, 2.3). With no groups at all, one list under "".
 */
export function groupServices<S extends { group?: string }>(services: readonly S[]): Array<{ group: string; services: S[] }> {
  const groups: Array<{ group: string; services: S[] }> = [];
  const loose: S[] = [];
  for (const s of services) {
    const name = s.group || "";
    if (!name) { loose.push(s); continue; }
    const found = groups.find((g) => g.group.toLowerCase() === name.toLowerCase());
    if (found) found.services.push(s);
    else groups.push({ group: name, services: [s] });
  }
  return loose.length ? [...groups, { group: "", services: loose }] : groups;
}

export function cleanService(raw: unknown, id = ""): BookingService | { problem: string } {
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const name = text(s.name, 80);
  if (!name) return { problem: "Give the service a name, like Studio visit." };
  const minutes = Math.round(Number(s.minutes));
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 8 * 60) return { problem: "A booking lasts between 5 minutes and 8 hours." };
  const payment: BookingPayment = s.payment === "full" || s.payment === "deposit" || s.payment === "atShop" ? s.payment : "free";
  const priceMinor = payment !== "free" ? Math.round(Number(s.priceMinor)) : 0;
  if (payment !== "free" && (!Number.isFinite(priceMinor) || priceMinor < 50)) return { problem: "A paid booking costs at least 0.50." };
  if (priceMinor > 1_000_000) return { problem: "That price is too high for one booking." };
  // A deposit is an amount, or a share of the price; an amount wins when both are sent.
  let depositMinor = 0;
  let depositPercent = 0;
  if (payment === "deposit") {
    const amount = Math.round(Number(s.depositMinor));
    const percent = Math.round(Number(s.depositPercent));
    if (Number.isFinite(amount) && amount > 0) depositMinor = amount;
    else if (Number.isFinite(percent) && percent >= 1 && percent <= 99) depositPercent = percent;
    else return { problem: "Say how much the deposit is: an amount, or a share of the price from 1 to 99 percent." };
    const due = depositOf({ payment, priceMinor, depositMinor, depositPercent });
    if (due < 50) return { problem: "A deposit is at least 0.50." };
    if (due >= priceMinor) return { problem: "A deposit is less than the price. To take it all when they book, choose paying in full." };
  }
  // Card on file, for a fee after a missed booking. Paid in full has nothing left to charge, so it never holds a card.
  const holdCard = s.holdCard === true && payment !== "full";
  // Lengths are for one person at a time; a class or course keeps one length.
  const lengths = Number(s.places) > 1 || (Array.isArray(s.courseDates) && s.courseDates.length) ? [] : cleanLengths(s.lengths, payment !== "free");
  if (lengths.length && payment === "deposit" && depositMinor && lengths.some((l) => depositMinor >= l.priceMinor)) {
    return { problem: "A deposit is less than the price of every length. Lower it, or raise the shortest length's price." };
  }
  // A pack of visits: only for a priced service, two visits or more, at least the smallest card payment.
  const packVisits = payment !== "free" ? whole(s.packVisits, 0, MAX_PACK_VISITS, 0) : 0;
  let packPriceMinor = 0;
  let packDays = 0;
  if (packVisits === 1) return { problem: "A pack has at least 2 visits." };
  if (packVisits >= 2) {
    packPriceMinor = Math.round(Number(s.packPriceMinor));
    if (!Number.isFinite(packPriceMinor) || packPriceMinor < MIN_CARD_MINOR) return { problem: "Say what the pack costs: at least 0.50." };
    if (packPriceMinor > 5_000_000) return { problem: "That pack price is too high." };
    packDays = whole(s.packDays, 0, MAX_PACK_DAYS, 0);
  }
  let lateFeeMinor = 0;
  if (holdCard) {
    lateFeeMinor = Math.round(Number(s.lateFeeMinor));
    if (!Number.isFinite(lateFeeMinor) || lateFeeMinor < 50) return { problem: "Say what a missed booking costs: at least 0.50." };
    if (lateFeeMinor > (priceMinor || MAX_FREE_LATE_FEE)) return { problem: priceMinor ? "A missed-booking fee can't be more than the price." : "That missed-booking fee is too high." };
  }
  const places = whole(s.places, 1, MAX_PLACES, 1);
  const rawDates = Array.isArray(s.courseDates) ? s.courseDates.filter((d) => d !== "" && d != null) : [];
  const courseDates = cleanCourseDates(rawDates);
  if (rawDates.length && courseDates.length < 2) return { problem: "A course has at least 2 dates. For a single date, leave the course dates empty." };
  if (courseDates.length && places < 2) return { problem: "A course needs room for at least 2 people." };
  const classTimes = courseDates.length ? [] : cleanClassTimes(s.classTimes);
  const introPriceMinor = priceMinor > 0 ? Math.round(Number(s.introPriceMinor) || 0) : 0;
  if (introPriceMinor && (introPriceMinor < MIN_CARD_MINOR || introPriceMinor >= priceMinor)) return { problem: "A first-visit price is at least 0.50 and less than the price." };
  // A minimum only for a group at set times: a weekly class or a course (a class at any free time has no session to decide).
  const atSetTimes = places >= 2 && (courseDates.length > 0 || classTimes.length > 0);
  const minPlaces = atSetTimes ? whole(s.minPlaces, 0, MAX_PLACES, 0) : 0;
  if (minPlaces > places) return { problem: "The minimum to run can't be more than the places." };
  // Processing time: one person's booking only (a class keeps its teacher the whole time).
  const processMinutes = places === 1 && !courseDates.length ? whole(s.processMinutes, 0, MAX_PROCESS_MINUTES, 0) : 0;
  // Time before: one person's booking only (a class's people all start together at the class's own time).
  const gapBefore = places === 1 && !courseDates.length ? whole(s.gapBefore, 0, MAX_GAP_BEFORE, 0) : 0;
  const processAfter = processMinutes ? whole(s.processAfter, 0, 8 * 60, 0) : 0;
  const approval = s.approval === true && approvalAllowed({ places, courseDates, payment, holdCard });
  // At the client's address: one person's visit, never a class or a course.
  const atClient = s.atClient === true && places === 1 && !courseDates.length;
  // Product used per visit: only on a priced service, and never more than the price.
  const costMinor = priceMinor > 0 ? whole(s.costMinor, 0, 1_000_000, 0) : 0;
  if (costMinor > priceMinor) return { problem: "The product used can't cost more than the price." };
  if (processMinutes && (processMinutes < MIN_PROCESS_MINUTES || processAfter < MIN_PROCESS_AFTER || processAfter + processMinutes >= minutes)) {
    return { problem: "Processing time starts at least 5 minutes in, lasts at least 10 minutes and ends before the service does." };
  }
  return {
    id: text(id || s.id, 40).replace(/[^A-Za-z0-9_-]/g, ""),
    name,
    description: typeof s.description === "string" ? s.description.trim().slice(0, 600) : "",
    ...(text(s.searchTitle, 120) ? { searchTitle: text(s.searchTitle, 120) } : {}), ...(text(s.searchDescription, 320) ? { searchDescription: text(s.searchDescription, 320) } : {}),
    minutes,
    gapAfter: whole(s.gapAfter, 0, 120, 0),
    ...(gapBefore ? { gapBefore } : {}),
    priceMinor,
    ...(costMinor ? { costMinor } : {}),
    payment,
    depositMinor,
    depositPercent,
    location: text(s.location, 160),
    ...(serviceGroup(s.group) ? { group: serviceGroup(s.group) } : {}),
    ...(servicePhoto(s.photo) ? { photo: servicePhoto(s.photo) } : {}),
    active: s.active !== false,
    order: whole(s.order, 0, 999, 0),
    questions: cleanQuestions(s.questions),
    places,
    // A course runs on its own dates, never at weekly times as well.
    classTimes,
    ...(courseDates.length ? { courseDates } : {}),
    ...(courseDates.length && s.lateJoin === true ? { lateJoin: true } : {}),
    // A minimum of 1 is no minimum: anyone signed up is enough.
    ...(minPlaces >= 2 ? { minPlaces, decideHours: whole(s.decideHours, 1, MAX_DECIDE_HOURS, DECIDE_HOURS) } : {}),
    holdCard,
    lateFeeMinor,
    meet: s.meet === true,
    // A pack pays for single visits; a course is one sign-up for all of its dates.
    packVisits: courseDates.length ? 0 : packVisits,
    packPriceMinor: courseDates.length ? 0 : packPriceMinor,
    packDays: courseDates.length ? 0 : packDays,
    // A class pass: a weekly class's pack that books any weekly class.
    ...(packVisits >= 2 && !courseDates.length && places >= 2 && s.packAnyClass === true ? { packAnyClass: true } : {}),
    ...(introPriceMinor ? { introPriceMinor } : {}),
    // How the price shows: "From" on any priced service; "Price varies" only when the card isn't charged the whole price.
    ...(payment !== "free" && s.priceShown === "from" ? { priceShown: "from" as const } : {}),
    ...((payment === "deposit" || payment === "atShop") && s.priceShown === "varies" ? { priceShown: "varies" as const } : {}),
    ...(s.lengthAtLeast === true ? { lengthAtLeast: true } : {}),
    roomId: text(s.roomId, 40).replace(/[^A-Za-z0-9_-]/g, ""),
    chargeTax: payment !== "free" && s.chargeTax === true,
    rebookWeeks: whole(s.rebookWeeks, 0, MAX_REBOOK_WEEKS, 0),
    // A request waits for the owner's answer, so a run of visits can't be booked with it.
    repeats: s.repeats === true && places === 1 && !courseDates.length && !approval,
    ...(approval ? { approval: true } : {}),
    ...(atClient ? { atClient: true, areas: cleanAreas(s.areas) } : {}),
    ...(s.allowGroup === true && places === 1 && !courseDates.length ? { allowGroup: true, maxGroup: whole(s.maxGroup, 2, MAX_GROUP_GUESTS, 4) } : {}),
    ...(() => {
      const ids = [...new Set((Array.isArray(s.locationIds) ? s.locationIds : []).map((v) => text(v, 40)).filter((v) => /^[A-Za-z0-9_-]+$/.test(v)))].slice(0, MAX_LOCATIONS);
      return ids.length ? { locationIds: ids } : {};
    })(),
    // Extras change one person's booking length, so a class or course never has them; a free service adds time only.
    extras: places === 1 && !courseDates.length ? cleanExtras(s.extras, payment !== "free") : [],
    ...(processMinutes ? { processAfter, processMinutes } : {}),
    ...(lengths.length ? { lengths, minutes: lengths[0].minutes, priceMinor: lengths[0].priceMinor } : {}),
  };
}

/**
 * A service's lengths, cleaned: each 5 minutes to 8 hours, at least 0.50 on a paid service (nothing on a free one),
 * named or left for "60 min", no two the same length. Fewer than two is none: one length is just the service.
 */
export function cleanLengths(raw: unknown, priced = true): BookingLength[] {
  const out: BookingLength[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const e = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const minutes = Math.round(Number(e.minutes));
    if (!Number.isFinite(minutes) || minutes < 5 || minutes > 8 * 60 || out.length >= MAX_LENGTHS) continue;
    const price = Math.round(Number(e.priceMinor));
    const priceMinor = priced ? (Number.isFinite(price) && price >= 50 ? Math.min(price, 1_000_000) : -1) : 0;
    if (priceMinor < 0 || out.some((o) => o.minutes === minutes && o.name === text(e.name, 40))) continue;
    let id = text(e.id, 24).replace(/[^A-Za-z0-9_-]/g, "") || `l${out.length + 1}`;
    while (out.some((o) => o.id === id)) id += "x";
    out.push({ id, name: text(e.name, 40), minutes, priceMinor });
  }
  return out.length >= 2 ? out : [];
}

/** What a length is called: its own name, else its length ("1 h 30 min"). */
export function lengthName(length: Pick<BookingLength, "name" | "minutes">): string {
  if (length.name) return length.name;
  const h = Math.floor(length.minutes / 60), m = length.minutes % 60;
  return h ? `${h} hr${m ? ` ${m} min` : ""}` : `${m} min`;
}

/**
 * The service as booked in the length the client chose (an id; none = the first): its minutes and price are that
 * length's, and its name says which ("Massage, 90 min"), so the calendar, emails and receipts all say it. A person's
 * own rates don't apply to a service with lengths. Processing time stays only while it still fits inside. Refused for
 * a length the service no longer has.
 */
export function withLength<T extends Pick<BookingService, "name" | "minutes" | "priceMinor"> & { lengths?: BookingLength[]; processAfter?: number; processMinutes?: number }>(
  service: T, raw: unknown,
): { service: T; length?: BookingLength } | { problem: string } {
  const lengths = service.lengths || [];
  if (lengths.length < 2) return { service };
  const id = typeof raw === "string" ? raw : "";
  const length = id ? lengths.find((l) => l.id === id) : lengths[0];
  if (!length) return { problem: "That length isn't offered any more. Please choose again." };
  const fits = (service.processAfter || 0) + (service.processMinutes || 0) < length.minutes;
  const { processAfter: _a, processMinutes: _m, ...rest } = service;
  const kept = service.processMinutes && fits ? { processAfter: service.processAfter, processMinutes: service.processMinutes } : {};
  return { service: { ...(rest as T), ...kept, name: `${service.name}, ${lengthName(length)}`, minutes: length.minutes, priceMinor: length.priceMinor, lengthId: length.id }, length };
}

/** A service's add-ons and options, cleaned: named ones only, at most MAX_EXTRAS, each with its own id. */
export function cleanExtras(raw: unknown, priced = true): BookingExtra[] {
  const out: BookingExtra[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const e = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const name = text(e.name, 80);
    if (!name || out.length >= MAX_EXTRAS) continue;
    let id = text(e.id, 24).replace(/[^A-Za-z0-9_-]/g, "") || `x${out.length + 1}`;
    while (out.some((o) => o.id === id)) id += "x";
    const minutes = whole(e.minutes, 0, MAX_EXTRA_MINUTES, 0);
    const price = Math.round(Number(e.priceMinor));
    const priceMinor = priced && Number.isFinite(price) && price > 0 ? Math.min(price, 1_000_000) : 0;
    out.push({ id, name, minutes, priceMinor });
  }
  return out;
}

/**
 * The service as booked with the extras the client ticked (ids; unknown ones are ignored, each counts once): its minutes
 * and price grow by theirs, so every rule that reads the service (free times, the card page, deposits, tax, codes) sees
 * the booking's real length and price. A deposit given as an amount stays that amount; a share follows the new price.
 * Refused past 8 hours in all.
 */
export function withExtras<T extends Pick<BookingService, "minutes" | "priceMinor"> & { extras?: BookingExtra[] }>(service: T, raw: unknown): { service: T; extras: BookingExtra[] } | { problem: string } {
  const ids = new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, MAX_EXTRAS * 2) : []);
  const extras = (service.extras || []).filter((e) => ids.has(e.id));
  if (!extras.length) return { service, extras };
  const minutes = service.minutes + extras.reduce((n, e) => n + e.minutes, 0);
  if (minutes > 8 * 60) return { problem: "With those extras the booking is longer than 8 hours. Choose fewer." };
  const extrasMinor = extras.reduce((n, e) => n + e.priceMinor, 0);
  // `extrasMinor` keeps what the extras add, so a price that replaces the service's own (a first-visit price) keeps them.
  return { service: { ...service, minutes, priceMinor: service.priceMinor + extrasMinor, ...(extrasMinor ? { extrasMinor } : {}) }, extras };
}

/** A course's dates, cleaned: real shop-clock "YYYY-MM-DDTHH:MM" moments, no repeats, earliest first. */
export function cleanCourseDates(raw: unknown): string[] {
  const out = new Set<string>();
  for (const item of Array.isArray(raw) ? raw : []) {
    if (typeof item !== "string") continue;
    const [day, time] = item.trim().slice(0, 16).split("T");
    if (!isDay(day) || !TIME.test(time || "")) continue;
    // A day the calendar doesn't have (30 February) is dropped.
    if (new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) !== day) continue;
    out.add(`${day}T${time}`);
  }
  return [...out].sort().slice(0, MAX_COURSE_DATES);
}

/** A course's session starts (milliseconds), earliest first; a clock change never lists one moment twice. */
export function courseStarts(service: { places?: number; courseDates?: readonly string[] } | null | undefined, zone: string): number[] {
  if (!isCourse(service)) return [];
  const out: number[] = [];
  for (const d of service!.courseDates!) {
    const ms = zonedTime(d.slice(0, 10), d.slice(11, 16), zone);
    if (Number.isFinite(ms) && !out.includes(ms)) out.push(ms);
  }
  return out.sort((a, b) => a - b);
}

/** How long before a class with a minimum it is decided whether it runs: by default, and at most (a week). */
export const DECIDE_HOURS = 24;
export const MAX_DECIDE_HOURS = 168;

/**
 * Whether a class time with a minimum is due to be decided now: from `decideHours` before `start` until it starts. A
 * course is decided on its first date. false for a service without a minimum.
 */
export function runDecisionDue(start: number, service: Pick<BookingService, "minPlaces" | "decideHours">, nowMs: number): boolean {
  if (!service.minPlaces || !Number.isFinite(start)) return false;
  return nowMs >= start - (service.decideHours || DECIDE_HOURS) * 60 * MINUTE && nowMs < start;
}

/** A course joined late needs at least this many dates still to come. */
export const MIN_LATE_DATES = 2;

/** How a late joiner's course differs: the dates they missed, of how many, and the whole course's price. */
export type CourseJoining = { missed: number; of: number; fullPriceMinor: number };

/**
 * The course as someone signing up now gets it: the whole course before it starts; after it starts, only when the owner
 * lets people join late (`lateJoin`) and at least MIN_LATE_DATES dates are still to come, as a course of the dates left
 * at the price of those dates (the whole price shared evenly across the dates, rounded to the cent; a set deposit never
 * more than that). null when it can't be joined any more. Anything that isn't a course comes back as it is.
 */
export function joinableCourse<T extends Partial<BookingService> & { places?: number; courseDates?: readonly string[] }>(service: T, zone: string, nowMs: number): (T & { joining?: CourseJoining }) | null {
  if (!isCourse(service)) return service;
  const dates = service.courseDates!;
  const left = dates.filter((d) => zonedTime(d.slice(0, 10), d.slice(11, 16), zone) > nowMs);
  if (left.length === dates.length) return service;
  if (!service.lateJoin || left.length < MIN_LATE_DATES) return null;
  const full = Math.max(0, Math.round(Number(service.priceMinor) || 0));
  const priceMinor = Math.round((full * left.length) / dates.length);
  return {
    ...service,
    courseDates: left,
    priceMinor,
    ...(service.depositMinor ? { depositMinor: Math.min(service.depositMinor, priceMinor) } : {}),
    joining: { missed: dates.length - left.length, of: dates.length, fullPriceMinor: full },
  };
}

/**
 * The fewest places left across a course's sessions (a sign-up needs one in each), for whoever could run each one.
 * 0 when any session is full or something else is in its way.
 */
export function coursePlacesLeft(service: Bookable, settings: Pick<BookingSettings, "staff">, busy: readonly Busy[], zone: string): number {
  const starts = courseStarts(service, zone);
  return starts.length ? Math.min(...starts.map((ms) => classPlacesLeft(ms, service, settings, busy))) : 0;
}

/** A class's weekly start times, cleaned: real weekdays and times, no repeats, in week order. */
export function cleanClassTimes(raw: unknown): ClassTime[] {
  const seen = new Set<string>();
  const out: ClassTime[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const t = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const weekday = Number(t.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || typeof t.time !== "string" || !TIME.test(t.time)) continue;
    const key = `${weekday}-${t.time}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ weekday, time: t.time });
  }
  return out.sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)).slice(0, MAX_CLASS_TIMES);
}

/** The owner's questions, cleaned: empty ones dropped, at most MAX_QUESTIONS, each with its own id. */
export function cleanQuestions(raw: unknown): BookingQuestion[] {
  const out: BookingQuestion[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const q = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const label = text(q.label, 140);
    if (!label || out.length >= MAX_QUESTIONS) continue;
    let id = text(q.id, 24).replace(/[^A-Za-z0-9_-]/g, "") || `q${out.length + 1}`;
    while (out.some((o) => o.id === id)) id += "x";
    out.push({ id, label, long: q.long === true, required: q.required === true });
  }
  return out;
}

/**
 * The customer's answers to a service's questions, or which required one is missing. Only the service's own questions
 * are kept (whatever else a page sends is ignored), and an unanswered optional question is left out.
 */
export function cleanAnswers(questions: readonly BookingQuestion[], raw: unknown, enforce = true): { answers: BookingAnswer[] } | { problem: string; questionId: string } {
  const given = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const answers: BookingAnswer[] = [];
  for (const q of questions) {
    const answer = typeof given[q.id] === "string" ? (given[q.id] as string).trim().slice(0, q.long ? 1000 : 200) : "";
    if (!answer && q.required && enforce) return { problem: `Please answer: ${q.label}`, questionId: q.id };
    if (answer) answers.push({ label: q.label, answer });
  }
  return { answers };
}

/** The opening hours and rules, cleaned; anything missing or broken takes the default. */
export function cleanBookingSettings(raw: unknown): BookingSettings {
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const hours = cleanHours(s.hours, DEFAULT_BOOKING_SETTINGS.hours);
  const daysOff = cleanDaysOff(s.daysOff);
  const step = (BOOKING_STEPS as readonly number[]).includes(Number(s.step)) ? Number(s.step) : DEFAULT_BOOKING_SETTINGS.step;
  const reminderHours = (REMINDER_HOURS as readonly number[]).includes(Number(s.reminderHours)) ? Number(s.reminderHours) : DEFAULT_BOOKING_SETTINGS.reminderHours;
  return {
    live: s.live === true,
    hours,
    daysOff,
    minNoticeHours: whole(s.minNoticeHours, 0, 24 * 14, DEFAULT_BOOKING_SETTINGS.minNoticeHours),
    maxDaysAhead: whole(s.maxDaysAhead, 1, 365, DEFAULT_BOOKING_SETTINGS.maxDaysAhead),
    cancelHours: whole(s.cancelHours, 0, 24 * 14, DEFAULT_BOOKING_SETTINGS.cancelHours),
    step,
    reminderHours,
    tips: s.tips === true,
    tipPercents: cleanTipPercents(s.tipPercents),
    waitHoldMinutes: (WAIT_HOLD_MINUTES as readonly number[]).includes(Number(s.waitHoldMinutes)) ? Number(s.waitHoldMinutes) : DEFAULT_BOOKING_SETTINGS.waitHoldMinutes,
    secondReminderHours: secondReminder(s.secondReminderHours, reminderHours),
    dailySummary: s.dailySummary === true,
    googleCalendar: s.googleCalendar === true,
    pickupTimes: s.pickupTimes === true,
    pickupSlotMinutes: (PICKUP_SLOT_MINUTES as readonly number[]).includes(Number(s.pickupSlotMinutes)) ? Number(s.pickupSlotMinutes) : DEFAULT_BOOKING_SETTINGS.pickupSlotMinutes,
    pickupPerSlot: whole(s.pickupPerSlot, 1, MAX_PICKUP_PER_SLOT, DEFAULT_BOOKING_SETTINGS.pickupPerSlot),
    pickupReadyHours: whole(s.pickupReadyHours, 0, 72, DEFAULT_BOOKING_SETTINGS.pickupReadyHours),
    rooms: cleanRooms(s.rooms),
    staff: cleanStaff(s.staff, hours),
    ...(s.teamShown === "anyone" || s.teamShown === "hidden" ? { teamShown: s.teamShown } : {}),
    thankYou: s.thankYou === true,
    reviewUrl: reviewLink(s.reviewUrl),
    siteReviews: s.siteReviews === true,
    textReminders: s.textReminders === true,
    textReplies: s.textReplies === true,
    askToConfirm: s.askToConfirm === true,
    awayReply: s.awayReply === true,
    ...(s.welcomeEmail === true ? { welcomeEmail: true } : {}),
    ...(s.birthdayEmail === true ? { birthdayEmail: true } : {}),
    ...((MISS_YOU_WEEKS as readonly number[]).includes(Number(s.missYouWeeks)) ? { missYouWeeks: Number(s.missYouWeeks) } : {}),
    ...(s.loyalty && typeof s.loyalty === "object" ? { loyalty: cleanLoyalty(s.loyalty) } : {}),
    ...(s.promoTexts === true ? { promoTexts: true } : {}),
    ...(() => { const words = awayText(s.awayWords); return words ? { awayWords: words } : {}; })(),
    ...(() => { const messages = cleanMessages(s.messages); return Object.keys(messages).length ? { messages } : {}; })(),
    ...(() => { const forms = cleanIntakeForms(s.intakeForms, s.intakeForm); return forms.length ? { intakeForms: forms } : {}; })(),
    ...(() => { const blocks = cleanBlocks(s.blocks); return blocks.length ? { blocks } : {}; })(),
    ...(() => { const specialHours = cleanSpecialHours(s.specialHours); return specialHours.length ? { specialHours } : {}; })(),
    ...((DAILY_CAPS as readonly number[]).includes(Number(s.dailyCap)) && Number(s.dailyCap) > 0 ? { dailyCap: Number(s.dailyCap) } : {}),
    ...(() => { const locations = cleanLocations(s.locations); return locations.length ? { locations } : {}; })(),
    ...(s.links && typeof s.links === "object" ? { links: cleanLinksConfig(s.links) } : {}),
  };
}

// ── Away reply (plan 4, 3.7) ─────────────────────────────────────────────────────────────────────────────────────

export const MAX_AWAY_WORDS = 600;
/** The owner's away words, cleaned: plain text, line breaks kept (at most two in a row), at most MAX_AWAY_WORDS characters. */
export function awayText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_AWAY_WORDS).trim();
}
/** How far ahead the away reply looks for the next opening; past that it just says the shop is away. */
export const AWAY_LOOKAHEAD_DAYS = 21;

/**
 * Is the shop closed at `nowMs`? null while it is open (inside a window of its hours on a day that isn't a day off),
 * else `{ backAt }`: the moment it next opens within AWAY_LOOKAHEAD_DAYS, or null when it doesn't open in that time.
 */
export function awayNow(
  settings: Pick<BookingSettings, "hours" | "specialHours" | "daysOff">,
  nowMs: number,
  zone: string,
): { backAt: number | null } | null {
  const today = dayOf(nowMs, zone);
  for (let n = 0; n <= AWAY_LOOKAHEAD_DAYS; n++) {
    const day = addDays(today, n);
    if ((settings.daysOff || []).includes(day)) continue;
    const windows = [...hoursOnDay(settings, day)].sort((a, b) => a.start.localeCompare(b.start));
    for (const w of windows) {
      const start = zonedTime(day, w.start, zone);
      const end = zonedTime(day, w.end, zone);
      if (end <= nowMs) continue;
      if (start <= nowMs) return null;
      return { backAt: start };
    }
  }
  return { backAt: null };
}

/**
 * Where a booking stands on confirm requests (plan 4, 3.3): "confirmed" once the client tapped "Yes, I'll be there",
 * "waiting" after the reminder asked and before they answered, null when nothing was asked (the setting is off, the
 * booking isn't a confirmed one, its reminder hasn't gone, or it has already started).
 */
export function confirmState(
  b: { status?: string; start?: string; reminderSentAt?: string | null; clientConfirmedAt?: string | null },
  settings: Pick<BookingSettings, "askToConfirm" | "reminderHours"> | null | undefined,
  nowMs: number,
): "confirmed" | "waiting" | null {
  if (b.status !== "confirmed") return null;
  if (b.clientConfirmedAt) return "confirmed";
  if (!settings?.askToConfirm || !settings.reminderHours || !b.reminderSentAt) return null;
  const start = Date.parse(b.start || "");
  return Number.isFinite(start) && start > nowMs ? "waiting" : null;
}

export const MAX_REBOOK_WEEKS = 52;

// ── Standing appointments (Services plan 2, B1) ──────────────────────────────────────────────────────────────────

/** The most visits one run can hold, and the longest gap between two of them. */
export const MAX_RUN_VISITS = 12;
export const MAX_RUN_WEEKS = 12;
/** A run stays inside a year from its first visit. */
export const MAX_RUN_DAYS = 364;

/** A run of visits: every `everyWeeks` weeks, `visits` times in all (the first visit included). */
export type BookingRun = { everyWeeks: number; visits: number };

/** Whether clients can book a run of this service online (see `repeats`). */
export function runsOnline(s: Pick<BookingService, "payment" | "places" | "holdCard"> & { repeats?: boolean; courseDates?: readonly string[] } | null | undefined): boolean {
  return !!s?.repeats && !isClass(s) && (s.payment === "free" || s.payment === "atShop") && !s.holdCard;
}

/** A run asked for, cleaned: null for none (missing, or one visit), else the run or what is wrong with it. */
export function cleanRun(raw: unknown): BookingRun | { problem: string } | null {
  if (raw == null || raw === false) return null;
  const r = typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const visits = Math.round(Number(r.visits));
  const everyWeeks = Math.round(Number(r.everyWeeks));
  if (visits === 1 || r.visits === undefined) return null;
  if (!Number.isFinite(visits) || visits < 2 || visits > MAX_RUN_VISITS) return { problem: `A standing appointment is 2 to ${MAX_RUN_VISITS} visits.` };
  if (!Number.isFinite(everyWeeks) || everyWeeks < 1 || everyWeeks > MAX_RUN_WEEKS) return { problem: `Choose every 1 to ${MAX_RUN_WEEKS} weeks.` };
  if ((visits - 1) * everyWeeks * 7 > MAX_RUN_DAYS) return { problem: "A standing appointment stays within a year. Choose fewer visits or a shorter gap." };
  return { everyWeeks, visits };
}

/**
 * Every visit of a run (milliseconds), the first being `start`: the same time on the shop's clock, `everyWeeks` weeks
 * apart, so a clock change never moves the hour.
 */
export function runStarts(start: number, run: BookingRun, zone: string): number[] {
  const day = dayOf(start, zone);
  const p = partsIn(zone, start);
  const hhmm = `${String(p.hour % 24).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  const out = [start];
  for (let n = 1; n < run.visits; n++) out.push(zonedTime(addDays(day, n * run.everyWeeks * 7), hhmm, zone));
  return out;
}

/**
 * Settings for a run's later visits: online, the shop's hours and days off; booked by the shop (`owner`), any hour. Either
 * way a later visit may fall up to a year after a first visit at the far edge of the booking window, so the window grows
 * by the longest run.
 */
export function runSettings(settings: BookingSettings, owner = false): BookingSettings {
  const base = owner ? ownerBookingSettings(settings) : { ...settings, minNoticeHours: 0 };
  return { ...base, maxDaysAhead: (base.maxDaysAhead || DEFAULT_BOOKING_SETTINGS.maxDaysAhead) + MAX_RUN_DAYS };
}
/** A rebook reminder goes out within this many days of falling due; a visit older than that is left alone. */
export const REBOOK_WINDOW_DAYS = 14;

/**
 * Is a visit due its rebook reminder? The service asks for one, the visit happened (confirmed, not a no-show), the
 * client left an email, `rebookWeeks` weeks have passed (but not `REBOOK_WINDOW_DAYS` more, so turning it on never
 * mails old clients), and none went yet. Whether they booked again since is the caller's to check.
 */
export function rebookDue(
  b: { status?: string; noShow?: boolean; start?: string; rebookSentAt?: string | null; customer?: { email?: string } | null },
  service: { rebookWeeks?: number } | null | undefined,
  nowMs: number,
): boolean {
  const weeks = Number(service?.rebookWeeks) || 0;
  if (!(weeks > 0) || b.status !== "confirmed" || b.noShow || b.rebookSentAt || !b.customer?.email) return false;
  const start = Date.parse(b.start || "");
  if (!Number.isFinite(start)) return false;
  const dueAt = start + weeks * 7 * 86_400_000;
  return dueAt <= nowMs && nowMs < dueAt + REBOOK_WINDOW_DAYS * 86_400_000;
}

// ── Keep in touch (plan 4, 5.4, Beta) ──────────────────────────────────────────────────────────────────────────────

/** The "we miss you" choices, in weeks after the client's last visit. */
export const MISS_YOU_WEEKS = [4, 6, 8, 12, 16, 26] as const;
/** The welcome email goes this many hours after the first visit ended (the day after, give or take). */
export const WELCOME_AFTER_HOURS = 20;
/** A keep-in-touch email goes within this many days of falling due; older ones are left alone. */
export const KEEP_IN_TOUCH_WINDOW_DAYS = 7;

/** A birthday as "MM-DD" (no year is ever kept), or "" when it isn't a real day. Takes "MM-DD" or { month, day }. Pure. */
export function cleanBirthday(value: unknown): string {
  let month = 0;
  let day = 0;
  if (typeof value === "string") {
    const m = /^(\d{1,2})-(\d{1,2})$/.exec(value.trim());
    if (!m) return "";
    month = Number(m[1]);
    day = Number(m[2]);
  } else if (value && typeof value === "object") {
    month = Number((value as any).month);
    day = Number((value as any).day);
  } else return "";
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) return "";
  // Days in each month of a leap year, so 29 February is a birthday.
  if (day > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]) return "";
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The "MM-DD" birthdays celebrated on a shop day ("YYYY-MM-DD"): 29 February counts on 28 February outside leap years. Pure. */
export function birthdaysOn(day: string): string[] {
  const md = day.slice(5);
  const year = Number(day.slice(0, 4));
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return md === "02-28" && !leap ? ["02-28", "02-29"] : [md];
}

/** A visit that happened: confirmed, not a no-show, ended by now. Pure. */
export function visitHappened(b: { status?: string; noShow?: boolean; end?: string; start?: string }, nowMs: number): boolean {
  if (b.status !== "confirmed" || b.noShow) return false;
  const end = Date.parse(b.end || b.start || "");
  return Number.isFinite(end) && end <= nowMs;
}

/** Can the client review this visit on their booking page? The shop takes reviews, the visit happened, none yet. */
export function reviewOpen(
  b: { status?: string; noShow?: boolean; start?: string; reviewId?: string | null },
  settings: { siteReviews?: boolean },
  nowMs: number,
): boolean {
  if (!settings.siteReviews || b.reviewId || b.status !== "confirmed" || b.noShow) return false;
  return Date.parse(b.start || "") <= nowMs;
}

export const REVIEW_BODY_MAX = 2000;
/**
 * A client's review as they wrote it, cleaned: a whole rating 1–5 and some words (up to REVIEW_BODY_MAX), or { problem }.
 * The name shown is their first name and the first letter of their last ("Ada R."), never the full name.
 */
export function cleanVisitReview(raw: unknown, fullName: string): { rating: number; body: string; authorName: string } | { problem: string } {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rating = Number(r.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { problem: "Please choose from one to five stars." };
  const body = typeof r.body === "string" ? r.body.trim().slice(0, REVIEW_BODY_MAX) : "";
  if (body.length < 3) return { problem: "Please write a few words about your visit." };
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  const authorName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0] || "A client";
  return { rating, body, authorName: authorName.slice(0, 80) };
}

/** A review link as typed: an https address of at most 500 characters, else "". */
export function reviewLink(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text || text.length > 500) return "";
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * Should the visit get the thank-you email? The shop sends them, the visit happened (confirmed, not a no-show, started)
 * and none went yet. A visit that gets the "Add a tip" email (`tipOpen`) is thanked in that email instead.
 */
export function thanksDue(b: BookingMoney & { noShow?: boolean; tip?: unknown; start?: string; end?: string; thanksSentAt?: string | null; tipAskedAt?: string | null }, settings: Pick<BookingSettings, "thankYou" | "tips">, nowMs: number): boolean {
  if (!settings.thankYou || b.thanksSentAt || b.tipAskedAt || b.status !== "confirmed" || b.noShow) return false;
  if (!(Date.parse(b.start || "") <= nowMs)) return false;
  return !tipOpen(b, settings.tips, nowMs);
}

/** A week of opening hours, cleaned (7 days, up to 4 windows each, in order, no overlaps); `fallback` when broken. */
function cleanHours(raw: unknown, fallback: HoursWindow[][]): HoursWindow[][] {
  const rawHours = Array.isArray(raw) && raw.length === 7 ? raw : fallback;
  return rawHours.map((day) => {
    const windows = (Array.isArray(day) ? day : [])
      .map((w) => (w && typeof w === "object" ? (w as Record<string, unknown>) : {}))
      .filter((w) => typeof w.start === "string" && typeof w.end === "string" && TIME.test(w.start) && TIME.test(w.end) && minutesOf(w.start) < minutesOf(w.end))
      .map((w) => ({ start: String(w.start), end: String(w.end) }))
      .sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
      .slice(0, 4);
    // Overlapping windows on one day read as one: keep each only when it starts after the last one ended.
    const kept: HoursWindow[] = [];
    for (const w of windows) if (!kept.length || minutesOf(w.start) >= minutesOf(kept[kept.length - 1].end)) kept.push(w);
    return kept;
  });
}

const cleanDaysOff = (raw: unknown): string[] =>
  [...new Set((Array.isArray(raw) ? raw : []).filter((d): d is string => typeof d === "string" && DAY.test(d)))].sort().slice(-200);

/** An id kept from what was sent, else made from the position; never a repeat. */
function ownId(raw: unknown, prefix: string, taken: Set<string>, index: number): string {
  let id = text(raw, 40).replace(/[^A-Za-z0-9_-]/g, "") || `${prefix}${index + 1}`;
  while (taken.has(id)) id += "x";
  taken.add(id);
  return id;
}

/** The rooms and chairs, cleaned: named, at most MAX_ROOMS, each with its own id. */
export function cleanRooms(raw: unknown): BookingRoom[] {
  const taken = new Set<string>();
  const out: BookingRoom[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const r = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const name = text(r.name, 60);
    if (!name || out.length >= MAX_ROOMS) continue;
    const units = Math.round(Number(r.units));
    const locationId = text(r.locationId, 40).replace(/[^A-Za-z0-9_-]/g, "");
    out.push({ id: ownId(r.id, "room", taken, out.length), name, ...(units > 1 ? { units: Math.min(units, MAX_ROOM_UNITS) } : {}), ...(locationId ? { locationId } : {}) });
  }
  return out;
}

/** The people, cleaned: named, at most MAX_STAFF, each with its own id; own hours start from the shop's. */
/** Longest bio of a person on the booking page (plan 4, 2.4). */
export const MAX_BIO_LENGTH = 280;
/** A person's bio as saved: one paragraph, at most MAX_BIO_LENGTH characters ("" = none). */
export const personBio = (value: unknown): string => text(value, MAX_BIO_LENGTH);
/**
 * How the booking page shows the team (plan 4, 2.4): "pick" (left out) lets clients choose a person, with photos and
 * bios; "anyone" books whoever is free and names them after; "hidden" books whoever is free and names nobody to clients.
 */
export type TeamShown = "anyone" | "hidden";
export const TEAM_SHOWN_CHOICES = ["pick", "anyone", "hidden"] as const;

export function cleanStaff(raw: unknown, shopHours: HoursWindow[][] = DEFAULT_BOOKING_SETTINGS.hours): StaffMember[] {
  const taken = new Set<string>();
  const out: StaffMember[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const p = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const name = text(p.name, 60);
    if (!name || out.length >= MAX_STAFF) continue;
    const ownHours = p.ownHours === true;
    const email = text(p.email, 320).toLowerCase();
    out.push({
      id: ownId(p.id, "p", taken, out.length),
      name,
      active: p.active !== false,
      serviceIds: [...new Set((Array.isArray(p.serviceIds) ? p.serviceIds : []).map((v) => text(v, 40)).filter((v) => /^[A-Za-z0-9_-]+$/.test(v)))].slice(0, MAX_SERVICES),
      ownHours,
      hours: ownHours ? cleanHours(p.hours, shopHours) : shopHours.map((d) => d.map((w) => ({ ...w }))),
      daysOff: cleanDaysOff(p.daysOff),
      ...(() => { const specialHours = cleanSpecialHours(p.specialHours); return specialHours.length ? { specialHours } : {}; })(),
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : "",
      rates: cleanRates(p.rates),
      ...(commissionOf(p.commissionPercent) ? { commissionPercent: commissionOf(p.commissionPercent) } : {}),
      ...(commissionOf(p.commissionPercent) && cleanCommissionSteps(p.commissionSteps).length ? { commissionSteps: cleanCommissionSteps(p.commissionSteps) } : {}),
      ...(hourlyOf(p.hourlyMinor) ? { hourlyMinor: hourlyOf(p.hourlyMinor) } : {}),
      ...(servicePhoto(p.photo) ? { photo: servicePhoto(p.photo) } : {}),
      ...(personBio(p.bio) ? { bio: personBio(p.bio) } : {}),
      ...(() => {
        const ids = [...new Set((Array.isArray(p.locationIds) ? p.locationIds : []).map((v) => text(v, 40)).filter((v) => /^[A-Za-z0-9_-]+$/.test(v)))].slice(0, MAX_LOCATIONS);
        return ids.length ? { locationIds: ids } : {};
      })(),
    });
  }
  return out;
}

/** One step up in commission: `percent` on the month's takings over `overMinor` (plan 4, 4.4). */
export type CommissionStep = { overMinor: number; percent: number };
export const MAX_COMMISSION_STEPS = 4;
/** A month's takings a step can start at: at most $1,000,000. */
export const MAX_STEP_MINOR = 100_000_000;

/** Steps as typed: each over a bigger amount than the one before, a share from 0.5 to 100; at most four. */
export function cleanCommissionSteps(raw: unknown): CommissionStep[] {
  const out: CommissionStep[] = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const over = Math.round(Number(r.overMinor));
    const percent = commissionOf(r.percent);
    if (!Number.isFinite(over) || over <= 0 || over > MAX_STEP_MINOR || !percent || Number(r.percent) > 100) continue;
    if (out.length && over <= out[out.length - 1].overMinor) continue;
    out.push({ overMinor: over, percent });
    if (out.length === MAX_COMMISSION_STEPS) break;
  }
  return out;
}

/**
 * A month's commission on `takenMinor`: `percent` up to the first step, then each step's share on the part above it.
 * Rounded once, to the cent. A refund that leaves the month below zero earns nothing back.
 */
export function commissionFor(takenMinor: number, percent: number, steps: readonly CommissionStep[] = []): number {
  if (!(takenMinor > 0) || !percent) return 0;
  let total = 0;
  let from = 0;
  let share = percent;
  for (const s of steps) {
    if (takenMinor <= s.overMinor) break;
    total += (s.overMinor - from) * share;
    from = s.overMinor;
    share = s.percent;
  }
  total += (takenMinor - from) * share;
  return Math.round(total / 100);
}

/** "40% up to $3,000 a month, then 50%.": commission steps in plain words. `sign` is the shop's money sign. */
export function commissionStepsText(percent: number, steps: readonly CommissionStep[], sign = "$"): string {
  const money = (minor: number) => `${sign}${(minor / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (!steps.length) return `${percent}% of the month.`;
  const parts = [`${percent}% up to ${money(steps[0].overMinor)} a month`];
  steps.forEach((s, i) => parts.push(i + 1 < steps.length ? `${s.percent}% up to ${money(steps[i + 1].overMinor)}` : `${s.percent}%`));
  return `${parts.join(", then ")}.`;
}

/** A commission share: a number from 0.5 to 100 in half steps; anything else is none (0). */
export function commissionOf(raw: unknown): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return 0;
  const half = Math.round(n * 2) / 2;
  return half < 0.5 ? 0 : Math.min(100, half);
}

/** A person's own lengths and prices: one per service, at least one of the two set, lengths 5 minutes to 8 hours. */
export function cleanRates(raw: unknown): PersonRate[] {
  const seen = new Set<string>();
  const out: PersonRate[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const r = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const serviceId = text(r.serviceId, 40);
    if (!/^[A-Za-z0-9_-]+$/.test(serviceId) || seen.has(serviceId) || out.length >= MAX_SERVICES) continue;
    const set = (v: unknown) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
    const minutes = set(r.minutes) ? whole(r.minutes, 5, 8 * 60, 5) : null;
    const priceMinor = set(r.priceMinor) ? whole(r.priceMinor, 0, 1_000_000, 0) : null;
    if (minutes === null && priceMinor === null) continue;
    seen.add(serviceId);
    out.push({ serviceId, minutes, priceMinor });
  }
  return out;
}

/**
 * The service as booked with one person picked: their own length and price where they set one (B3). Only a one-to-one
 * service, only someone who does it, and never money on a free service. "Anyone free" keeps the service's own.
 */
export function forPerson<T extends Pick<BookingService, "id" | "minutes" | "priceMinor" | "payment"> & { places?: number; courseDates?: readonly string[] }>(
  service: T, settings: Pick<BookingSettings, "staff">, staffId: unknown,
): T {
  if ((service.places || 1) > 1 || isCourse(service) || ((service as { lengths?: unknown[] }).lengths?.length || 0) >= 2) return service;
  const id = keptPerson(settings, service.id, staffId);
  const rate = id ? (settings.staff || []).find((p) => p.id === id)?.rates?.find((r) => r.serviceId === service.id) : undefined;
  if (!rate) return service;
  return { ...service, minutes: rate.minutes ?? service.minutes, priceMinor: service.payment === "free" ? service.priceMinor : rate.priceMinor ?? service.priceMinor };
}

/** How far apart pickup times are offered. */
export const PICKUP_SLOT_MINUTES = [15, 30, 60] as const;
export const MAX_PICKUP_PER_SLOT = 20;
/** Shoppers see this many days of pickup times. */
export const PICKUP_DAYS_AHEAD = 14;

/** A second reminder only when it comes after the first one: one of the choices, and fewer hours before. */
function secondReminder(value: unknown, first: number): number {
  const hours = Number(value);
  if (!(SECOND_REMINDER_HOURS as readonly number[]).includes(hours)) return 0;
  return first && hours >= first ? 0 : hours;
}

// ── The shop's clock ────────────────────────────────────────────────────────────────────────────────────────────────

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsIn(zone: string, ms: number): Record<string, number> {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    formatters.set(zone, f);
  }
  const out: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== "literal") out[p.type] = Number(p.value);
  return out;
}
function offsetAt(zone: string, ms: number): number {
  const p = partsIn(zone, ms);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/**
 * The moment a wall-clock time on a day in the shop's zone happens ("2026-11-20", "14:30"). A time the clocks skip in
 * spring (2:30 when 2:00 jumps to 3:00) is the same time after the jump (3:30), never an hour early; a time that
 * happens twice in autumn is the first one.
 */
export function zonedTime(day: string, hhmm: string, zone: string): number {
  const guess = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), Number(hhmm.slice(0, 2)), Number(hhmm.slice(3, 5)));
  const first = guess - offsetAt(zone, guess);
  const second = guess - offsetAt(zone, first);
  const p = partsIn(zone, second);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
  return wall === guess ? second : Math.max(first, second);
}

/** The shop's day (YYYY-MM-DD) a moment falls on. */
export function dayOf(ms: number, zone: string): string {
  const p = partsIn(zone, ms);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** A time zone name the runtime knows ("Europe/London"), else "" (plan 4, 2.9). */
export function cleanZone(v: unknown): string {
  if (typeof v !== "string" || v.length > 64 || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(v)) return "";
  try { new Intl.DateTimeFormat("en", { timeZone: v }); return v; } catch { return ""; }
}
/** True when two zones show a different clock at that moment (Toronto and New York don't). */
export function zonesDiffer(a: string, b: string, ms: number): boolean {
  return !!a && !!b && a !== b && offsetAt(a, ms) !== offsetAt(b, ms);
}

/** The day after (or `n` days after) a YYYY-MM-DD day. */
export function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + n));
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD day (the calendar's own weekday, whatever the zone). */
/**
 * The shop day whose morning summary is due now, or "" when it isn't: from DAILY_SUMMARY_HOUR in the shop's time zone,
 * once a day (`lastDay` is the day last sent).
 */
export function summaryDue(nowMs: number, zone: string, lastDay: string): string {
  const day = dayOf(nowMs, zone);
  if (day === lastDay) return "";
  return nowMs >= zonedTime(day, `${String(DAILY_SUMMARY_HOUR).padStart(2, "0")}:00`, zone) ? day : "";
}

/** Whether the second reminder is due for a booking: inside its hours, at least 15 minutes ahead, not booked inside them. */
export function secondReminderDue(b: { start: string; createdAt?: string; reminder2SentAt?: string | null }, hours: number, nowMs: number): boolean {
  if (!hours || b.reminder2SentAt) return false;
  const start = Date.parse(b.start);
  if (!Number.isFinite(start)) return false;
  const left = start - nowMs;
  if (left > hours * 3_600_000 || left < 15 * MINUTE) return false;
  const made = Date.parse(b.createdAt || "");
  return !(Number.isFinite(made) && start - made <= hours * 3_600_000);
}

export const weekdayOf = (day: string): number => new Date(`${day}T12:00:00Z`).getUTCDay();

export const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value);

/** Every shop day a stretch of time touches, for the per-day records the server keeps to stop two bookings clashing. */
export function daysTouched(start: number, end: number, zone: string): string[] {
  const out = [dayOf(start, zone)];
  const last = dayOf(Math.max(start, end - 1), zone);
  while (out[out.length - 1] < last && out.length < 3) out.push(addDays(out[out.length - 1], 1));
  return out;
}

// ── Free times ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * How many more people can book `service` at `start`: 0 when anything else overlaps it (its rest included). A group
 * class shares its time only with bookings of the same class at the very same start, up to its places.
 */
export function placesLeft(start: number, service: Bookable, busy: readonly Busy[], staffId = "", units = 1): number {
  const end = start + (service.minutes + service.gapAfter) * MINUTE;
  // Time before (plan 4, 1.6): set-up or travel is kept free too, like the rest after.
  const begin = start - (Math.round(Number(service.gapBefore)) || 0) * MINUTE;
  const places = isClass(service) && service.id ? Math.round(Number(service.places)) : 1;
  const room = service.roomId || "";
  // Processing time (plan 4, 1.5): the person is free while a booking processes, so a short booking may sit wholly
  // inside one (theirs or this one's own); the room stays taken, so one needing the same room still clashes.
  const own = processingStretch(service, start);
  const inside = (a: number, z: number, gap: { start: number; end: number } | null | undefined) => !!gap && a >= gap.start && z <= gap.end;
  let taken = 0;
  const inRoom: Busy[] = [];
  for (const b of busy) {
    if (b.closed) {
      if (b.serviceId === service.id && b.start === start) return 0;
      continue;
    }
    if (!(begin < b.end && end > b.start)) continue;
    // With people, a stretch matters when it is this person's, the whole shop's, or in the room this service needs.
    const mine = !staffId || !b.staffId || b.staffId === staffId;
    const sameRoom = !!room && b.roomId === room;
    if (!mine && !sameRoom) continue;
    const sameClass = places > 1 && b.serviceId === service.id && b.start === start && (!staffId || (b.staffId || "") === staffId);
    if (sameClass) { taken += 1; continue; }
    // The room stays in use for the whole booking, processing included; it is full only at its count (plan 4, 1.9).
    if (sameRoom) inRoom.push(b);
    if (mine && !inside(begin, end, b.free) && !inside(b.start, b.end, own)) return 0;
  }
  if (inRoom.length && mostAtOnce(inRoom, begin, end) >= Math.max(1, units)) return 0;
  return Math.max(0, places - taken);
}

/** The most of `list` in use at one moment between `from` and `to` (each starts or is already running at some point). */
function mostAtOnce(list: readonly Busy[], from: number, to: number): number {
  let most = 0;
  for (const at of [from, ...list.map((b) => b.start).filter((t) => t > from && t < to)]) {
    most = Math.max(most, list.filter((b) => b.start <= at && at < b.end).length);
  }
  return most;
}

/** The people who can be booked for a service: active, and doing it (nobody listed for a service means everyone). */
export function staffFor(settings: Pick<BookingSettings, "staff">, serviceId: string | undefined): StaffMember[] {
  return (settings.staff || []).filter((p) => p.active && (!p.serviceIds.length || (!!serviceId && p.serviceIds.includes(serviceId))));
}

/** Does the shop book by person? Only when someone is listed and active. */
export const booksByPerson = (settings: Pick<BookingSettings, "staff">): boolean => (settings.staff || []).some((p) => p.active);

/** Whether a booking of `service` starting at `start` can't be taken: something overlaps it, or the class is full. */
export function clashes(start: number, service: Bookable, busy: readonly Busy[], staffId = ""): boolean {
  return placesLeft(start, service, busy, staffId) === 0;
}

/** The last day customers may book, and the earliest moment, as of `nowMs`. */
export function bookingWindow(settings: BookingSettings, zone: string, nowMs: number): { earliest: number; lastDay: string } {
  return { earliest: nowMs + settings.minNoticeHours * 60 * MINUTE, lastDay: addDays(dayOf(nowMs, zone), settings.maxDaysAhead) };
}

/**
 * The start times (milliseconds) a customer can book on one shop day, earliest first: inside the day's opening hours,
 * whole service inside a window, at the step, after the notice, before the last day, clashing with nothing busy.
 */
export function freeTimes(args: {
  service: Bookable; settings: BookingSettings; busy: readonly Busy[]; day: string; zone: string; nowMs: number;
  /** Only this person's free times (a client who picked someone). Empty: anyone who does the service. */
  staffId?: string;
}): number[] {
  const { service, settings, day } = args;
  if (!booksByPerson(settings)) return freeTimesFor(args, hoursOnDay(settings, day), "");
  const people = staffFor(settings, service.id).filter((p) => !args.staffId || p.id === args.staffId);
  const all = new Set<number>();
  for (const p of people) {
    if (p.daysOff.includes(day)) continue;
    for (const ms of freeTimesFor(args, personHoursOn(settings, p, day), p.id)) all.add(ms);
  }
  return [...all].sort((a, b) => a - b);
}

/** One calendar's free times on a day: the shop's (no person) or one person's, with their working hours. */
export function freeTimesFor({ service, settings, busy: booked, day, zone, nowMs }: {
  service: Bookable; settings: BookingSettings; busy: readonly Busy[]; day: string; zone: string; nowMs: number;
}, windows: HoursWindow[], staffId: string): number[] {
  if (!isDay(day) || settings.daysOff.includes(day)) return [];
  // The daily limit (plan 4, 1.8): a day with that many bookings offers nothing more online.
  if (settings.dailyCap && bookingsOnDay(booked, day, zone) >= settings.dailyCap) return [];
  // The owner's blocked time is busy like a booking: the whole shop's for everyone, a person's for them.
  const busy = settings.blocks?.length ? [...booked, ...blockedBusy(settings.blocks, day, zone)] : booked;
  const { earliest, lastDay } = bookingWindow(settings, zone, nowMs);
  if (day < dayOf(nowMs, zone)) return [];
  const units = roomUnits(settings, service.roomId);
  const open = (start: number) => placesLeft(start, service, busy, staffId, units) > 0;
  // A course is signed up for at its first session only, however far ahead it starts and whatever the opening hours
  // say. (The server checks a place in every later session when it takes the sign-up.)
  if (isCourse(service)) {
    const first = courseStarts(service, zone)[0];
    return dayOf(first, zone) === day && first >= earliest && open(first) ? [first] : [];
  }
  if (day > lastDay) return [];
  const out: number[] = [];
  // A class with its own weekly times runs at those, whatever the opening hours say.
  if (isClass(service) && service.classTimes?.length) {
    for (const t of service.classTimes) {
      if (t.weekday !== weekdayOf(day)) continue;
      const start = zonedTime(day, t.time, zone);
      if (start >= earliest && open(start) && !out.includes(start)) out.push(start);
    }
    return out.sort((a, b) => a - b);
  }
  for (const w of windows) {
    const close = minutesOf(w.end);
    for (let m = minutesOf(w.start); m + service.minutes <= close; m += settings.step) {
      const start = zonedTime(day, `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, zone);
      if (start < earliest || !open(start)) continue;
      // A clock change can make two wall times one moment; offer it once.
      if (out[out.length - 1] !== start) out.push(start);
    }
  }
  return out;
}

/**
 * A class's own starts (milliseconds) on one shop day, earliest first: its weekly class times that fall on that weekday,
 * whether or not anyone has booked and however full it is. Nothing for a service that isn't a class, or a class with no
 * weekly times (it runs at any free time in the opening hours). Days off and notice are the caller's to apply.
 */
export function classStartsOn(day: string, service: Pick<BookingService, "places" | "classTimes">, zone: string): number[] {
  if (!isDay(day) || !isClass(service)) return [];
  const out: number[] = [];
  for (const t of service.classTimes || []) {
    if (t.weekday !== weekdayOf(day)) continue;
    const start = zonedTime(day, t.time, zone);
    // A clock change can make two wall times one moment; list it once.
    if (!out.includes(start)) out.push(start);
  }
  return out.sort((x, y) => x - y);
}

/**
 * Who takes a booking of `service` at `start`: the person asked for when they are free, else (anyone) someone already
 * running that class then, else whoever has the fewest bookings that day, then the list's order. "" when the shop books
 * as one calendar and the time is free; null when nobody can take it (the server's check before it takes a booking).
 */
export function whoIsFree(args: { service: Bookable; settings: BookingSettings; busy: readonly Busy[]; start: number; zone: string; nowMs: number; staffId?: string }): string | null {
  const { service, settings, busy, start, zone } = args;
  if (!Number.isFinite(start)) return null;
  const day = dayOf(start, zone);
  if (!booksByPerson(settings)) return freeTimesFor({ ...args, day }, hoursOnDay(settings, day), "").includes(start) ? "" : null;
  const people = staffFor(settings, service.id).filter((p) => (!args.staffId || p.id === args.staffId) && !p.daysOff.includes(day)
    && freeTimesFor({ ...args, day }, personHoursOn(settings, p, day), p.id).includes(start));
  if (!people.length) return null;
  const teaching = isClass(service) ? people.find((p) => busy.some((b) => b.staffId === p.id && b.serviceId === service.id && b.start === start)) : undefined;
  if (teaching) return teaching.id;
  const load = (id: string) => busy.filter((b) => b.staffId === id && dayOf(b.start, zone) === day).length;
  return people.reduce((best, p) => (load(p.id) < load(best.id) ? p : best)).id;
}

// ── Several services in one visit (plan 4, 2.1) ─────────────────────────────────────────────────────────────────────

/** Services a client may add after the first, so one visit holds at most this many plus one. */
export const MAX_VISIT_PARTS = 3;

/** A service booked after the first in one visit, back to back, kept on the booking as `parts`. */
export type VisitPart = {
  serviceId: string; serviceName: string; minutes: number; gapAfter: number; priceMinor: number;
  staffId: string; staffName: string; roomId: string; roomName: string; start: string; end: string;
};

/** A visit's services in words: "Cut + Colour" (the one service's name for an ordinary booking). */
export const visitName = (b: { serviceName?: string; parts?: readonly { serviceName?: string }[] | null }): string =>
  [b.serviceName, ...(Array.isArray(b.parts) ? b.parts.map((p) => p?.serviceName) : [])].filter((n): n is string => typeof n === "string" && !!n).join(" + ");

/** Each service of a visit in turn, with who takes it and when (one entry for an ordinary booking). */
export function visitPlan(b: { serviceName?: string; staffName?: string; start?: string; end?: string; parts?: readonly Partial<VisitPart>[] | null }): { serviceName: string; staffName: string; start: string; end: string }[] {
  const parts = Array.isArray(b.parts) ? b.parts : [];
  const first = { serviceName: b.serviceName || "", staffName: b.staffName || "", start: b.start || "", end: parts.length ? parts[0].start || "" : b.end || "" };
  return [first, ...parts.map((p) => ({ serviceName: p.serviceName || "", staffName: p.staffName || "", start: p.start || "", end: p.end || "" }))];
}

/** Whether a service can be one of several in a visit: one client at a time, not a class or course. */
export const joinsVisit = (s: Partial<Pick<BookingService, "places" | "courseDates">> | null | undefined): boolean => !!s && !isClass(s) && !isCourse(s);

type Priced = Pick<BookingService, "minutes" | "gapAfter" | "priceMinor" | "payment"> & Partial<Pick<BookingService, "depositMinor" | "depositPercent" | "chargeTax" | "introPriceMinor" | "gapBefore">>;

/**
 * The visit as one service for the money rules: the whole price, and a way to pay made from each part's own (what the
 * card takes now is the sum of each part's ask: its full price, its deposit, or nothing at the visit). Only the first
 * keeps its time before and only the last its tidy-up time, so the first carries no rest here. No first-visit price.
 * `taxedMinor`: the part of the price from services that charge tax.
 */
export function visitService<T extends Priced>(first: T, more: readonly Priced[]): T & { taxedMinor: number } {
  const all = [first, ...more];
  const priceMinor = all.reduce((n, s) => n + Math.max(0, Math.round(Number(s.priceMinor) || 0)), 0);
  const askMinor = all.reduce((n, s) => n + depositOf(s), 0);
  const taxedMinor = all.reduce((n, s) => n + (s.chargeTax ? Math.max(0, Math.round(Number(s.priceMinor) || 0)) : 0), 0);
  const payment: BookingService["payment"] = all.every((s) => s.payment === "free") ? "free" : askMinor <= 0 ? "atShop" : askMinor >= priceMinor ? "full" : "deposit";
  return {
    ...first, priceMinor, payment, depositMinor: payment === "deposit" ? askMinor : 0, depositPercent: 0, introPriceMinor: 0,
    chargeTax: taxedMinor > 0, taxedMinor, ...(more.length ? { gapAfter: 0 } : {}),
  };
}

/** Where each service of a visit sits: back to back from `start`; only the last keeps its tidy-up time. */
export function visitTimeline(start: number, services: readonly Pick<BookingService, "minutes" | "gapAfter">[]): { start: number; end: number; blockEnd: number }[] {
  let at = start;
  return services.map((s, i) => {
    const from = at;
    at += s.minutes * MINUTE;
    return { start: from, end: at, blockEnd: at + (i === services.length - 1 ? (s.gapAfter || 0) * MINUTE : 0) };
  });
}

/**
 * Whether `service` can start at `start` for `staffId` (or anyone free: "" or the person's id; null when nobody), at any
 * minute rather than on the booking step: a later service of a visit starts when the one before ends. Same rules as a
 * free time otherwise: opening or the person's hours, days off, blocked time, notice, the last day, nothing busy. A
 * visit is one booking, so the daily limit was already counted at its first service.
 */
export function fitsAt(args: { service: Bookable; settings: BookingSettings; busy: readonly Busy[]; start: number; zone: string; nowMs: number; staffId?: string }): string | null {
  const { service, settings, start, zone, nowMs } = args;
  if (!Number.isFinite(start) || !joinsVisit(service)) return null;
  const day = dayOf(start, zone);
  const { earliest, lastDay } = bookingWindow(settings, zone, nowMs);
  if (settings.daysOff.includes(day) || start < earliest || day > lastDay) return null;
  const busy = settings.blocks?.length ? [...args.busy, ...blockedBusy(settings.blocks, day, zone)] : args.busy;
  const units = roomUnits(settings, service.roomId);
  const end = start + service.minutes * MINUTE;
  const inside = (windows: HoursWindow[]) => windows.some((w) => start >= zonedTime(day, w.start, zone) && end <= zonedTime(day, w.end, zone));
  if (!booksByPerson(settings)) return inside(hoursOnDay(settings, day)) && placesLeft(start, service, busy, "", units) > 0 ? "" : null;
  const people = staffFor(settings, service.id).filter((p) => (!args.staffId || p.id === args.staffId) && !p.daysOff.includes(day)
    && inside(personHoursOn(settings, p, day)) && placesLeft(start, service, busy, p.id, units) > 0);
  if (!people.length) return null;
  const load = (id: string) => busy.filter((b) => b.staffId === id && dayOf(b.start, zone) === day).length;
  return people.reduce((best, p) => (load(p.id) < load(best.id) ? p : best)).id;
}

/**
 * Who takes each service of a visit starting at `start` (one id per service, "" when the shop books as one calendar),
 * or null when the whole visit doesn't fit. `staffIds[i]` is the person the client picked for service i ("" for anyone
 * free); anyone free keeps the person before when they can, so a client isn't passed between chairs for nothing.
 */
export function visitStaff(args: { services: readonly Bookable[]; staffIds?: readonly string[]; settings: BookingSettings; busy: readonly Busy[]; start: number; zone: string; nowMs: number }): string[] | null {
  const { services, settings, zone, nowMs } = args;
  if (!services.length) return null;
  const times = visitTimeline(args.start, services);
  const busy: Busy[] = [...args.busy];
  const out: string[] = [];
  for (let i = 0; i < services.length; i++) {
    const service = { ...services[i], gapAfter: i === services.length - 1 ? services[i].gapAfter : 0, ...(i ? { gapBefore: 0 } : {}) };
    const picked = args.staffIds?.[i] || "";
    const at = times[i].start;
    const who = i === 0
      ? whoIsFree({ service, settings, busy, start: at, zone, nowMs, staffId: picked })
      : (!picked && out[i - 1] ? fitsAt({ service, settings, busy, start: at, zone, nowMs, staffId: out[i - 1] }) : null) ?? fitsAt({ service, settings, busy, start: at, zone, nowMs, staffId: picked });
    if (who === null) return null;
    out.push(who);
    busy.push({ start: at, end: times[i].blockEnd, serviceId: service.id, ...(who ? { staffId: who } : {}), ...(service.roomId ? { roomId: service.roomId } : {}) });
  }
  return out;
}

/** The start times on one day when the whole visit fits, earliest first (the first service's free times, then the rest). */
export function visitFreeTimes(args: { services: readonly Bookable[]; staffIds?: readonly string[]; settings: BookingSettings; busy: readonly Busy[]; day: string; zone: string; nowMs: number }): number[] {
  const [first, ...more] = args.services;
  if (!first) return [];
  const lead = more.length ? { ...first, gapAfter: 0 } : first;
  const starts = freeTimes({ service: lead, settings: args.settings, busy: args.busy, day: args.day, zone: args.zone, nowMs: args.nowMs, staffId: args.staffIds?.[0] || "" });
  if (!more.length) return starts;
  // The whole visit must also end inside the day's hours, which each later service's own check sees.
  return starts.filter((start) => visitStaff({ ...args, start }) !== null);
}

/** A class's places left at `start` for whoever could run it (the most any one person has), or the one person asked for. */
export function classPlacesLeft(start: number, service: Bookable, settings: Pick<BookingSettings, "staff"> & { rooms?: readonly BookingRoom[] }, busy: readonly Busy[], staffId = ""): number {
  const units = roomUnits(settings, service.roomId);
  if (!booksByPerson(settings)) return placesLeft(start, service, busy, "", units);
  const people = staffFor(settings, service.id).filter((p) => !staffId || p.id === staffId);
  return people.reduce((most, p) => Math.max(most, placesLeft(start, service, busy, p.id, units)), 0);
}

/** The person to keep when a booking moves: theirs while they still do the service, else "" (anyone free). */
export function keptPerson(settings: Pick<BookingSettings, "staff">, serviceId: string | undefined, staffId: unknown): string {
  return typeof staffId === "string" && staffId && staffFor(settings, serviceId).some((p) => p.id === staffId) ? staffId : "";
}

/** Settings for the owner booking someone in: any hour of any day, for anyone on the team (a favour for a regular). */
export function ownerBookingSettings(settings: BookingSettings): BookingSettings {
  const allDay = Array.from({ length: 7 }, () => [{ start: "00:00", end: "23:59" }]);
  // Blocked time keeps clients out, never the owner: they can still put a booking there by hand.
  return { ...settings, minNoticeHours: 0, maxDaysAhead: 366, hours: allDay, daysOff: [], step: 5, blocks: [], specialHours: [], dailyCap: 0,
    staff: (settings.staff || []).map((p) => ({ ...p, ownHours: false, hours: allDay, daysOff: [], specialHours: [] })) };
}

/** Whether `start` is free for a booking (someone can take it, or the shop's one calendar is free there). */
export function isFreeTime(args: { service: Bookable; settings: BookingSettings; busy: readonly Busy[]; start: number; zone: string; nowMs: number; staffId?: string }): boolean {
  return whoIsFree(args) !== null;
}

/** Whether the customer may still cancel or move online: up to `cancelHours` before it starts. */
export function customerCanChange(startMs: number, settings: Pick<BookingSettings, "cancelHours">, nowMs: number): boolean {
  return nowMs <= startMs - settings.cancelHours * 60 * MINUTE;
}

// ── Calendars ───────────────────────────────────────────────────────────────────────────────────────────────────────

const icsTime = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** A calendar file (.ics) for one booking, which every calendar app opens. */
export function bookingIcs({ id, title, start, end, location = "", details = "", nowMs = Date.now() }: {
  id: string; title: string; start: number; end: number; location?: string; details?: string; nowMs?: number;
}): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Colophon//Bookings//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    ...icsEvent({ id, title, start, end, location, details }, nowMs),
    "END:VCALENDAR", "",
  ].join("\r\n");
}

type IcsEventInput = { id: string; title: string; start: number; end: number; location?: string; details?: string };

function icsEvent({ id, title, start, end, location = "", details = "" }: IcsEventInput, nowMs: number): string[] {
  return [
    "BEGIN:VEVENT", `UID:${id}@bookings`, `DTSTAMP:${icsTime(nowMs)}`, `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(title)}`, ...(location ? [`LOCATION:${icsText(location)}`] : []), ...(details ? [`DESCRIPTION:${icsText(details)}`] : []),
    "END:VEVENT",
  ];
}

/**
 * The owner's calendar feed: every booking as one calendar that Google or Apple Calendar subscribes to and refreshes
 * by itself. `name` is what the calendar is called in their app.
 */
export function bookingsFeedIcs(name: string, events: readonly IcsEventInput[], nowMs = Date.now()): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Colophon//Bookings//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...events.flatMap((e) => icsEvent(e, nowMs)),
    "END:VCALENDAR", "",
  ].join("\r\n");
}

/** A link that opens Google Calendar with the booking filled in. */
export function googleCalendarLink({ title, start, end, location = "", details = "" }: { title: string; start: number; end: number; location?: string; details?: string }): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${icsTime(start)}/${icsTime(end)}`, ...(location ? { location } : {}), ...(details ? { details } : {}) });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

// ── Packs of visits (16 November 2026) ──────────────────────────────────────────────────────────────────────────

export const MAX_PACK_VISITS = 50;
export const MAX_PACK_DAYS = 730;
/** Does this service sell a pack of visits? */
export const offersPack = (s: { packVisits?: number; packPriceMinor?: number } | null | undefined): boolean =>
  (Number(s?.packVisits) || 0) >= 2 && (Number(s?.packPriceMinor) || 0) >= MIN_CARD_MINOR;

/** A bought pack as the server keeps it (`bookingPacks/{id}`). Each booking made with it is one use. */
export type BookingPack = {
  serviceId?: string;
  /** A class pass: it books any weekly class (not a course), not only the class it was bought from. */
  anyClass?: boolean;
  visits?: number;
  uses?: { bookingId: string; at?: string; returned?: boolean }[];
  /** "held" while its card page is open, "active" once paid, "closed" when refunded or ended by the shop. */
  status?: string;
  /** The last shop day it can be booked for, or null when it never runs out. */
  expiresOn?: string | null;
};
/** The visits booked with a pack and not given back. */
export const packUsed = (p: BookingPack): number => (p.uses || []).filter((u) => !u.returned).length;
/** The visits still to book. */
export const packLeft = (p: BookingPack): number => Math.max(0, (Number(p.visits) || 0) - packUsed(p));
/** The last shop day a pack bought on `day` can be booked for: `days` later, or null when it never runs out. */
export const packEndsOn = (day: string, days: number): string | null => (days > 0 ? addDays(day, days) : null);

export type PackProblem = "not_found" | "not_paid" | "closed" | "other_service" | "expired" | "used_up";
/** The customer's words for each reason a pack can't book this visit. */
export const PACK_MESSAGES: Record<PackProblem, string> = {
  not_found: "We couldn't find that pack. Check the code in your email.",
  not_paid: "This pack isn't paid for yet.",
  closed: "This pack has been closed. Please contact the shop.",
  other_service: "This pack is for another service.",
  expired: "This pack has run out of time.",
  used_up: "Every visit in this pack has been booked.",
};
/**
 * Why `pack` can't book a visit to `serviceId` on shop day `day` (the visit's own day), or null when it can. A pack
 * running out only stops visits after its last day; a visit booked before then keeps its place.
 */
export function packProblem(pack: BookingPack | null | undefined, serviceId: string, day: string, weeklyClass = false): PackProblem | null {
  if (!pack) return "not_found";
  if (pack.status === "held") return "not_paid";
  if (pack.status !== "active") return "closed";
  // A class pass books any weekly class (`weeklyClass`: the service booked is a class and not a course).
  if (pack.serviceId !== serviceId && !(pack.anyClass && weeklyClass)) return "other_service";
  if (pack.expiresOn && day > pack.expiresOn) return "expired";
  if (packLeft(pack) <= 0) return "used_up";
  return null;
}

// ── Pickup times ────────────────────────────────────────────────────────────────────────────────────────────────────

export type PickupSettings = Pick<BookingSettings, "hours" | "daysOff" | "pickupSlotMinutes" | "pickupPerSlot" | "pickupReadyHours"> & Pick<Partial<BookingSettings>, "specialHours">;

/** Why a pickup time can't be taken: closed then, too soon to pack, already full, or further ahead than shown. */
export type PickupProblem = "closed" | "too_soon" | "full" | "too_far";

const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Every pickup slot start on one shop day inside its opening hours (a slot must end by closing), ignoring notice and taken. */
function slotsOn(settings: PickupSettings, day: string, zone: string): number[] {
  if (!isDay(day) || settings.daysOff.includes(day)) return [];
  const out: number[] = [];
  for (const w of hoursOnDay(settings, day)) {
    const close = minutesOf(w.end);
    for (let m = minutesOf(w.start); m + settings.pickupSlotMinutes <= close; m += settings.pickupSlotMinutes) {
      const start = zonedTime(day, hhmm(m), zone);
      if (out[out.length - 1] !== start) out.push(start);
    }
  }
  return out;
}

/**
 * The pickup times a shopper may choose, by shop day (YYYY-MM-DD → slot starts in milliseconds, earliest first), over
 * the next PICKUP_DAYS_AHEAD days: inside opening hours, at least `pickupReadyHours` from now, and not yet full
 * (`taken` counts orders per slot start). Days with no time left are left out.
 */
export function pickupSlots({ settings, zone, nowMs, taken = {}, days = PICKUP_DAYS_AHEAD }: {
  settings: PickupSettings; zone: string; nowMs: number; taken?: Record<string, number>; days?: number;
}): Record<string, number[]> {
  const earliest = nowMs + settings.pickupReadyHours * 60 * MINUTE;
  const first = dayOf(nowMs, zone);
  const out: Record<string, number[]> = {};
  for (let i = 0; i < days; i++) {
    const day = addDays(first, i);
    const free = slotsOn(settings, day, zone).filter((start) => start >= earliest && (taken[String(start)] || 0) < settings.pickupPerSlot);
    if (free.length) out[day] = free;
  }
  return out;
}

/** The server's check before it takes an order with a pickup time: null when the time is still free. */
export function pickupTimeProblem({ settings, zone, nowMs, start, taken = 0 }: {
  settings: PickupSettings; zone: string; nowMs: number; start: number; taken?: number;
}): PickupProblem | null {
  if (!Number.isFinite(start)) return "closed";
  const day = dayOf(start, zone);
  if (!slotsOn(settings, day, zone).includes(start)) return "closed";
  if (start < nowMs + settings.pickupReadyHours * 60 * MINUTE) return "too_soon";
  if (day > addDays(dayOf(nowMs, zone), PICKUP_DAYS_AHEAD - 1)) return "too_far";
  if (taken >= settings.pickupPerSlot) return "full";
  return null;
}

export const PICKUP_MESSAGES: Record<PickupProblem, string> = {
  closed: "The shop isn't open for pickup at that time. Please choose another.",
  too_soon: "That pickup time is too soon for the shop to have your order ready. Please choose a later one.",
  full: "That pickup time has just filled up. Please choose another.",
  too_far: "Pickup times can only be chosen up to two weeks ahead. Please choose an earlier one.",
};

// ── Check-in codes (17 November 2026) ──────────────────────────────────────────────────────────────────────────────
// Each confirmed booking gets a short code (in its emails and on the customer's booking page, also as a QR code). The
// shop types or scans it at the Fair till or Take a payment to mark the person as arrived. Letters and digits that can't
// be mistaken for each other (no 0/O, 1/I).

export const CHECK_IN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A check-in code as typed, scanned or read aloud ("k7qm 2xpa", "K7QM-2XPA"): "K7QM-2XPA", or "" when it isn't one. */
export function cleanCheckInCode(raw: unknown): string {
  const text = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (text.length !== 8 || [...text].some((ch) => !CHECK_IN_ALPHABET.includes(ch))) return "";
  return `${text.slice(0, 4)}-${text.slice(4)}`;
}

/** A new code from eight random numbers (0 to 255 each), so both sides can make one with their own randomness. */
export function checkInCodeFrom(bytes: ArrayLike<number>): string {
  let text = "";
  for (let i = 0; i < 8; i++) text += CHECK_IN_ALPHABET[(bytes[i] ?? 0) % CHECK_IN_ALPHABET.length];
  return `${text.slice(0, 4)}-${text.slice(4)}`;
}

// ── Per-client booking controls (Bookings Plan 5, Phase 3) ──────────────────────────────────────────────────────────

export type ClientBookingRule = {
  email: string;
  requireCard: boolean;
  blockOnline: boolean;
  note: string;
  updatedAt: string;
};

/** Normalizes a stored or submitted per-client booking rule. */
export function cleanClientRule(raw: unknown, email: string): ClientBookingRule {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    email: String(email || r.email || "").trim().toLowerCase(),
    requireCard: r.requireCard === true,
    blockOnline: r.blockOnline === true,
    note: typeof r.note === "string" ? r.note.trim().slice(0, 300) : "",
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : "",
  };
}

/**
 * Applies a client's `requireCard` rule to a service: when enabled on a priced service not already paid in full,
 * forces `holdCard: true` with a default late fee up to $25 if none was set on the service.
 */
export function effectivePaymentForClient<T extends Pick<BookingService, "payment" | "holdCard" | "priceMinor" | "lateFeeMinor">>(
  service: T,
  rule?: Partial<ClientBookingRule> | null,
): T {
  if (rule?.requireCard !== true || service.payment === "full" || service.payment === "free") return service;
  return {
    ...service,
    holdCard: true,
    lateFeeMinor: service.lateFeeMinor > 0 ? service.lateFeeMinor : Math.min(service.priceMinor, 2500),
  };
}

// ── Group / party bookings & structured data (Bookings Plan 5, Phase 4) ──────────────────────────────────────────────

export const MAX_GROUP_GUESTS = 6;

/**
 * Returns start timestamps on `day` that can accommodate `guests` people:
 * - For `guests <= 1`: delegates to `freeTimes`.
 * - For `guests >= 2`: keeps starts where either `guests` distinct active staff members are simultaneously free
 *   (when `staffId` is empty and team booking is enabled), OR `guests` consecutive slots are free back-to-back.
 */
export function groupStarts(args: {
  service: Bookable;
  settings: BookingSettings;
  busy: readonly Busy[];
  day: string;
  zone: string;
  nowMs: number;
  guests: number;
  staffId?: string;
}): number[] {
  const guests = Math.max(1, Math.min(MAX_GROUP_GUESTS, Math.round(args.guests || 1)));
  const starts = freeTimes(args);
  if (guests <= 1) return starts;

  const { service, settings, busy, day, zone, nowMs, staffId = "" } = args;
  const stepMs = (service.minutes + (service.gapAfter || 0)) * MINUTE;
  const startSet = new Set(starts);
  const team = !staffId && booksByPerson(settings) ? staffFor(settings, service.id).filter((p) => !p.daysOff.includes(day)) : [];

  return starts.filter((start) => {
    if (team.length >= guests) {
      let freeCount = 0;
      for (const p of team) {
        if (freeTimesFor({ service, settings, busy, day, zone, nowMs }, personHoursOn(settings, p, day), p.id).includes(start)) {
          freeCount++;
          if (freeCount >= guests) return true;
        }
      }
    }
    for (let i = 1; i < guests; i++) {
      if (!startSet.has(start + i * stepMs)) return false;
    }
    return true;
  });
}

/** Builds schema.org LocalBusiness + ReserveAction JSON-LD for the public booking page. */
export function bookingReserveJsonLd({
  shopName,
  url,
  services,
  currency,
}: {
  shopName: string;
  url: string;
  services: readonly { name: string; description?: string; priceMinor: number; payment?: string; url?: string }[];
  currency: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: shopName || "Shop",
    url,
    potentialAction: {
      "@type": "ReserveAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: url,
        actionPlatform: [
          "http://schema.org/DesktopWebPlatform",
          "http://schema.org/MobileWebPlatform",
        ],
      },
      result: {
        "@type": "Reservation",
        name: `Appointment at ${shopName || "our shop"}`,
      },
    },
    ...(services.length ? {
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Services",
        itemListElement: services.slice(0, 20).map((s) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: s.name,
            ...(s.description ? { description: s.description } : {}),
            ...(s.url ? { url: s.url } : {}),
          },
          ...(s.payment !== "free" && s.priceMinor > 0 ? { price: (s.priceMinor / 100).toFixed(2), priceCurrency: currency || "CAD" } : {}),
        })),
      },
    } : {}),
  };
}

// ── Multiple locations (Bookings Plan 5, Phase 6) ───────────────────────────────────────────────────────────────────

/** Cleans up to MAX_LOCATIONS booking locations. */
export function cleanLocations(raw: unknown): BookingLocation[] {
  const taken = new Set<string>();
  const out: BookingLocation[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const l = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const name = text(l.name, 80);
    if (!name || out.length >= MAX_LOCATIONS) continue;
    const address = text(l.address, 200);
    const phone = text(l.phone, 40);
    const hours = Array.isArray(l.hours) ? cleanHours(l.hours, DEFAULT_BOOKING_SETTINGS.hours) : undefined;
    const daysOff = Array.isArray(l.daysOff) ? cleanDaysOff(l.daysOff) : undefined;
    out.push({
      id: ownId(l.id, "loc", taken, out.length),
      name,
      address,
      ...(phone ? { phone } : {}),
      active: l.active !== false,
      ...(hours ? { hours } : {}),
      ...(daysOff?.length ? { daysOff } : {}),
    });
  }
  return out;
}

/** Active booking locations configured on `settings`. */
export function activeLocations(settings: Pick<BookingSettings, "locations">): BookingLocation[] {
  return (settings.locations || []).filter((l) => l.active);
}

/** Whether `service` is offered at `locationId` (empty `locationId` or empty `service.locationIds` means available everywhere). */
export function serviceAtLocation(service: Pick<BookingService, "locationIds">, locationId?: string): boolean {
  if (!locationId || !service.locationIds?.length) return true;
  return service.locationIds.includes(locationId);
}

/**
 * Returns a derived `BookingSettings` scoped to `locationId` (merging location-specific hours/daysOff
 * and filtering staff/rooms assigned to other locations). Returns `settings` unchanged when `!locationId`.
 */
export function settingsForLocation(settings: BookingSettings, locationId?: string): BookingSettings {
  if (!locationId) return settings;
  const loc = activeLocations(settings).find((l) => l.id === locationId);
  if (!loc) return settings;
  return {
    ...settings,
    hours: loc.hours || settings.hours,
    daysOff: loc.daysOff?.length ? [...new Set([...settings.daysOff, ...loc.daysOff])] : settings.daysOff,
    staff: settings.staff.filter((p) => !p.locationIds?.length || p.locationIds.includes(locationId)),
    rooms: settings.rooms.filter((r) => !r.locationId || r.locationId === locationId),
  };
}

/** Sanitizes the Link-in-bio (/links) settings saved by the shop owner. */
export function cleanLinksConfig(raw: unknown): BookingLinksConfig {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const bio = typeof r.bio === "string" ? r.bio.trim().slice(0, 200) : "";
  const featuredServiceIds = [...new Set(
    (Array.isArray(r.featuredServiceIds) ? r.featuredServiceIds : [])
      .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      .map((id) => id.trim()),
  )].slice(0, 12);
  const customLinks: BioCustomLink[] = [];
  for (const item of Array.isArray(r.customLinks) ? r.customLinks : []) {
    if (customLinks.length >= MAX_BIO_CUSTOM_LINKS) break;
    const obj = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const label = typeof obj.label === "string" ? obj.label.trim().slice(0, 60) : "";
    const url = typeof obj.url === "string" ? obj.url.trim().slice(0, 400) : "";
    if (!label || !(url.startsWith("https://") || url.startsWith("/"))) continue;
    customLinks.push({ label, url });
  }
  return {
    ...(bio ? { bio } : {}),
    ...(featuredServiceIds.length ? { featuredServiceIds } : {}),
    showShop: r.showShop !== false,
    showGiftCards: r.showGiftCards !== false,
    showMemberships: r.showMemberships !== false,
    showHours: r.showHours !== false,
    ...(customLinks.length ? { customLinks } : {}),
  };
}

export type ChannelRoiRow = {
  channel: string;
  label: string;
  visits: number;
  bookings: number;
  conversionPercent: number;
  revenueMinor: number;
  avgTicketMinor: number;
};

/** Combines privacy-first monthly visit counts with online bookings into per-channel ROI metrics. */
export function channelRoiRows(
  visitsByChannel: Record<string, number>,
  bookings: ReadonlyArray<{ cameFrom?: string; source?: string; walkIn?: boolean; status?: string; priceMinor?: number }>,
): ChannelRoiRow[] {
  const map = new Map<string, { visits: number; bookings: number; revenueMinor: number }>();
  const ensure = (ch: string) => {
    let cur = map.get(ch);
    if (!cur) { cur = { visits: 0, bookings: 0, revenueMinor: 0 }; map.set(ch, cur); }
    return cur;
  };
  for (const [rawKey, count] of Object.entries(visitsByChannel || {})) {
    const ch = bookingChannel(rawKey) || "website";
    const n = Number.isFinite(Number(count)) ? Math.max(0, Math.round(Number(count))) : 0;
    if (n > 0) ensure(ch).visits += n;
  }
  for (const b of bookings) {
    if (b.walkIn || b.source === "admin" || b.source === "desk") continue;
    if (b.status === "cancelled" || b.status === "declined") continue;
    const ch = bookingChannel(b.cameFrom) || "website";
    const row = ensure(ch);
    row.bookings += 1;
    row.revenueMinor += Math.max(0, Math.round(Number(b.priceMinor) || 0));
  }
  const rows: ChannelRoiRow[] = [];
  for (const [channel, { visits, bookings: count, revenueMinor }] of map.entries()) {
    const label = channel === "website" ? "Website" : CHANNEL_NAMES[channel as BookingChannel] || channel;
    const conversionPercent = visits > 0 ? Math.min(100, Math.round((count / visits) * 100)) : 0;
    const avgTicketMinor = count > 0 ? Math.round(revenueMinor / count) : 0;
    rows.push({ channel, label, visits, bookings: count, conversionPercent, revenueMinor, avgTicketMinor });
  }
  return rows.sort((a, b) => (b.revenueMinor - a.revenueMinor) || (b.bookings - a.bookings) || (b.visits - a.visits));
}
