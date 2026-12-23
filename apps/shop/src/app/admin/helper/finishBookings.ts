// What a card can finish on the calendar (functions/shopDo/bookingMoves.js): each runs the Bookings page's own function,
// whose rules decide. The booking is read again first, so a yes is only for what is still true, and who it is for is
// shown only here, in the owner's browser.
import { feeChargeable, restPayable, cardTaken } from "../../../shared/bookingTimes";
import { type Booking, bookingsAdmin, checkInBooking, type PackRow, readBookingsBetween, type Waiting } from "../bookingsApi";
import { formatMinor } from "../giftCardsAdmin";
import type { FinishCheck, Finisher } from "./finish";

type Row = [string, string];
type Which = { id: string; start: string; was: string };
const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? "person" : "people"}`;
const undoable: Row = ["You can", "Undo it"], CHANGED: FinishCheck = { stop: "It changed in the meantime. Ask me again." };
const told = (tell: boolean, email?: string): Row => ["They", !tell ? "Aren't told" : email ? "Get an email about it" : "Have no email address, so tell them yourself"];
const who = (p: { name?: string; email?: string }) => [p.name, p.email].filter(Boolean).join(", ");

async function visitNow({ id, start }: { id: string; start: string }): Promise<Booking | null> {
  const rows = await readBookingsBetween(start, new Date(Date.parse(start) + 1).toISOString());
  return rows.find((b) => b.id === id) || null;
}
/** A check on one booking: it has to be there still, as it was, before anything is said about it. */
const onVisit = <A extends Which>(say: (b: Booking, args: A) => FinishCheck) => async (args: A): Promise<FinishCheck> => {
  const b = await visitNow(args);
  if (!b || b.status !== args.was) return CHANGED;
  const said = say(b, args);
  return said.stop === undefined ? { yes: said.yes, rows: [["Who", who(b.customer)], ...said.rows] } : said;
};

const bookVisit: Finisher = {
  busy: "Booking…",
  async check({ name, email, run, tell }) { return { yes: run ? `Book all ${run.visits} visits` : "Book it", rows: [["Who", who({ name, email })], told(tell, email)] }; },
  async run({ serviceId, start, name, email, phone, note, staffId, run, tell }) {
    const r = await bookingsAdmin<{ booked?: number; skipped?: unknown[] }>("create", { serviceId, start, name, email, phone: phone || "", note, staffId, ...(run ? { run } : {}), sendEmail: tell });
    const missed = Array.isArray(r.skipped) ? r.skipped.length : 0;
    return missed ? `Booked, but ${missed} of the later visits didn't fit. Look at them in the calendar.` : "Booked.";
  },
};

const moveVisit: Finisher = {
  busy: "Moving…",
  check: onVisit<Which & { tell: boolean }>((b, { tell }) => ({ yes: "Move it", rows: [told(tell, b.customer.email), undoable] })),
  async run({ id, to, staffId, tell }) { await bookingsAdmin("move", { id, start: to, ...(staffId === null ? {} : { staffId }), notify: tell }); return "Moved."; },
  async undo({ id, start, wasStaff, tell }) { await bookingsAdmin("move", { id, start, staffId: wasStaff, notify: tell }); return "Moved back."; },
};

const cancelVisit: Finisher = {
  busy: "Cancelling…",
  check: onVisit<Which & { refundMinor: number; paidMinor: number; tell: boolean }>((b, { refundMinor, paidMinor, tell }) => {
    // Paid since it was asked for: what goes back has to be decided again.
    if (cardTaken(b) !== paidMinor) return CHANGED;
    const back: Row[] = [...(b.giftCard && !b.giftCard.returned ? [["Their gift card", `Gets ${formatMinor(b.giftCard.amountMinor)} back`] as Row] : []), ...(b.pack && !b.pack.returned ? [["Their pack", "Gets the visit back"] as Row] : [])];
    return { yes: refundMinor ? `Cancel and give ${formatMinor(refundMinor)} back` : "Cancel it", rows: [...back, told(tell, b.customer.email), ["After", "It can't be put back, only booked again"]] };
  }),
  async run({ id, refundMinor, later, tell }) {
    const r = await bookingsAdmin<{ laterCancelled?: number; laterSkipped?: number }>("cancel", { id, refundMinor, giftBack: true, packBack: true, andLater: later, notify: tell });
    const also = r.laterCancelled ? ` ${r.laterCancelled} later ${r.laterCancelled === 1 ? "visit is" : "visits are"} cancelled too.` : "";
    return `Cancelled.${refundMinor ? ` ${formatMinor(refundMinor)} is on its way back.` : ""}${also}${r.laterSkipped ? ` ${r.laterSkipped} later ones were already paid: look at those in the calendar.` : ""}`;
  },
};

const answerVisit: Finisher = {
  busy: "Answering…",
  check: onVisit<Which & { accept: boolean }>((b, { accept }) => ({ yes: accept ? "Accept it" : "Turn it down", rows: [told(true, b.customer.email)] })),
  async run({ id, accept, reason }) { await bookingsAdmin(accept ? "accept" : "decline", { id, ...(reason ? { reason } : {}) }); return accept ? "Accepted. It's in your calendar." : "Turned down."; },
};

const setMark = async ({ id, as }: { id: string; as: string }, on: boolean) => {
  if (as !== "arrived") return void await bookingsAdmin(as === "paid" ? "paidAtShop" : "noShow", { id, value: on });
  const r = await checkInBooking({ id, value: on });
  if (!r.ok) throw new Error(r.error);
};
const markVisit: Finisher = {
  busy: "Marking it…",
  check: onVisit<Which & { as: string; on: boolean }>((b, { as, on }) => {
    const is = as === "paid" ? b.paid : as === "no_show" ? b.noShow : b.checkedInAt;
    return !!is === on ? CHANGED : { yes: on ? { arrived: "They're here", no_show: "They missed it", paid: "They've paid" }[as]! : "Take it back", rows: [["They", "Aren't told"], undoable] };
  }),
  async run(args) { await setMark(args, args.on); return "Marked."; },
  async undo(args) { await setMark(args, !args.on); return "Put back as it was."; },
};

const changeVisit: Finisher = {
  busy: "Changing it…",
  check: onVisit<Which & { before: Record<string, unknown> }>((b, { before }) => {
    const now: Record<string, unknown> = { ...b, note: b.note || "", staffId: b.staffId || "", priceMinor: b.priceMinor || 0, customerName: b.customer.name || "", customerPhone: b.customer.phone || "" };
    return Object.entries(before).some(([key, was]) => now[key] !== was) ? CHANGED : { yes: "Change it", rows: [["They", "Aren't told"], undoable] };
  }),
  async run({ id, patch }) { await bookingsAdmin("edit", { id, ...patch, notify: false }); return "Changed."; },
  async undo({ id, before }) { await bookingsAdmin("edit", { id, ...before, notify: false }); return "Put back as it was."; },
};

const chargeVisitFee: Finisher = {
  busy: "Charging…",
  check: onVisit<Which & { amountMinor: number }>((b, { amountMinor }) => (feeChargeable(b, Date.now()) ? { yes: `Charge ${formatMinor(amountMinor)}`, rows: [["The card", [b.card?.brand, b.card?.last4 && `ending ${b.card.last4}`].filter(Boolean).join(" ") || "The one they saved"], told(true, b.customer.email)] } : { stop: "The fee can't be charged for this one just now." })),
  async run({ id, amountMinor }) { await bookingsAdmin("chargeFee", { id, amountMinor }); return `${formatMinor(amountMinor)} is charged.`; },
};
const visitPayLink: Finisher = {
  busy: "Sending…",
  check: onVisit((b) => (!restPayable(b) ? { stop: "Nothing is left to pay on it." } : !b.customer.email ? { stop: "They have no email address. Open the booking to show them the link." } : { yes: "Send the link", rows: [["Goes to", b.customer.email]] })),
  async run({ id }) { await bookingsAdmin("payLink", { id, send: true }); return "Sent."; },
};
const visitNote: Finisher = {
  busy: "Writing it down…",
  check: onVisit((b) => (b.customer.email ? { yes: "Keep the note", rows: [["If there was one", "It takes its place"]] } : { stop: "They have no email address, so there's no card to keep a note on." })),
  async run({ id, note }) { await bookingsAdmin("visitNote", { id, note }); return "It's on their card."; },
};
const walkIn: Finisher = {
  busy: "Making it…",
  async check({ name, email, priceMinor }) { return { yes: `Ask for ${formatMinor(priceMinor)}`, rows: [["Who", who({ name, email })]] }; },
  async run({ serviceId, name, email, priceMinor }) { const r = await bookingsAdmin<{ url: string }>("walkIn", { serviceId, name, email, priceMinor }); return `They can pay here: ${r.url}`; },
};

// ── The switch, services, the waiting list ──
const bookingsLive: Finisher = {
  busy: "Working…",
  async check({ on }) { return { yes: on ? "Open bookings" : "Close bookings", rows: [undoable] }; },
  async run({ on }) { await bookingsAdmin("setLive", { live: on }); return on ? "Bookings are open." : "Bookings are closed."; },
  async undo({ on }) { await bookingsAdmin("setLive", { live: !on }); return "Put back as it was."; },
};
const deleteService: Finisher = {
  busy: "Deleting…",
  async check() { return { yes: "Delete the service", rows: [["After", "It can't be brought back"]] }; },
  async run({ id }) { await bookingsAdmin("deleteService", { id }); return "Deleted."; },
};
const addWaiting: Finisher = {
  busy: "Adding…",
  async check({ name, email }) { return { yes: "Add them", rows: [["Who", who({ name, email })], ["When a place opens", email ? "They get an email" : "You tell them"]] }; },
  async run({ serviceId, day, start, name, email, phone, note }) { await bookingsAdmin("waitlistAdd", { serviceId, day, ...(start ? { start } : {}), name, email, phone: phone || "", note }); return "They're on the waiting list."; },
};
async function waitingNow({ id, createdAt }: { id: string; createdAt: string }) {
  // From yesterday on, whatever the shop's time zone: the page's own list is only the week on screen.
  const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const { waiting = [] } = await bookingsAdmin<{ waiting?: Waiting[] }>("waitlist", { from: day(-1), to: day(400) });
  return waiting.find((w) => w.id === id && w.createdAt === createdAt);
}
const bookWaiting: Finisher = {
  busy: "Booking…",
  async check(args) { const w = await waitingNow(args); return w ? { yes: "Book them in", rows: [["Who", who(w)], told(true, w.email)] } : CHANGED; },
  async run({ id, createdAt, start, staffId }) { await bookingsAdmin("waitlistBook", { id, createdAt, start, ...(staffId ? { staffId } : {}) }); return "Booked, and off the waiting list."; },
};
const removeWaiting: Finisher = {
  busy: "Taking them off…",
  async check(args) { const w = await waitingNow(args); return w ? { yes: "Take them off", rows: [["Who", who(w)], ["They", "Aren't told"]] } : CHANGED; },
  async run({ id, createdAt }) { await bookingsAdmin("removeWaiting", { id, createdAt }); return "They're off the waiting list."; },
};

// ── Clients ──
const closePack: Finisher = {
  busy: "Ending it…",
  async check({ id, refundMinor }) {
    const { packs = [] } = await bookingsAdmin<{ packs?: PackRow[] }>("packs"), p = packs.find((x) => x.id === id);
    if (!p || p.status !== "active") return CHANGED;
    return { yes: refundMinor ? `End it and give ${formatMinor(refundMinor)} back` : "End the pack", rows: [["Whose it is", who(p)], ["Visits left on it", String(p.left)], ["After", "It can't be used again"]] };
  },
  async run({ id, refundMinor }) { await bookingsAdmin("packClose", { id, refundMinor }); return refundMinor ? `Ended. ${formatMinor(refundMinor)} is on its way back.` : "Ended."; },
};
const clientRule: Finisher = {
  busy: "Saving…",
  async check({ email }) { return { yes: "Set the rule", rows: [["Who", email]] }; },
  async run(args) { await bookingsAdmin("saveClientRule", args); return "It holds from their next booking."; },
};
const clientPoints: Finisher = {
  busy: "Working…",
  async check({ email, points }) { return { yes: points > 0 ? "Give the points" : "Take the points", rows: [["Who", email], undoable] }; },
  async run({ email, points, note }) { await bookingsAdmin("pointsAdjust", { email, points, note }); return "Done."; },
  async undo({ email, points }) { await bookingsAdmin("pointsAdjust", { email, points: -points, note: "Undone by the owner" }); return "Put back as it was."; },
};
const promoText: Finisher = {
  busy: "Sending…",
  async check({ group, serviceId }) {
    const a = await bookingsAdmin<{ available: boolean; price: string; count: number; open: boolean; nextAt: string | null }>("promoAudience", { group, serviceId });
    if (!a.available) return { stop: "Texts aren't set up yet. Look under Bookings, Settings." };
    if (!a.count) return { stop: "Nobody there has said yes to texts." };
    if (!a.open) return { stop: "Texts only go out during the day. Ask me again then." };
    if (a.nextAt && Date.parse(a.nextAt) > Date.now()) return { stop: "You texted your clients not long ago. Give it a little longer." };
    return { yes: `Text ${people(a.count)}`, rows: [["Goes to", people(a.count)], ...(a.price ? [["Each text costs", a.price] as Row] : []), ["When", "Now. It can't be taken back."]] };
  },
  async run({ group, serviceId, text }) { const r = await bookingsAdmin<{ sent: number; failed: number }>("promoSend", { group, serviceId, text }); return `Sent to ${people(r.sent)}.${r.failed ? ` ${r.failed} didn't go through.` : ""}`; },
};

// ── The team's week ──
// A shift made here gets its id from what it is, so undoing takes away that one.
const shiftId = (s: { staffId: string; day: string; start: string; end: string }) => `h${`${s.staffId}_${s.day}_${s.start}_${s.end}`.replace(/[^A-Za-z0-9_-]/g, "")}`.slice(0, 40);
const addShift: Finisher = {
  busy: "Planning it…",
  async check() { return { yes: "Plan the shift", rows: [["They see it", "On their own page"], undoable] }; },
  async run({ shift }) { await bookingsAdmin("saveRota", { shift: { ...shift, id: shiftId(shift) } }); return "It's in the plan."; },
  async undo({ shift }) { await bookingsAdmin("removeRota", { id: shiftId(shift) }); return "Taken out again."; },
};
const removeShift: Finisher = {
  busy: "Taking it away…",
  async check() { return { yes: "Take it away", rows: [undoable] }; },
  async run({ id }) { await bookingsAdmin("removeRota", { id }); return "It's out of the plan."; },
  async undo({ id, shift }) { await bookingsAdmin("saveRota", { shift: { ...shift, id } }); return "Back in the plan."; },
};
const copyShifts: Finisher = {
  busy: "Copying…",
  async check() { return { yes: "Copy the week", rows: [] }; },
  async run(args) { const r = await bookingsAdmin<{ copied?: number }>("copyRota", args); return r.copied ? `${r.copied} ${r.copied === 1 ? "shift" : "shifts"} copied.` : "There was nothing new to copy."; },
};
const answerTimeOff: Finisher = {
  busy: "Answering…",
  async check({ yes }) { return { yes: yes ? "Allow it" : "Turn it down", rows: [["They", "Are told"], ...(yes ? [["Their bookings then", "Stay: move them yourself"] as Row] : [])] }; },
  async run(args) { await bookingsAdmin("answerTimeOff", args); return args.yes ? "Allowed. They can't be booked then." : "Turned down."; },
};

export const BOOKING_FINISHERS: Record<string, Finisher> = {
  bookVisit, moveVisit, cancelVisit, answerVisit, markVisit, changeVisit, chargeVisitFee, visitPayLink, visitNote, walkIn, bookingsLive, deleteService,
  addWaiting, bookWaiting, removeWaiting, closePack, clientRule, clientPoints, promoText, addShift, removeShift, copyShifts, answerTimeOff,
};
