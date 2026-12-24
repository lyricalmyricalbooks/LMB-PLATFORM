// The services test shop's bookings (docs/test-shop.md > Test Studio): three services, opening hours and sample clients, so Bookings
// has something to show and the Book a time page answers. Written by setup step 12 only where missing, like the starter
// catalogue, in the shapes the shop's own server keeps (apps/shop/src/shared/bookingTimes.ts BookingService and
// BookingSettings). No sample appointments: a booking also takes its time in `bookingDays`, which only the shop's
// server may write, so appointments are made by booking on the test shop itself.
// Five sample clients, as a salon brings its client list over from an old system: customer notes (the shop's
// `customerNotes/{sha256 of the lowercased email}`, apps/shop/firestore.rules) marked as brought over, so Clients lists
// them before they book. Made-up example.com people only. Two sample people and one chair (Services plan phase 4), so the Team day view and
// the With picker have something to show; no emails, so nobody is sent a morning list.
import { createHash } from "node:crypto";

/** The mark Clients looks for (apps/shop/src/app/admin/customerInsights.ts MOVED_MARK). */
export const MOVED_MARK = "Brought over from your old shop";

const client = (name, email, place, note, tags) => ({
  path: `customerNotes/${createHash("sha256").update(email.toLowerCase()).digest("hex")}`,
  data: { email, name, place, note: `${MOVED_MARK}. ${note}`, tags, updatedAt: "2026-11-16T12:00:00.000Z" },
});

/** The Test Studio's sample clients: [{ path, data }]. */
export function testStudioClients() {
  return [
    client("Ada Example", "ada.client@example.com", "Toronto, ON", "Prefers mornings. Colour every eight weeks.", ["regular"]),
    client("Ben Example", "ben.client@example.com", "Toronto, ON", "Short back and sides.", []),
    client("Cleo Example", "cleo.client@example.com", "Mississauga, ON", "Sensitive scalp: patch test first.", ["patch test"]),
    client("Dev Example", "dev.client@example.com", "Toronto, ON", "Books for two (with Ada).", ["regular"]),
    client("Eve Example", "eve.client@example.com", "Hamilton, ON", "", []),
  ];
}

const HOURS = Object.freeze({ start: "10:00", end: "18:00" });
const LATE = Object.freeze({ start: "12:00", end: "20:00" });
const SHOP_WEEK = () => [[], [], [{ ...HOURS }], [{ ...HOURS }], [{ ...HOURS }], [{ ...HOURS }], [{ ...HOURS }]];

/**
 * A small salon's team (make bookings real, part 2): Sam does everything in the shop's hours; Riya does cuts and colour,
 * later in the day, Wednesday to Saturday; Noor does the care services. Each has a few words for the booking page's
 * person choice, so "Anyone" and choosing a person can both be tried.
 */
const TEST_STUDIO_STAFF = [
  { id: "sam", name: "Sam Example", active: true, serviceIds: [], ownHours: false, hours: SHOP_WEEK(), daysOff: [], email: "", rates: [], bio: "Owner. Short cuts and anything quick." },
  { id: "riya", name: "Riya Example", active: true, serviceIds: ["test-cut", "test-trim", "test-colour", "test-gloss"], ownHours: true, hours: [[], [], [], [{ ...LATE }], [{ ...LATE }], [{ ...LATE }], [{ ...LATE }]], daysOff: [], email: "", rates: [{ serviceId: "test-cut", minutes: 60, priceMinor: 7500 }], bio: "Colour specialist. Late appointments Wednesday to Saturday." },
  { id: "noor", name: "Noor Example", active: true, serviceIds: ["test-facial", "test-manicure"], ownHours: false, hours: SHOP_WEEK(), daysOff: [], email: "", rates: [], bio: "Facials and nails." },
];

const service = (id, order, name, minutes, priceMinor, extra = {}) => ({
  path: `bookingServices/${id}`,
  data: { id, name, description: "", minutes, gapAfter: 15, priceMinor, payment: priceMinor > 0 ? "full" : "free", depositMinor: 0, depositPercent: 0, holdCard: false, lateFeeMinor: 0, meet: false, packVisits: 0, packPriceMinor: 0, packDays: 0, location: "Test Studio, 1 Test Street", active: true, order, questions: [], places: 1, classTimes: [], chargeTax: false, roomId: "", rebookWeeks: 0, repeats: false, extras: [], ...extra },
});

/** The Test Studio's address, where our sample salon photographs are served from (apps/shop/public/samples/beauty: real photographs, never made-up ones). */
const STUDIO_PHOTOS = "https://lmb-test-studio.web.app/samples/beauty";
const photo = (name) => `${STUDIO_PHOTOS}/${name}.webp`;

/**
 * The Test Studio's services, hours and sample clients: [{ path, data }]. Eight services in three groups, with photos,
 * so the booking page looks like a real salon's and every kind of booking can be tried (make bookings real, part 2):
 * free, paid in full, a deposit, a card kept on file with a missed-visit fee, add-ons, a pack of visits, processing
 * time, a person choice and a weekly group class.
 */
export function testStudioDocs() {
  return [
    // Free, so clients can book it as a standing appointment (every few weeks, several visits) to try that out.
    service("test-consultation", 0, "Test Consultation", 15, 0, { description: "A free chat about what you'd like.", gapAfter: 0, repeats: true, group: "Cuts" }),
    // Sells a pack of five, so a test purchase of a pack and a visit booked with it can be tried.
    service("test-cut", 1, "Test Cut and Style", 45, 6000, { description: "Wash, cut and blow-dry.", packVisits: 5, packPriceMinor: 27000, packDays: 365, group: "Cuts", photo: photo("cut-and-style"),
      // Add-ons a client may tick: one adds time and money, one only money.
      extras: [{ id: "deep", name: "Deep conditioning", minutes: 15, priceMinor: 2000 }, { id: "long", name: "Long hair", minutes: 15, priceMinor: 1500 }], questions: [{ id: "q1", label: "Anything we should know?", long: true, required: false }] }),
    service("test-trim", 2, "Test Fringe Trim", 15, 1500, { description: "A quick tidy between cuts.", gapAfter: 0, group: "Cuts", photo: photo("cut-and-style") }),
    // A deposit when booking, the rest at the visit: what most salons do for a long appointment. The colour develops
    // for 40 minutes in the middle, so the stylist can take someone else then (processing time).
    service("test-colour", 3, "Test Colour", 120, 14000, { description: "Full colour with a toner.", gapAfter: 30, payment: "deposit", depositPercent: 25, roomId: "colour-chair", group: "Colour", photo: photo("colour"), processAfter: 30, processMinutes: 40 }),
    service("test-gloss", 4, "Test Gloss and Tone", 45, 7000, { description: "Refreshes colour and shine between full colours.", group: "Colour", photo: photo("colour") }),
    // A card kept on file, nothing taken when booking, and a fee the owner may charge for a missed visit.
    service("test-facial", 5, "Test Calming Facial", 45, 8500, { description: "Cleanse, mask and a slow massage.", payment: "atShop", holdCard: true, lateFeeMinor: 2500, group: "Care", photo: photo("facial") }),
    service("test-manicure", 6, "Test Gel Manicure", 40, 4500, { description: "Shape, cuticle care and a gel colour.", group: "Care", photo: photo("manicure") }),
    // A weekly group class: six places every Saturday morning.
    service("test-class", 7, "Test Styling Class", 60, 3000, { description: "Learn a quick blow-dry at home. Six places.", places: 6, classTimes: [{ weekday: 6, time: "10:00" }], group: "Classes", photo: photo("story") }),
    ...testStudioClients(),
    {
      path: "bookingSettings/main",
      // Tuesday to Saturday, ten to six. Live, so the Book a time page answers.
      data: { live: true, hours: SHOP_WEEK(), daysOff: [], minNoticeHours: 2, maxDaysAhead: 60, cancelHours: 24, step: 30, reminderHours: 24, secondReminderHours: 0, dailySummary: false, googleCalendar: false, waitHoldMinutes: 60, tips: true, tipPercents: [15, 18, 20], pickupTimes: false, pickupSlotMinutes: 30, pickupPerSlot: 4, pickupReadyHours: 2, staff: TEST_STUDIO_STAFF, rooms: [{ id: "colour-chair", name: "Colour chair" }], thankYou: false, reviewUrl: "", siteReviews: true, textReminders: false, askToConfirm: false, textReplies: false, awayReply: false },
    },
  ];
}

/**
 * The Test Studio's type (make bookings real, part 2): Products and services with services first, the shop a salon that
 * also sells a few products is. It keeps the general test products, so the release check still buys one, while its
 * website and admin lead with booking. Written over the shop's `firstWeek/start` by the control room's Reset, keeping
 * every other answer there; the shop's server then copies the type to its website (functions/sellsSync.js).
 */
export function testStudioStart(start) {
  const kept = start && typeof start === "object" ? start : {};
  return { ...kept, sells: typeof kept.sells === "string" && kept.sells ? kept.sells : "hair", sellsProducts: true, leadSide: "services" };
}
