// The Book a time page inside Studio's preview: sample services, times and one sample booking, so an owner can
// design every step (and the "You're booked" page) before taking a single booking, and whether or not bookings are
// switched on. Only a real Studio preview gets these (the address says preview=true AND Studio's snapshot is on the
// window, like draft books in useSiteData); a shopper who types ?preview=true still talks to the server. Nothing is
// saved and no email is sent.
import { addDays, dayOf, weekAhead, weekdayOf, zonedTime } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { fitRun, lengthLabel, takesDeposit, upFrontMinor, withCode, type RunVisit, type BookingCode, type BookingInfo, type BookingPackView, type BookingServiceView, type BookingView, type VisitReview } from "./bookTimeRules";
import { latestPreview, subscribePreview } from "./previewTab";

export const SAMPLE_BOOKING_ID = "sample-booking";
export const SAMPLE_BOOKING_KEY = "0".repeat(48);

export const isBookingPreview = () => typeof window !== "undefined"
  && (isShopDemo() || new URLSearchParams(window.location.search).get("preview") === "true") && Boolean((window as any).__studioPreviewState);

export const SAMPLE_SERVICES: BookingServiceView[] = [
  { id: "sample-visit", name: "Studio visit", description: "Sample service. Yours show here once you add them under Bookings.", minutes: 30, priceMinor: 0, payment: "free", location: "The studio", holdCard: true, lateFeeMinor: 1500, group: "Visits",
    // Offered in two lengths (plan 4, 2.2). Not on the one-to-one session: its sample person has her own length there.
    lengths: [{ id: "l1", name: "", minutes: 30, priceMinor: 0 }, { id: "l2", name: "", minutes: 45, priceMinor: 0 }] },
  { id: "sample-session", name: "One-to-one session", description: "An hour together, paid by card when booked.", minutes: 60, priceMinor: 4500, payment: "full", location: "The studio", group: "Visits",
    packVisits: 5, packPriceMinor: 18000, packDays: 365,
    extras: [{ id: "x1", name: "Longer session", minutes: 30, priceMinor: 2000 }, { id: "x2", name: "Printed notes", minutes: 0, priceMinor: 500 }],
    questions: [{ id: "q1", label: "What would you like to work on?", long: true, required: true }, { id: "q2", label: "How did you hear about us?", long: false, required: false }] },
  { id: "sample-class", name: "Saturday workshop", description: "A group class with a set number of places.", minutes: 120, priceMinor: 6000, payment: "deposit", depositMinor: 2000, location: "The studio", places: 8, group: "Classes" },
  { id: "sample-call", name: "Quick call", description: "Fifteen minutes on a video call.", minutes: 15, priceMinor: 0, payment: "free", location: "", repeats: true, online: true },
  { id: "sample-review", name: "Portfolio review", description: "The shop answers each request before it's booked.", minutes: 45, priceMinor: 0, payment: "free", location: "The studio", approval: true },
  { id: "sample-home", name: "Home visit", description: "We come to you, in the postal codes we travel to.", minutes: 60, priceMinor: 0, payment: "free", location: "", atClient: true, areas: ["V6B", "V5K"] },
];
/**
 * A starter's own price list and team (plan "Starters on par", step 2): the demo shops put the booking starter's services
 * on the preview snapshot (`starterServices`, `starterTeam`), so Salon and Workshop show their own brand's list, not the
 * general samples. Anything else previews the general samples.
 */
function previewState(): any {
  return typeof window === "undefined" ? null : (window as any).__studioPreviewState || null;
}
/** What the designer sends along (admin/studio/designerBookings.ts): the shop's own services, or samples from its trade. */
export type PreviewBookings = Pick<BookingInfo, "services" | "staff" | "hours" | "reviews" | "cancelHours"> & {
  /** Nothing is filled in with samples: an empty list stays empty. `off`: the shop isn't taking bookings, as shoppers would find it. */
  exact?: boolean; off?: boolean; /** It never has: shoppers see "Booking opens soon" (openingDay.ts). */ unopened?: boolean;
};
export function previewBookings(state: any = previewState()): PreviewBookings | null {
  const sent = state?.settings?.previewBookings;
  return sent && typeof sent === "object" ? sent : null;
}
export type PreviewFeatureKey = "previewEvents" | "previewClasses" | "previewGiving" | "previewMemberships" | "previewRentals" | "previewSets";
export function previewFeatureData<T = any>(
  key: PreviewFeatureKey,
  state: any = previewState(),
): T | null {
  const sent = state?.settings?.[key];
  return sent && typeof sent === "object" ? (sent as T) : null;
}
export function subscribePreviewFeature(key: PreviewFeatureKey, onChange: () => void): () => void {
  if (!isBookingPreview()) return () => {};
  let last = JSON.stringify(previewFeatureData(key, latestPreview()) ?? null);
  return subscribePreview((message) => {
    if (message.type !== "STUDIO_PREVIEW_STATE") return;
    const next = JSON.stringify(previewFeatureData(key, message) ?? null);
    if (next === last) return;
    last = next;
    onChange();
  });
}
export function isShopDemo() {
  return typeof window !== "undefined" && (window as any).__studioPreviewOnly === true
    && ["CAD", "USD"].includes(previewState()?.demoCurrency);
}

export const DEMO_CONTACT = { name: "Alex Martin", email: "alex@example.com", phone: "4165550142" };

function movedBooking(booking: BookingView, start: string): BookingView {
  const delta = Date.parse(start) - Date.parse(booking.start);
  const shift = (iso: string) => new Date(Date.parse(iso) + delta).toISOString();
  return { ...booking, start, end: shift(booking.end),
    visit: booking.visit?.map(part => ({ ...part, start: shift(part.start), end: shift(part.end) })) };
}

function services(): BookingServiceView[] {
  const sent = previewBookings(), own = previewState()?.starterServices ?? sent?.services;
  return Array.isArray(own) && (own.length || sent?.exact) ? own : SAMPLE_SERVICES;
}
export const SAMPLE_STAFF = [{ id: "ana", name: "Ana", bio: "Ten years at the bench. Ask her about paper.", serviceIds: [] as string[], days: [1, 2, 3, 4], rates: [{ serviceId: "sample-session", minutes: 75, priceMinor: 6000 }] }, { id: "ben", name: "Ben", bio: "Runs the Saturday classes.", serviceIds: ["sample-session", "sample-class"], days: [3, 4, 5, 6] }];
function staff() {
  const sent = previewBookings(), own = previewState()?.starterTeam ?? sent?.staff;
  return Array.isArray(own) && (own.length || sent?.exact) ? own : SAMPLE_STAFF;
}
/** The service a sample booking is for: the one asked for, else the second (a paid one-to-one), else the first. */
const serviceFor = (id: unknown) => services().find((s) => s.id === id) || services()[1] || services()[0];

/** Places left at the sample class's times, so "3 left", "Last place" and a full time (0) are on show. */
const CLASS_LEFT = [8, 3, 0, 1, 6];
const TIMES = ["10:00", "11:00", "13:30", "15:00", "18:00"];
/** Sample opening hours, Sunday first: weekdays 9 to 5 with a late Thursday, Saturday 10 to 4, closed Sunday. */
const SAMPLE_HOURS = [[], ...[1, 2, 3].map(() => [{ start: "09:00", end: "17:00" }]), [{ start: "09:00", end: "20:00" }], [{ start: "09:00", end: "17:00" }], [{ start: "10:00", end: "16:00" }]];

/** The sample booking as last changed in this preview (Change time and Cancel work on it). */
let sample: BookingView | null = null;
/** The sample standing appointment's visits, when the sample was booked as one (the first is the sample itself). */
let sampleRun: RunVisit[] = [];

/** A standing appointment's dates at the same shop-clock time: every one free in the preview. */
function sampleRunStarts(start: string, run: { everyWeeks: number; visits: number }, zone: string): string[] {
  const ms = Date.parse(start);
  const day = dayOf(ms, zone);
  const time = new Date(ms).toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return Array.from({ length: run.visits }, (_, n) => new Date(zonedTime(addDays(day, n * run.everyWeeks * 7), time, zone)).toISOString());
}

/** Any code typed in the preview takes 10% off a paid service, so the code box and its summary row can be designed. */
function sampleCode(service: BookingServiceView, code: unknown): BookingCode | null {
  const typed = typeof code === "string" ? code.trim().toUpperCase().slice(0, 40) : "";
  if (!typed || service.priceMinor <= 0) return null;
  const discountMinor = Math.round(service.priceMinor / 10);
  const priceMinor = service.priceMinor - discountMinor;
  return { code: typed, discountMinor, priceMinor, payNowMinor: upFrontMinor({ ...service, priceMinor }) };
}

/** Any gift card typed in the preview pays up to 25.00 of what is paid now, so the gift card box and its row can be designed. */
function sampleGift(service: BookingServiceView, giftCard: unknown): { last4: string; giftMinor: number; payNowMinor: number } | null {
  const typed = typeof giftCard === "string" ? giftCard.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  const upFront = upFrontMinor(service);
  if (typed.length < 4 || upFront <= 0) return null;
  const giftMinor = Math.min(upFront, 2500);
  return { last4: typed.slice(-4), giftMinor, payNowMinor: upFront - giftMinor };
}

function sampleBooking(zone: string, currency: string, nowMs: number, serviceId?: string, start?: string, code?: unknown, giftCard?: unknown): BookingView {
  const listed = serviceFor(serviceId);
  const applied = sampleCode(listed, code);
  const service = withCode(listed, applied);
  const deposit = takesDeposit(service);
  const gift = sampleGift(service, giftCard);
  const startMs = start ? Date.parse(start) : zonedTime(addDays(dayOf(nowMs, zone), 3), "11:00", zone);
  return {
    id: SAMPLE_BOOKING_ID, serviceId: service.id, serviceName: service.name, minutes: service.minutes, location: service.location,
    start: new Date(startMs).toISOString(), end: new Date(startMs + service.minutes * 60_000).toISOString(),
    status: "confirmed", payment: deposit ? "deposit" : service.priceMinor > 0 ? "card" : "free", paid: !deposit && service.priceMinor > 0, priceMinor: service.priceMinor, currency,
    ...(deposit ? { depositMinor: upFrontMinor(service), depositPaid: true, dueMinor: service.priceMinor - upFrontMinor(service), canPayRest: true, restPaidMinor: 0, tipPercents: [15, 18, 20], tipLimitMinor: 10_000 } : {}),
    name: "Sample Customer", email: "customer@example.com", refunded: false, canChange: true, cancelHours: 24, canEarlier: (listed.places || 1) <= 1 && !listed.courseStarts?.length, earlier: false,
    // The confirm request shows on the sample so it can be designed (a real one shows only when the shop asks).
    askConfirm: true, clientConfirmed: false,
    form: { id: "main", title: "Before your first visit", text: "Please tell us about anything that could affect your visit, like allergies or a recent treatment.", questions: [{ id: "allergies", label: "Any allergies?", long: false, required: false }] },
    formsLeft: 2,
    // The review box shows on the sample so it can be designed (a real one shows only after the visit).
    canReview: true,
    ...(service.holdCard ? { cardHold: true, cardLast4: "4242", lateFeeMinor: service.lateFeeMinor } : {}),
    ...(applied ? { discountCode: applied.code, discountMinor: applied.discountMinor } : {}),
    ...(gift ? { giftCardLast4: gift.last4, giftMinor: gift.giftMinor } : {}),
  };
}

/** Sample client reviews for the Client reviews section in Studio's preview. */
const SAMPLE_REVIEWS: VisitReview[] = [
  { authorName: "Maya L.", rating: 5, body: "Sample review. Approved reviews from your clients show here.", serviceName: "One-to-one session", date: "2026-11-10" },
  { authorName: "Tom O.", rating: 5, body: "Friendly, on time and really helpful. I've already booked my next visit.", serviceName: "Studio visit", date: "2026-11-02" },
  { authorName: "Priya S.", rating: 4, body: "A lovely afternoon and I learned a lot in a small group.", serviceName: "Saturday workshop", date: "2026-10-26", reply: "Thank you, Priya. See you at the next one!" },
];

export const SAMPLE_PACK_CODE = "SAMP-LEPA-CK42";

/** The sample pack's own page: two of five visits used, one coming up, a year to book the rest. */
function samplePack(nowMs: number, zone: string, currency: string): BookingPackView {
  const day = dayOf(nowMs, zone);
  return { last4: "CK42", serviceId: "sample-session", serviceName: "One-to-one session", visits: 5, left: 3, status: "active", expiresOn: addDays(day, 300),
    priceMinor: 18000, currency, coming: [new Date(zonedTime(addDays(day, 4), "11:00", zone)).toISOString()] };
}

/** What the server would answer, from sample data. */
export function previewAnswer(action: string, body: Record<string, any> = {}, currency = "CAD", nowMs = Date.now(), zone = shopTimeZone()): Record<string, any> {
  const demo = isShopDemo();
  if (demo) currency = previewState().demoCurrency;
  const today = dayOf(nowMs, zone);
  if (action === "bookingInfo") {
    const sent = previewBookings();
    if (sent?.off) return { on: false };
    return { on: true, zone, currency, cancelHours: sent?.cancelHours ?? 24, maxDaysAhead: 60, today, services: services(), codes: !demo, giftCards: !demo, texts: !demo, promoTexts: !demo, birthday: !demo, hours: sent?.hours ?? SAMPLE_HOURS, week: weekAhead({ hours: sent?.hours ?? SAMPLE_HOURS, daysOff: [] }, today), reviews: demo ? [] : sent?.reviews ?? SAMPLE_REVIEWS, staff: staff() } satisfies BookingInfo;
  }
  if (action === "bookingMemberBenefit") {
    return { ok: true, member: null };
  }
  if (action === "bookingNextAvailable") {
    const nextDay = addDays(today, weekdayOf(today) === 6 ? 2 : 1);
    return { on: true, found: true, day: nextDay, start: new Date(zonedTime(nextDay, TIMES[0], zone)).toISOString() };
  }
  if (action === "bookingNextAvailableBatch") {
    const nextDay = addDays(today, weekdayOf(today) === 6 ? 2 : 1);
    const list = services();
    const ids = Array.isArray(body.serviceIds) && body.serviceIds.length ? body.serviceIds : list.slice(0, 6).map((s) => s.id);
    const nextByService: Record<string, { day: string; start: string }> = {};
    const start = new Date(zonedTime(nextDay, TIMES[0], zone)).toISOString();
    for (const id of ids) {
      if (typeof id === "string") nextByService[id] = { day: nextDay, start };
    }
    return { on: true, nextByService, openingsToday: 3, weekSlots: list.slice(0, 4).map((s) => ({ day: nextDay, start, serviceName: s.name })) };
  }
  if (action === "bookingChannelHit") {
    return { ok: true };
  }
  if (action === "bookingTimes") {
    const from = typeof body.from === "string" ? body.from : today;
    const count = Math.min(14, Math.max(1, Number(body.days) || 7));
    const days: Record<string, string[]> = {};
    for (let i = 0; i < count; i++) {
      const day = addDays(from, i);
      // Sundays are closed and today is past, so the empty-day look is on show too.
      const hours = SAMPLE_HOURS[weekdayOf(day)][0];
      const minutes = serviceFor(body.serviceId).minutes;
      const times = demo && hours ? TIMES.filter(t => zonedTime(day, t, zone) + minutes * 60_000 <= zonedTime(day, hours.end, zone)) : TIMES;
      days[day] = !hours || day <= today ? [] : times.map((t) => new Date(zonedTime(day, t, zone)).toISOString());
    }
    const places = services().find((x) => x.id === body.serviceId)?.places || 0;
    if (places <= 1) return { on: true, days, fullDays: [] };
    const required = demo ? Math.max(1, Number(body.guests) || 1) : 1;
    const left: Record<string, number> = {};
    const full: Record<string, string[]> = {};
    for (const [day, list] of Object.entries(days)) {
      list.forEach((iso, i) => { left[iso] = Math.min(places, CLASS_LEFT[i % CLASS_LEFT.length]); });
      const gone = list.filter((iso) => left[iso] < required);
      if (gone.length) { full[day] = gone; days[day] = list.filter((iso) => left[iso] >= required); }
    }
    return { on: true, days, fullDays: [], places, left, full };
  }
  if (action === "bookingMine") {
    // The account's Your bookings card (2.10): one coming visit, one waiting for a yes, and two past ones.
    const at = (days: number, time: string, minutes: number) => {
      const start = zonedTime(addDays(today, days), time, zone);
      return { start: new Date(start).toISOString(), end: new Date(start + minutes * 60000).toISOString() };
    };
    return { on: true, zone, live: true,
      coming: [
        { id: "sample-mine-1", serviceId: "sample-session", serviceName: "One-to-one session", ...at(3, "11:00", 60), location: "The studio", staffName: "Ana", status: "confirmed" },
        { id: "sample-mine-2", serviceId: "sample-call", serviceName: "Quick call", ...at(9, "15:30", 15), status: "requested", online: true },
      ],
      past: [
        { id: "sample-mine-3", serviceId: "sample-class", serviceName: "Saturday workshop", ...at(-12, "10:00", 120), location: "The studio", staffName: "Ben", status: "confirmed" },
        { id: "sample-mine-4", serviceId: "sample-visit", serviceName: "Studio visit", ...at(-30, "14:00", 30), location: "The studio", status: "cancelled" },
      ] };
  }
  if (action === "bookingWait") return { ok: true };
  if (action === "bookingCode") {
    const applied = sampleCode(serviceFor(body.serviceId), body.code);
    if (!applied) throw Object.assign(new Error(), { code: "code" });
    return applied;
  }
  if (action === "bookingGiftCard") {
    const listed = serviceFor(body.serviceId);
    const gift = sampleGift(withCode(listed, sampleCode(listed, body.code)), body.giftCard);
    if (!gift) throw Object.assign(new Error(), { code: "gift" });
    return gift;
  }
  // Packs of visits: buying one opens the sample pack (no card page), and any code of twelve letters and numbers books with it.
  if (action === "bookingPackBuy") return { code: SAMPLE_PACK_CODE };
  if (action === "bookingPackView") return { pack: samplePack(nowMs, zone, currency) };
  if (action === "bookingPack") {
    const typed = typeof body.pack === "string" ? body.pack.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
    const service = services().find((s) => s.id === body.serviceId);
    if (typed.length !== 12 || !service?.packVisits) throw Object.assign(new Error(), { code: "pack" });
    return { last4: typed.slice(-4), left: 3, visits: service.packVisits, expiresOn: addDays(today, 300) };
  }
  if (action === "bookingRunCheck") {
    const run = fitRun({ everyWeeks: Math.max(1, Number(body.run?.everyWeeks) || 1), visits: Math.max(2, Number(body.run?.visits) || 2) });
    return { visits: sampleRunStarts(String(body.start), run, zone).map((start) => ({ start, free: true })) };
  }
  if (action === "bookingStart") {
    sample = sampleBooking(zone, currency, nowMs, body.serviceId, body.start, body.code, body.giftCard);
    if (demo) {
      const listed = serviceFor(body.serviceId);
      const person = staff().find((p: typeof SAMPLE_STAFF[number]) => p.id === body.staffId);
      const guests = listed.allowGroup && Number.isInteger(body.guests)
        ? Math.max(1, Math.min(body.guests, listed.maxGroup || 4)) : 1;
      sample = { ...sample, name: DEMO_CONTACT.name, email: DEMO_CONTACT.email,
        staffId: person?.id, staffName: person?.name, guests, priceMinor: sample.priceMinor * guests,
        askConfirm: false, canReview: false, canEarlier: false, form: undefined, formsLeft: undefined };
    }
    sampleRun = [];
    // Ask me first (plan 4, 2.5): the sample becomes a request the shop has two days to answer.
    if (services().find((x) => x.id === body.serviceId)?.approval && !body.run) {
      sample = { ...sample, status: "requested", answerBy: new Date(nowMs + 48 * 3600_000).toISOString(), canWithdraw: true, canChange: false, canEarlier: false, canReview: false };
    }
    if (body.run && typeof body.start === "string") {
      const run = fitRun({ everyWeeks: Math.max(1, Number(body.run.everyWeeks) || 1), visits: Math.max(2, Number(body.run.visits) || 2) });
      sample = { ...sample, run: { visit: 1, visits: run.visits, everyWeeks: run.everyWeeks } };
      sampleRun = sampleRunStarts(body.start, run, zone).map((start, n) => ({ id: n ? `${SAMPLE_BOOKING_ID}-${n + 1}` : SAMPLE_BOOKING_ID, start, canCancelWithRun: n > 0, status: "confirmed" as const, ...(n ? {} : { current: true }) }));
    }
    // A length chosen of a service offered in several: its minutes and price, named in the service.
    const sized = (services().find((x) => x.id === body.serviceId)?.lengths || []).find((l) => l.id === body.length);
    if (sized) {
      sample = { ...sample, serviceName: `${sample.serviceName}, ${lengthLabel(sized)}`, lengthId: sized.id, minutes: sized.minutes, priceMinor: sized.priceMinor,
        end: new Date(Date.parse(sample.start) + sized.minutes * 60_000).toISOString() };
    }
    const ticked = (services().find((x) => x.id === body.serviceId)?.extras || []).filter((x) => Array.isArray(body.extras) && body.extras.includes(x.id));
    if (ticked.length) {
      const minutes = sample.minutes + ticked.reduce((n, x) => n + x.minutes, 0);
      sample = { ...sample, extras: ticked, minutes, priceMinor: sample.priceMinor + ticked.reduce((n, x) => n + x.priceMinor, 0),
        end: new Date(Date.parse(sample.start) + minutes * 60_000).toISOString() };
    }
    // Several services in one visit: each added one straight after, the visit's length and price their sum.
    const added = (Array.isArray(body.also) ? body.also : []).flatMap((a: any) => {
      const sv = services().find((x) => x.id === a?.serviceId);
      return sv ? [sv] : [];
    });
    if (added.length) {
      let at = sample.end;
      const visit = [{ serviceName: sample.serviceName, staffName: sample.staffName || "", start: sample.start, end: sample.end }, ...added.map((sv: BookingServiceView) => {
        const start = at;
        at = new Date(Date.parse(start) + sv.minutes * 60_000).toISOString();
        return { serviceName: sv.name, staffName: "", start, end: at };
      })];
      sample = { ...sample, visit, end: at, minutes: sample.minutes + added.reduce((n: number, sv: BookingServiceView) => n + sv.minutes, 0),
        priceMinor: sample.priceMinor + added.reduce((n: number, sv: BookingServiceView) => n + sv.priceMinor, 0),
        serviceName: visit.map((p) => p.serviceName).join(" + ") };
    }
    if (typeof body.pack === "string" && body.pack) {
      sample = { ...sample, payment: "pack", paid: true, priceMinor: 0, packLast4: body.pack.replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase(), packVisit: 3, packVisits: 5,
        depositMinor: undefined, depositPaid: undefined, dueMinor: undefined, canPayRest: undefined, discountCode: undefined, discountMinor: undefined, giftCardLast4: undefined, giftMinor: undefined };
    }
    return { id: SAMPLE_BOOKING_ID, key: SAMPLE_BOOKING_KEY };
  }
  // An earlier time held for the sample booking: two days sooner, held half an hour.
  if (action === "bookingEarlierView" || action === "bookingEarlierTake") {
    const was = sample || sampleBooking(zone, currency, nowMs);
    const offerStart = new Date(Date.parse(was.start) - 86_400_000).toISOString();
    if (action === "bookingEarlierTake") {
      sample = { ...sampleBooking(zone, currency, nowMs, was.serviceId, offerStart), earlier: false };
      return { offer: { serviceName: was.serviceName, staffName: was.staffName || "", minutes: was.minutes, start: offerStart, taken: true } };
    }
    return { offer: { serviceName: was.serviceName, staffName: was.staffName || "", minutes: was.minutes, start: was.start, offerStart, offerUntil: new Date(nowMs + 30 * 60_000).toISOString() } };
  }
  sample ||= sampleBooking(zone, currency, nowMs);
  if (action === "bookingEarlier") sample = { ...sample, earlier: body.on === true };
  if (action === "bookingConfirm") sample = { ...sample, askConfirm: false, clientConfirmed: true };
  // Two forms: the health form, then a waiver; then both are signed.
  if (action === "bookingForm") {
    sample = sample.form?.id === "main"
      ? { ...sample, form: { id: "waiver", title: "Waiver", text: "I understand the treatment and take part at my own risk.", questions: [] }, formsLeft: 1 }
      : { ...sample, form: undefined, formsLeft: undefined, formSigned: new Date(nowMs).toISOString() };
  }
  if (action === "bookingMove" && typeof body.start === "string" && sample.canChange) {
    sample = movedBooking(sample, body.start);
    sampleRun = sampleRun.map(v => v.current ? { ...v, start: body.start } : v);
  }
  // Paying what is left: no card page in the preview, it just shows as paid in full.
  if (action === "bookingPayRest") sample = { ...sample, canPayRest: false, restPaidMinor: sample.dueMinor || 0, dueMinor: 0, tipMinor: Number(body.tipMinor) || 0 };
  if (action === "bookingReview") sample = { ...sample, canReview: false, reviewed: true };
  if (action === "bookingCancel") {
    sample = { ...sample, status: "cancelled", canChange: false, refunded: sample.paid || !!sample.depositPaid };
    sampleRun = sampleRun.map((v) => (v.current || (body.andLater === true && (!Array.isArray(body.reviewedLater) || body.reviewedLater.some((item: RunVisit) => item.id === v.id && item.start === v.start))) ? { ...v, status: "cancelled" } : v));
  }
  // A sample points balance, so Studio can style the loyalty points line.
  return { booking: sample, ...(sampleRun.length ? { runVisits: sampleRun } : {}), ...(!demo && { points: { points: 65, toNext: 35, rewardMinor: 1000 } }) };
}
