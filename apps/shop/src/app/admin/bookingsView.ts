// Bookings (beta): the admin page's pure rules (bookingsView.test.ts). Days and times are the shop's own
// (src/shared/shopTimeZone.ts), whatever the owner's computer is set to.
import { plainCell } from "./csvCell";
import { forgotten, hourlyOf, shiftMinutes, type Shift } from "../../shared/timeClock";
import { cleanCheckInCode, cleanCommissionSteps, commissionFor, visitName, type CommissionStep } from "../../shared/bookingTimes";
import { addDays, blockOn, hoursOnDay, personHoursOn, balanceDue, cardAsk, cardTaken, commissionOf, dayOf, moneyKept, moneyTaken, processingStretch, taxIn, tipTaken, weekdayOf, zonedTime, bookingChannel, CHANNEL_NAMES, type BookingChannel, type BookingService, type BookingSettings, type HoursWindow, type StaffMember, type TimeBlock } from "../../shared/bookingTimes";
import type { Booking, PackRow, Waiting } from "./bookingsApi";
import { shopMoney } from "../../shared/shopCurrency";
import { SHOP_CURRENCY } from "./moneySign";

/** One card in a day's column: a single booking, or a group class with everyone booked into it. */
export type DaySlot = { kind: "one"; booking: Booking } | { kind: "class"; key: string; serviceId: string; start: string; serviceName: string; places: number; people: Booking[] };

/** A day's bookings as cards: the people in one start of a group class share a card, everything else has its own. */
export function daySlots(list: readonly Booking[], placesOf: (serviceId: string) => number): DaySlot[] {
  const out: DaySlot[] = [];
  const classes = new Map<string, Extract<DaySlot, { kind: "class" }>>();
  for (const b of list) {
    const places = placesOf(b.serviceId);
    if (places <= 1) { out.push({ kind: "one", booking: b }); continue; }
    const key = `${b.serviceId}|${b.start}`;
    let slot = classes.get(key);
    if (!slot) {
      slot = { kind: "class", key, serviceId: b.serviceId, start: b.start, serviceName: b.serviceName, places, people: [] };
      classes.set(key, slot);
      out.push(slot);
    }
    slot.people.push(b);
  }
  return out;
}

function dayPaymentFr(b: Booking): string {
  const amount = (minor: number) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: b.currency || "CAD" }).format(minor / 100);
  if (b.payment === "pack") return b.pack?.returned ? "Visite remise au forfait" : "Forfait" + (b.pack?.visit && b.pack.visits ? " · visite " + b.pack.visit + " de " + b.pack.visits : "");
  const taken = cardTaken(b);
  if (b.refund?.amountMinor) return "Remboursement de " + amount(b.refund.amountMinor) + (b.refund.amountMinor < taken ? " sur " + amount(taken) : "");
  if (b.payment === "free") return "Gratuit";
  if (b.rest?.amountMinor) return "Payé en ligne · " + amount(taken);
  if (b.paid) return "Payé · " + amount(b.priceMinor);
  if (b.clearing && b.status === "held" && !taken) return "Paiement bancaire en traitement";
  if (b.payment === "deposit") return b.depositPaid
    ? "Acompte de " + amount(b.depositMinor || 0) + " payé · solde sur place de " + amount(balanceDue(b))
    : b.status === "held" ? "Paiement de l’acompte en cours" : "Acompte impayé";
  if (b.payment === "card") return b.status === "held" ? "Paiement en cours" : "Impayé";
  return "À payer sur place · " + amount(b.priceMinor);
}

export type ArrivalFilter = "all" | "confirmed" | "expected" | "here" | "waiting" | "absent";

/** Filter only public desk fields. A check-in code matches in full and never enters the printed model. */
export function arrivalList(list: readonly Booking[], query: string, filter: ArrivalFilter) {
  const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const term = fold(query.trim());
  const code = cleanCheckInCode(query);
  const totals = { all: 0, confirmed: 0, expected: 0, here: 0, waiting: 0, absent: 0 };
  const matches = list.filter(b => {
    if (b.status === "cancelled") return false;
    const state = b.status !== "confirmed" ? "waiting" : b.noShow ? "absent" : b.checkedInAt ? "here" : "expected";
    const confirmed = state === "here" || state === "expected";
    totals.all++;
    totals[state]++;
    if (confirmed) totals.confirmed++;
    if (filter !== "all" && filter !== state && !(filter === "confirmed" && confirmed)) return false;
    return !term || (confirmed && !!b.checkInCode && code && b.checkInCode === code) ||
      fold([b.customer.name, b.serviceName, b.locationName, b.staffName, b.roomName].join(" ")).includes(term);
  });
  return { matches, totals };
}

/** One person on a day's list of who is coming. */
export type DayListPerson = { arrived?: boolean; id: string; name: string; phone: string; email: string; payment: string; note: string; answers: { label: string; answer: string }[]; tag: string };
/** One start on that list: a class with everyone in it, or a single visit. */
export type DayListGroup = { key: string; time: string; serviceName: string; people: DayListPerson[] };

/**
 * Who is coming on one day, in time order, for the door: each start with its people, their contact details, what is
 * paid or still owed, their note and their answers. `list` is one day of `byDay` (cancelled bookings already left out).
 */
export function dayList(list: readonly Booking[], zone: string, fr = false): DayListGroup[] {
  const groups = new Map<string, DayListGroup>();
  for (const b of [...list].sort((x, y) => x.start.localeCompare(y.start) || x.serviceName.localeCompare(y.serviceName))) {
    if (b.status === "cancelled") continue;
    const key = JSON.stringify([b.serviceId, b.start, b.locationId || b.locationName, b.staffId || b.staffName, b.roomId || b.roomName]);
    if (!groups.has(key)) groups.set(key, { key, time: fr ? new Intl.DateTimeFormat("fr-CA", { timeZone: zone, timeStyle: "short" }).format(new Date(b.start)) : timeText(b.start, zone), serviceName: [b.serviceName, b.locationName, b.staffName, b.roomName].filter(Boolean).join(" · "), people: [] });
    groups.get(key)!.people.push({
      arrived: b.status === "confirmed" && !b.noShow && !!b.checkedInAt,
      id: b.id, name: b.customer.name, phone: b.customer.phone || "", email: b.customer.email, payment: fr ? dayPaymentFr(b) : paymentText(b), note: b.note || "",
      answers: (b.answers || []).filter((a) => a.answer), tag: b.status === "held" ? (fr ? "À confirmer" : "Not confirmed yet") : b.status === "requested" ? (fr ? "En attente de réponse" : "Waiting for your answer") : b.noShow ? (fr ? "Absence" : "No-show") : b.checkedInAt ? (fr ? "Sur place" : "Checked in") : "",
    });
  }
  return [...groups.values()];
}

/** The same list as spreadsheet rows, a header first. Each question the day's services ask gets its own column. */
export function dayListRows(groups: readonly DayListGroup[], attendance = false, fr = false): string[][] {
  if (attendance) return [
    fr ? ["Heure", "Service", "Nom", "État", "Présence"] : ["Time", "Service", "Name", "Status", "Here"],
    ...groups.flatMap(g => g.people.map(p => [g.time, g.serviceName, plainCell(p.name), p.tag, p.arrived ? (fr ? "Oui" : "Yes") : ""])),
  ];
  const questions = [...new Set(groups.flatMap((g) => g.people.flatMap((p) => p.answers.map((a) => a.label))))];
  const rows = [fr ? ["Heure", "Service", "Nom", "Téléphone", "Courriel", "Paiement", "Note", ...questions] : ["Time", "Service", "Name", "Phone", "Email", "Payment", "Note", ...questions]];
  for (const g of groups) for (const p of g.people) {
    rows.push([g.time, g.serviceName, plainCell(p.name), plainCell(p.phone), plainCell(p.email), p.tag ? `${p.payment} (${p.tag})` : p.payment, plainCell(p.note), ...questions.map((q) => plainCell(p.answers.find((a) => a.label === q)?.answer || ""))]);
  }
  return rows;
}

/** "5 of 8 booked", or "Full" when every place is taken. */
export const classCount = (people: number, places: number): string => (people >= places ? `Full · ${people} booked` : `${people} of ${places} booked`);

/** The waiting list by day, each day's people in the order they asked. */
export function waitingByDay(list: readonly Waiting[]): Map<string, Waiting[]> {
  const out = new Map<string, Waiting[]>();
  for (const w of [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) out.set(w.day, [...(out.get(w.day) || []), w]);
  return out;
}

/** A place held for someone on the waiting list, on the calendar: a class card shows it among its people, any other one as its own row. */
export type HeldPlace = Waiting & { heldUntil: string; heldStart: string };

/** The places held for the waiting list on one day, earliest first. */
export function heldPlaces(list: readonly Waiting[]): HeldPlace[] {
  return list.filter((w): w is HeldPlace => !!w.heldUntil && !!w.heldStart).sort((a, b) => a.heldStart.localeCompare(b.heldStart));
}

/** Splits a day's held places into those inside a class card (by service and start) and the rest. */
export function placeHolds(held: readonly HeldPlace[], classes: readonly { serviceId: string; start: string }[]): { inClass: (serviceId: string, start: string) => HeldPlace[]; loose: HeldPlace[] } {
  const key = (serviceId: string, start: string) => `${serviceId}|${Date.parse(start)}`;
  const slots = new Set(classes.map((c) => key(c.serviceId, c.start)));
  return {
    inClass: (serviceId, start) => held.filter((h) => key(h.serviceId, h.heldStart) === key(serviceId, start)),
    loose: held.filter((h) => !slots.has(key(h.serviceId, h.heldStart))),
  };
}

/** "1 waiting", "3 waiting". */
export const waitingText = (count: number): string => `${count} waiting`;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** The Monday of the week a day falls in. */
export function weekStartOf(day: string): string {
  const wd = weekdayOf(day);
  return addDays(day, wd === 0 ? -6 : 1 - wd);
}

/** The seven days from a Monday. */
export const weekDays = (monday: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

export function timeText(iso: string, zone: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { timeZone: zone, hour: "numeric", minute: "2-digit" });
}

export function dayText(day: string, style: "short" | "long" = "short"): string {
  const d = new Date(`${day}T12:00:00Z`);
  return style === "long"
    ? d.toLocaleDateString(undefined, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })
    : `${d.toLocaleDateString(undefined, { timeZone: "UTC", weekday: "short" })} ${d.getUTCDate()}`; // "Sat 26": the browser alone writes "26 Sat".
}

/** "November 16–22, 2026", across months "November 30 – December 6, 2026", or across New Year "December 28, 2026 – January 3, 2027". */
export function weekText(monday: string): string {
  const a = new Date(`${monday}T12:00:00Z`);
  const b = new Date(`${addDays(monday, 6)}T12:00:00Z`);
  const month = (d: Date) => d.toLocaleDateString(undefined, { timeZone: "UTC", month: "long" });
  const year = b.getUTCFullYear(), was = a.getUTCFullYear() === year ? "" : `, ${a.getUTCFullYear()}`;
  return month(a) === month(b)
    ? `${month(b)} ${a.getUTCDate()}–${b.getUTCDate()}, ${year}`
    : `${month(a)} ${a.getUTCDate()}${was} – ${month(b)} ${b.getUTCDate()}, ${year}`;
}

export function moneyText(minor: number, currency: string): string {
  if (currency === "CAD" || currency === "USD") return shopMoney(minor / 100, currency);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

/** Bookings still on (held or confirmed), grouped by the shop's day, earliest first. */
export function byDay(rows: readonly Booking[], zone: string): Map<string, Booking[]> {
  const out = new Map<string, Booking[]>();
  for (const b of [...rows].sort((x, y) => x.start.localeCompare(y.start))) {
    if (b.status === "cancelled") continue;
    const day = dayOf(Date.parse(b.start), zone);
    out.set(day, [...(out.get(day) || []), b]);
  }
  return out;
}

/**
 * Several services in one visit (plan 4, 2.1): on a calendar each service is its own card, at its own time with its own
 * person. The first keeps the booking's own fields up to the second's start (`partIndex` 0); each later one takes its
 * part's service, person, room and times (`partIndex` n). Every card carries `whole`, the booking to open. Other rows
 * pass through as they are.
 */
export function expandParts(rows: readonly Booking[]): Booking[] {
  const out: Booking[] = [];
  for (const b of rows) {
    const parts = b.parts || [];
    if (!parts.length) { out.push(b); continue; }
    const leadEnd = parts[0].start;
    out.push({ ...b, end: leadEnd, minutes: Math.round((Date.parse(leadEnd) - Date.parse(b.start)) / 60_000), partIndex: 0, whole: b });
    parts.forEach((p, n) => out.push({
      ...b, serviceId: p.serviceId, serviceName: p.serviceName, minutes: p.minutes, start: p.start, end: p.end,
      staffId: p.staffId || undefined, staffName: p.staffName || undefined, roomId: p.roomId || undefined, roomName: p.roomName || undefined,
      partIndex: n + 1, whole: b,
    }));
  }
  return out;
}

/** Each person's share of a visit, by the price of their services (equal shares when nothing has a price). */
export function visitShares(b: Booking): { staffId: string; staffName: string; share: number }[] {
  const parts = b.parts || [];
  if (!parts.length) return [{ staffId: b.staffId || "", staffName: b.staffName || "", share: 1 }];
  const lead = b.leadPriceMinor ?? Math.max(0, (b.priceMinor || 0) - parts.reduce((n, p) => n + (p.priceMinor || 0), 0));
  const prices = [lead, ...parts.map((p) => p.priceMinor || 0)];
  const total = prices.reduce((n, x) => n + x, 0);
  const who = [{ staffId: b.staffId || "", staffName: b.staffName || "" }, ...parts.map((p) => ({ staffId: p.staffId || "", staffName: p.staffName || "" }))];
  return who.map((w, i) => ({ ...w, share: total > 0 ? prices[i] / total : 1 / who.length }));
}

/** The next booking still to come (or under way), or null. */
export function nextUp(rows: readonly Booking[], nowMs: number): Booking | null {
  return [...rows]
    .filter((b) => b.status === "confirmed" && Date.parse(b.end) > nowMs)
    .sort((a, b) => a.start.localeCompare(b.start))[0] || null;
}

/** "in 25 minutes", "in 3 hours", "tomorrow", "on Friday", "now" for the Next up tile. */
export function whenFromNow(b: Booking, nowMs: number, zone: string): string {
  const start = Date.parse(b.start);
  if (start <= nowMs) return "now";
  const mins = Math.round((start - nowMs) / 60_000);
  if (mins < 60) return `in ${mins} minute${mins === 1 ? "" : "s"}`;
  const today = dayOf(nowMs, zone);
  const day = dayOf(start, zone);
  if (day === today) return `in ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? "" : "s"}`;
  if (day === addDays(today, 1)) return "tomorrow";
  if (day <= addDays(today, 6)) return `on ${WEEKDAYS[weekdayOf(day)]}`;
  return `on ${dayText(day, "long")}`;
}

/** A saved card as the owner sees it: "Visa ending 4242". */
export function cardText(card: { brand?: string; last4?: string } | null | undefined): string {
  if (!card) return "";
  const brand = card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : "Card";
  return card.last4 ? `${brand} ending ${card.last4}` : "A card";
}

/** How a booking is paid, in plain words. */
export function paymentText(b: Pick<Booking, "payment" | "paid" | "priceMinor" | "depositMinor" | "depositPaid" | "currency" | "refund" | "status" | "clearing" | "rest" | "giftCard"> & { pack?: Booking["pack"] }): string {
  if (b.payment === "pack") {
    const visit = b.pack?.visit && b.pack.visits ? `, visit ${b.pack.visit} of ${b.pack.visits}` : "";
    return `With their pack${b.pack?.last4 ? ` ending ${b.pack.last4}` : ""}${visit}${b.pack?.returned ? " (visit put back)" : ""}`;
  }
  const onCard = cardTaken(b);
  // How what was paid when booked came in: by card, a gift card, or both.
  const by = !b.giftCard?.amountMinor ? "by card" : cardAsk(b) > 0 ? "by card and gift card" : "by gift card";
  // The rest paid later from the booking page: all of it by card in the end.
  if (b.rest?.amountMinor && !b.refund?.amountMinor) return `Paid ${moneyText(onCard, b.currency)} by card${b.payment === "deposit" ? " (deposit, then the rest online)" : " online"}`;
  if (b.refund?.amountMinor) return b.refund.amountMinor < onCard ? `Refunded ${moneyText(b.refund.amountMinor, b.currency)} of ${moneyText(onCard, b.currency)}` : `Refunded ${moneyText(b.refund.amountMinor, b.currency)}`;
  if ((b.payment === "card" || b.payment === "deposit") && !onCard && b.status === "held" && b.clearing) return "Bank payment clearing";
  if (b.payment === "free") return "Free";
  if (b.payment === "deposit") {
    if (b.paid) return `Paid ${moneyText(b.priceMinor, b.currency)} (${moneyText(b.depositMinor || 0, b.currency)} deposit ${by}, the rest at the shop)`;
    if (b.depositPaid) return `${moneyText(b.depositMinor || 0, b.currency)} deposit paid ${by}, ${moneyText(balanceDue(b), b.currency)} to pay at the shop`;
    return b.status === "held" ? "Paying the deposit now" : "Deposit not paid";
  }
  if (b.payment === "card") return b.paid ? `Paid ${moneyText(b.priceMinor, b.currency)} ${by}` : b.status === "held" ? "Paying now" : "Not paid";
  return b.paid ? `Paid ${moneyText(b.priceMinor, b.currency)} at the shop` : `${moneyText(b.priceMinor, b.currency)} to pay at the shop`;
}

/** The figures over the week strip: bookings this week, hours booked, and money taken by card. */
export function weekFigures(rows: readonly Booking[]): { count: number; hours: number; takenMinor: number } {
  const live = rows.filter((b) => b.status === "confirmed");
  return {
    count: live.length,
    hours: Math.round(live.reduce((n, b) => n + b.minutes, 0) / 6) / 10,
    takenMinor: live.reduce((n, b) => n + moneyTaken(b), 0),
  };
}

/** How many bookings each day of the week holds, Monday first, for the week tile's bars. */
export function weekBars(rows: readonly Booking[], monday: string, today: string, zone: string): Array<{ key: string; value: number; axis: string; tip: string; strong: boolean }> {
  const live = rows.filter((b) => b.status === "confirmed").map((b) => dayOf(Date.parse(b.start), zone));
  return ["M", "T", "W", "T", "F", "S", "S"].map((axis, i) => {
    const day = addDays(monday, i);
    const value = live.filter((d) => d === day).length;
    return { key: day, value, axis, tip: `${dayText(day)}: ${value} booked`, strong: day === today };
  });
}

/** Money taken by card for each day's bookings, Monday first. */
export function weekMoneyBars(rows: readonly Booking[], monday: string, today: string, zone: string): ReturnType<typeof weekBars> {
  return weekBars(rows, monday, today, zone).map((bar) => {
    const mine = rows.filter((b) => b.status === "confirmed" && dayOf(Date.parse(b.start), zone) === bar.key);
    const value = mine.reduce((n, b) => n + moneyTaken(b), 0);
    return { ...bar, value, tip: `${dayText(bar.key)}: ${moneyText(value, mine[0]?.currency || SHOP_CURRENCY)}` };
  });
}

/** The opening hours in a line, on the calendar's own clock: "10 AM–5 PM", "9 AM–12 PM, 1:30 PM–6 PM", or "Closed". */
export const hoursLine = (windows: { start: string; end: string }[]): string => {
  const at = (t: string) => { const [h, m] = t.split(":").map(Number); return hourLabel(h * 60 + m); };
  return windows.length ? windows.map((w) => `${at(w.start)}–${at(w.end)}`).join(", ") : "Closed";
};

/** Holiday hours in a line (plan 4, 1.7): "Thu, Dec 24 – Sat, Jan 2 · 10 AM–2 PM", one day as "Friday, December 25 · Closed". */
export function specialHoursLine(h: { from: string; to: string; hours: { start: string; end: string }[] }): string {
  const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const when = h.from === h.to ? dayText(h.from, "long") : `${short(h.from)} – ${short(h.to)}`;
  return `${when} · ${hoursLine(h.hours)}`;
}


// ── Figures (the Figures tab): the last few months, by each booking's own day in the shop's zone ──────────────────

export type MonthFigures = { month: string; count: number; takenMinor: number; noShows: number; cancelled: number };
export type BookingFigures = {
  months: MonthFigures[]; count: number; takenMinor: number; noShows: number; cancelled: number;
  /** No-shows out of the bookings whose time has passed, 0 to 100, or null before any has. */
  noShowPercent: number | null;
  /** Bookings by weekday, Monday first. */
  weekdays: { day: string; count: number }[];
  /** The most booked services, most first. */
  services: { name: string; count: number }[];
  /** Where bookings came from (plan 4, 2.7), most first: each ready link, the website itself, and you. */
  channels: { name: string; count: number }[];
};

/** The last `n` months up to the one `today` (YYYY-MM-DD) is in, oldest first, as YYYY-MM. */
export function lastMonths(today: string, n: number): string[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(year, month - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** Money to the nearest whole unit ("CA$280"), for the small labels under a chart. */
export function moneyShort(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(Math.round(minor / 100));
  } catch {
    return `${Math.round(minor / 100)} ${currency}`;
  }
}

/** "Nov", or "Nov 2026" in the long style. */
export function monthText(month: string, style: "short" | "long" = "short"): string {
  const d = new Date(`${month}-15T12:00:00Z`);
  return d.toLocaleDateString(undefined, { timeZone: "UTC", month: style === "long" ? "long" : "short", ...(style === "long" ? { year: "numeric" } : {}) });
}

/**
 * What the months held. A booking counts once it is confirmed (a no-show still counts: the time was kept for them);
 * one still being paid for doesn't. Money is what was paid, by card or at the shop, less anything refunded, so a
 * cancelled booking's kept deposit is in. Cancelled bookings are only counted as cancelled.
 */
export function bookingFigures(rows: readonly Booking[], zone: string, months: readonly string[], nowMs: number): BookingFigures {
  const byMonth = new Map<string, MonthFigures>(months.map((m) => [m, { month: m, count: 0, takenMinor: 0, noShows: 0, cancelled: 0 }]));
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  const services = new Map<string, number>();
  const channels = new Map<string, number>();
  let past = 0;
  for (const b of rows) {
    const startMs = Date.parse(b.start);
    const day = dayOf(startMs, zone);
    const m = byMonth.get(day.slice(0, 7));
    // A request isn't a booking yet, and a declined one never was.
    if (!m || b.status === "held" || b.status === "requested" || b.declined) continue;
    m.takenMinor += moneyKept(b);
    if (b.status === "cancelled") { m.cancelled += 1; continue; }
    m.count += 1;
    if (b.noShow) m.noShows += 1;
    if (startMs < nowMs) past += 1;
    weekdays[(weekdayOf(day) + 6) % 7] += 1;
    services.set(b.serviceName, (services.get(b.serviceName) || 0) + 1);
    const from = bookingChannel(b.cameFrom);
    const channel = b.walkIn ? "At the desk" : b.source === "admin" || b.source === "desk" ? "By you" : from ? CHANNEL_NAMES[from] : "Your website";
    channels.set(channel, (channels.get(channel) || 0) + 1);
  }
  const list = [...byMonth.values()];
  const sum = (pick: (m: MonthFigures) => number) => list.reduce((n, m) => n + pick(m), 0);
  const noShows = sum((m) => m.noShows);
  return {
    months: list, count: sum((m) => m.count), takenMinor: sum((m) => m.takenMinor), noShows, cancelled: sum((m) => m.cancelled),
    noShowPercent: past ? Math.round((noShows / past) * 100) : null,
    weekdays: weekdays.map((count, i) => ({ day: WEEKDAYS[(i + 1) % 7], count })),
    services: [...services].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5),
    channels: [...channels].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

/** What the Calendar's list shows: what is still to come, what has happened, or what was cancelled. */
export type ListMode = "upcoming" | "past" | "cancelled";
/** How far the list looks: three months ahead, two months back (cancelled covers both). */
export const LIST_AHEAD_DAYS = 90;
export const LIST_BACK_DAYS = 60;

/** The start times the list reads for a mode, as ISO times around now. */
export function listRange(mode: ListMode, nowMs: number): { from: string; to: string } {
  const iso = (ms: number) => new Date(ms).toISOString();
  const day = 86_400_000;
  if (mode === "upcoming") return { from: iso(nowMs - day), to: iso(nowMs + LIST_AHEAD_DAYS * day) };
  if (mode === "past") return { from: iso(nowMs - LIST_BACK_DAYS * day), to: iso(nowMs + 3600_000) };
  return { from: iso(nowMs - LIST_BACK_DAYS * day), to: iso(nowMs + LIST_AHEAD_DAYS * day) };
}

/** Lower case with accents taken off, so "zoe" finds "Zoë". */
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** One day of the Calendar's list. */
export type ListDay = { day: string; rows: Booking[] };

/**
 * The Calendar's list: bookings for the mode, matching the search (name, email, phone or service) and the service
 * picked, grouped by the shop's day. What is to come reads earliest first; the past and cancelled read newest first.
 */
export function bookingList(rows: readonly Booking[], opts: { mode: ListMode; query: string; serviceId: string; nowMs: number; zone: string }): ListDay[] {
  const words = plain(opts.query).split(/\s+/).filter(Boolean);
  const keep = rows.filter((b) => {
    if (opts.mode === "cancelled" ? b.status !== "cancelled" : b.status === "cancelled") return false;
    if (opts.mode === "upcoming" && Date.parse(b.end) <= opts.nowMs) return false;
    if (opts.mode === "past" && Date.parse(b.end) > opts.nowMs) return false;
    if (opts.serviceId && b.serviceId !== opts.serviceId) return false;
    if (!words.length) return true;
    const hay = plain([b.customer.name, b.customer.email, b.customer.phone || "", b.serviceName].join(" "));
    return words.every((w) => hay.includes(w));
  });
  const newestFirst = opts.mode !== "upcoming";
  keep.sort((x, y) => (newestFirst ? y.start.localeCompare(x.start) : x.start.localeCompare(y.start)) || x.customer.name.localeCompare(y.customer.name));
  const out: ListDay[] = [];
  for (const b of keep) {
    const day = dayOf(Date.parse(b.start), opts.zone);
    const last = out[out.length - 1];
    if (last && last.day === day) last.rows.push(b);
    else out.push({ day, rows: [b] });
  }
  // Within a past day, read the day top to bottom as it happened.
  if (newestFirst) for (const d of out) d.rows.reverse();
  return out;
}

/** The short tag a list row carries, or "" when the booking is plainly on. */
export function listTag(b: Pick<Booking, "status" | "noShow" | "clearing"> & { declined?: boolean }): string {
  if (b.status === "cancelled") return b.declined ? "Declined" : "Cancelled";
  if (b.status === "held") return b.clearing ? "Payment clearing" : "Paying now";
  if (b.status === "requested") return "Request";
  return b.noShow ? "No-show" : "";
}

/** Where a pack stands, for the Packs list: what the badge says and its tone. `today` is the shop's day (YYYY-MM-DD). */
export function packState(p: Pick<PackRow, "status" | "left" | "expiresOn">, today: string): { label: string; tone: "success" | "neutral" | "warning" } {
  if (p.status === "closed") return { label: "Closed", tone: "neutral" };
  if (p.left <= 0) return { label: "Used up", tone: "neutral" };
  if (p.expiresOn && p.expiresOn < today) return { label: "Ended", tone: "neutral" };
  if (p.expiresOn && p.expiresOn <= addDays(today, 14)) return { label: "Ends soon", tone: "warning" };
  return { label: "Active", tone: "success" };
}

/** "3 of 5 left", the pack's visits still to book. */
export const packLeftText = (p: Pick<PackRow, "left" | "visits">): string => `${Math.max(0, p.left)} of ${p.visits} left`;

/** The Packs list: open packs first (fewest visits left first, so the ones running out show), then the rest, newest first. */
export type PackFilter = "all" | "open" | "soon" | "inactive";
export function packList(rows: readonly PackRow[], { query = "", today, filter = "all" }: { query?: string; today: string; filter?: PackFilter }): PackRow[] {
  const q = plain(query.trim());
  const open = (p: PackRow) => packState(p, today).tone !== "neutral";
  return rows
    .filter(p => filter === "all" || (filter === "soon" ? packState(p, today).tone === "warning" : open(p) === (filter === "open")))
    .filter((p) => !q || [p.name, p.email, p.serviceName, p.last4].some((v) => plain(v || "").includes(q)))
    .sort((a, b) => filter === "soon" ? String(a.expiresOn).localeCompare(String(b.expiresOn)) : Number(open(b)) - Number(open(a)) || (open(a) ? a.left - b.left : String(b.paidAt || "").localeCompare(String(a.paidAt || ""))));
}

// ── The team's day (Services plan phase 4 part 2): one column per person ─────────────────────────────────────────

/** One card in a person's column: a visit, or everyone in one start of a class. `top`/`height` are minutes from the grid's start. */
export type TeamBlock = { key: string; start: string; end: string; serviceName: string; people: Booking[]; top: number; height: number; lane: number; lanes: number };
/** One column: a person (off that day or not), or the bookings nobody is named on. */
export type TeamColumn = { id: string; name: string; off: boolean; hours: HoursWindow[]; blocks: TeamBlock[] };
export type TeamDay = { startMin: number; endMin: number; columns: TeamColumn[]; count: number };
/** The column for bookings with no person on them (made before the team was listed, or by the owner for nobody). */
export const NOBODY = "";

const minutesOf = (hhmm: string): number => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

/**
 * A day laid out for the team view. Columns: every active person in team order, anyone switched off who still has
 * bookings that day, then "Not assigned" when a booking names nobody (or someone no longer listed). The grid runs from
 * the earliest opening (the shop's or a person's) to the latest close, stretched to fit every booking, in whole hours.
 * Cards that overlap in one column sit side by side (`lane` of `lanes`).
 */
export function teamDay(rows: readonly Booking[], settings: Pick<BookingSettings, "staff" | "hours" | "daysOff" | "specialHours">, day: string, zone: string): TeamDay {
  const shopOff = settings.daysOff.includes(day);
  const dayStart = zonedTime(day, "00:00", zone);
  const list = (byDay(rows, zone).get(day) || []);
  const staff = settings.staff || [];
  const known = new Set(staff.map((p) => p.id));
  const whose = (b: Booking) => (b.staffId && known.has(b.staffId) ? b.staffId : NOBODY);
  const columns: TeamColumn[] = staff
    .filter((p) => p.active || list.some((b) => b.staffId === p.id))
    .map((p) => {
      const hours = shopOff || p.daysOff.includes(day) ? [] : personHoursOn(settings, p, day);
      return { id: p.id, name: p.name, off: hours.length === 0, hours, blocks: [] };
    });
  if (list.some((b) => whose(b) === NOBODY)) columns.push({ id: NOBODY, name: "Not assigned", off: false, hours: [], blocks: [] });
  const minute = (iso: string) => Math.round((Date.parse(iso) - dayStart) / 60_000);
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of columns) for (const w of c.hours) { lo = Math.min(lo, minutesOf(w.start)); hi = Math.max(hi, minutesOf(w.end)); }
  if (!shopOff) for (const w of hoursOnDay(settings, day)) { lo = Math.min(lo, minutesOf(w.start)); hi = Math.max(hi, minutesOf(w.end)); }
  for (const b of list) { lo = Math.min(lo, minute(b.start)); hi = Math.max(hi, minute(b.end)); }
  if (!Number.isFinite(lo)) { lo = 9 * 60; hi = 17 * 60; }
  const startMin = Math.max(0, Math.floor(lo / 60) * 60);
  const endMin = Math.min(24 * 60, Math.max(startMin + 60, Math.ceil(hi / 60) * 60));
  for (const c of columns) {
    const mine = list.filter((b) => whose(b) === c.id);
    const groups = new Map<string, TeamBlock>();
    for (const b of mine) {
      const key = `${b.serviceId}|${b.start}`;
      const found = groups.get(key);
      if (found) { found.people.push(b); continue; }
      const top = Math.max(0, minute(b.start) - startMin);
      groups.set(key, { key, start: b.start, end: b.end, serviceName: b.serviceName, people: [b], top, height: Math.max(15, minute(b.end) - startMin - top), lane: 0, lanes: 1 });
    }
    const blocks = sideBySide([...groups.values()]);
    c.blocks = blocks;
  }
  return { startMin, endMin, columns, count: list.length };
}

/** Cards that overlap sit side by side: each takes the first lane free at its start; a cluster shares one width. Sorted by top. */
function sideBySide<T extends { top: number; height: number; lane: number; lanes: number }>(cards: T[]): T[] {
  const blocks = [...cards].sort((x, y) => x.top - y.top);
  let cluster: T[] = [];
  let clusterEnd = -1;
  const close = () => { const lanes = Math.max(1, ...cluster.map((x) => x.lane + 1)); for (const x of cluster) x.lanes = lanes; cluster = []; };
  for (const blk of blocks) {
    if (blk.top >= clusterEnd) { close(); clusterEnd = -1; }
    const busy = new Set(cluster.filter((x) => x.top + x.height > blk.top).map((x) => x.lane));
    let lane = 0;
    while (busy.has(lane)) lane += 1;
    blk.lane = lane;
    cluster.push(blk);
    clusterEnd = Math.max(clusterEnd, blk.top + blk.height);
  }
  close();
  return blocks;
}

// ── The week as an hour grid (bookings plan 4, step 1.1) ────────────────────────────────────────────────────────────

/** Four inks a card can wear; a person keeps theirs (team order), else the service does (services order). */
export const INKS = 4;
/** One card on the week grid: a visit, or everyone in one start of a class. `top`/`height` are minutes from the grid's start. */
export type WeekBlock = TeamBlock & { serviceId: string; places: number; ink: number };
export type WeekColumn = { day: string; closed: boolean; hours: HoursWindow[]; blocks: WeekBlock[] };
export type WeekGrid = { startMin: number; endMin: number; days: WeekColumn[] };

/**
 * The week on show as an hour grid: seven day columns, each booking placed by its time and length, overlapping ones side
 * by side, the people in one start of a class on one card. The grid runs from the week's earliest opening to its latest
 * close (the shop's or a person's), stretched to fit every booking, in whole hours; 9 to 5 when nothing is set.
 */
export function weekGrid(rows: readonly Booking[], settings: Pick<BookingSettings, "staff" | "hours" | "daysOff" | "specialHours">, services: readonly { id: string; places?: number }[], monday: string, zone: string): WeekGrid {
  const groups = byDay(rows, zone);
  const staffInk = new Map((settings.staff || []).map((p, i) => [p.id, i % INKS]));
  const serviceInk = new Map(services.map((sv, i) => [sv.id, i % INKS]));
  const placesOf = (id: string) => services.find((sv) => sv.id === id)?.places || 1;
  let lo = Infinity;
  let hi = -Infinity;
  const days = weekDays(monday).map((day) => {
    const shut = settings.daysOff.includes(day);
    const hours = shut ? [] : hoursOnDay(settings, day);
    for (const w of hours) { lo = Math.min(lo, minutesOf(w.start)); hi = Math.max(hi, minutesOf(w.end)); }
    if (!shut) for (const p of settings.staff || []) if (p.active && (p.ownHours || p.specialHours?.length) && !p.daysOff.includes(day)) for (const w of personHoursOn(settings, p, day)) { lo = Math.min(lo, minutesOf(w.start)); hi = Math.max(hi, minutesOf(w.end)); }
    const dayStart = zonedTime(day, "00:00", zone);
    const list = groups.get(day) || [];
    for (const b of list) { lo = Math.min(lo, (Date.parse(b.start) - dayStart) / 60_000); hi = Math.max(hi, (Date.parse(b.end) - dayStart) / 60_000); }
    return { day, closed: hours.length === 0, hours, list, dayStart };
  });
  if (!Number.isFinite(lo)) { lo = 9 * 60; hi = 17 * 60; }
  const startMin = Math.max(0, Math.floor(lo / 60) * 60);
  const endMin = Math.min(24 * 60, Math.max(startMin + 60, Math.ceil(hi / 60) * 60));
  return {
    startMin, endMin,
    days: days.map(({ day, closed, hours, list, dayStart }) => {
      const minute = (iso: string) => Math.round((Date.parse(iso) - dayStart) / 60_000);
      const cards = new Map<string, WeekBlock>();
      for (const b of list) {
        const places = placesOf(b.serviceId);
        const key = places > 1 ? `${b.serviceId}|${b.start}` : b.partIndex ? `${b.id}~p${b.partIndex}` : b.id;
        const found = cards.get(key);
        if (found) { found.people.push(b); continue; }
        const top = Math.max(0, minute(b.start) - startMin);
        const ink = b.staffId && staffInk.has(b.staffId) ? staffInk.get(b.staffId)! : serviceInk.get(b.serviceId) ?? 0;
        cards.set(key, { key, start: b.start, end: b.end, serviceId: b.serviceId, serviceName: b.serviceName, places, people: [b], top, height: Math.max(15, minute(b.end) - startMin - top), lane: 0, lanes: 1, ink });
      }
      return { day, closed, hours, blocks: sideBySide([...cards.values()]) };
    }),
  };
}

/** A place held for someone on the waiting list, laid out as a card of its own on the week grid. */
export type HeldCard = { hold: HeldPlace; top: number; height: number; lane: number; lanes: number };

/**
 * A day's bookings laid out again with the places held for the waiting list, so a held place sits beside a booking at the
 * same time and never on top of it (at the same start the booking keeps the left). A held place is half an hour tall.
 */
export function withHeldPlaces(blocks: readonly WeekBlock[], holds: readonly HeldPlace[], minute: (iso: string) => number): { blocks: WeekBlock[]; held: HeldCard[] } {
  const cards = blocks.map((blk) => ({ ...blk }));
  const held = holds.map((hold): HeldCard => ({ hold, top: Math.max(0, minute(hold.heldStart)), height: 30, lane: 0, lanes: 1 }));
  sideBySide<WeekBlock | HeldCard>([...cards, ...held]);
  return { blocks: cards, held };
}

/** A stretch of blocked time drawn on a calendar column: where it sits (minutes from the grid's top) and whose it is. */
export type BlockedBand = { block: TimeBlock; top: number; height: number; who: string };

const clockMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

/**
 * The owner's blocked time on one day, cut to the grid (plan 4, 1.3). `staffId` null is the week (every block, a person's
 * named on it); a person's id is their Team day column (the whole shop's blocks and their own); "" is the unassigned column.
 */
export function blockedBands(blocks: readonly TimeBlock[] | undefined, day: string, startMin: number, endMin: number,
  staff: readonly Pick<StaffMember, "id" | "name">[] = [], staffId: string | null = null): BlockedBand[] {
  const out: BlockedBand[] = [];
  for (const block of blocks || []) {
    if (!blockOn(block, day)) continue;
    if (staffId !== null && block.staffId && block.staffId !== staffId) continue;
    const from = Math.max(startMin, clockMin(block.start));
    const to = Math.min(endMin, clockMin(block.end));
    if (to <= from) continue;
    const who = block.staffId ? staff.find((p) => p.id === block.staffId)?.name || "Someone who left" : "Everyone";
    out.push({ block, top: from - startMin, height: to - from, who });
  }
  return out.sort((a, b) => a.top - b.top);
}

/** How a block repeats, in a few words: "Tue 24 Nov" or "Every Tuesday, until 15 Dec". */
export function blockWhen(b: TimeBlock): string {
  if (!b.weekly) return b.to ? `${dayText(b.day, "long")} to ${dayText(b.to, "long")}` : dayText(b.day, "long");
  const until = b.until ? `, until ${dayText(b.until)}` : "";
  const on = b.days?.length ? [...b.days].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)) : [new Date(`${b.day}T12:00:00Z`).getUTCDay()];
  if (on.length === 7) return `Every day${until}`;
  const names = on.map((d) => (on.length === 1 ? WEEKDAYS[d] : WEEKDAYS[d].slice(0, 3)));
  return `Every ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]}${until}`;
}

/** A block's hours: "All day" or "12:30 PM to 1:15 PM". */
export function blockHours(b: Pick<TimeBlock, "start" | "end">): string {
  if (b.start === "00:00" && b.end === "24:00") return "All day";
  return `${hourLabel(clockMin(b.start))} to ${hourLabel(clockMin(b.end))}`;
}

/** The start a tap on an empty part of a day column asks for: the minute rounded down to a quarter hour, as a time. */
export function tappedTime(day: string, minuteOfDay: number, zone: string): string {
  const m = Math.max(0, Math.min(24 * 60 - 15, Math.floor(minuteOfDay / 15) * 15));
  return new Date(zonedTime(day, `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, zone)).toISOString();
}

/** "9 AM", "12 PM", "1:30 PM" for a minute of the day on the grid's edge. */
export function hourLabel(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Team pay (Services plan 2, extras): for one month (YYYY-MM, the shop's own days), each person's visits, what their
 * bookings took before tax (`moneyKept` less the tax in it, so a kept fee or deposit counts and refunds come off), their
 * commission on that at their own share, and their tips. Worked out to show, never paid from here. A booking with no
 * person goes on an "Not given to anyone" line; a person removed since keeps their name from the booking.
 */
export type PayLine = {
  id: string; name: string; visits: number; takenMinor: number; percent: number; commissionMinor: number; tipsMinor: number;
  /** A higher share above an amount a month (plan 4, 4.4). */
  steps: CommissionStep[];
  /** Product used on their visits this month (plan 4, 4.5), taken off their takings before commission. */
  costMinor: number;
  /** Clock in and out (plan 4, 4.2): minutes on the clock this month, their hourly rate and what that comes to. */
  minutes: number; hourlyMinor: number; wagesMinor: number;
};
export type TeamPay = { month: string; people: PayLine[]; takenMinor: number; costMinor: number; commissionMinor: number; tipsMinor: number; minutes: number; wagesMinor: number };

/** A pay line for someone on the clock with no Team & rooms entry (a front desk): keyed by their email. */
export const CLOCK_ONLY = "clock:";

export function teamPay(rows: readonly Booking[], staff: readonly StaffMember[], zone: string, month: string, now = Date.now(), shifts: readonly Shift[] = [], services: readonly Pick<BookingService, "id" | "costMinor">[] = []): TeamPay {
  const costOf = (serviceId: string | undefined) => Math.max(0, services.find((x) => x.id === serviceId)?.costMinor || 0);
  const lines = new Map<string, PayLine>();
  const line = (id: string, name: string, percent: number, hourlyMinor = 0, steps: CommissionStep[] = []) => {
    if (!lines.has(id)) lines.set(id, { id, name, visits: 0, takenMinor: 0, percent, steps, costMinor: 0, commissionMinor: 0, tipsMinor: 0, minutes: 0, hourlyMinor, wagesMinor: 0 });
    return lines.get(id)!;
  };
  for (const p of staff) line(p.id, p.name, commissionOf(p.commissionPercent), hourlyOf(p.hourlyMinor), cleanCommissionSteps(p.commissionSteps));
  for (const b of rows) {
    if (b.status === "held" || b.status === "requested" || dayOf(Date.parse(b.start), zone).slice(0, 7) !== month) continue;
    const kept = moneyKept(b);
    const taken = kept - taxIn(b, kept);
    const tips = tipTaken(b);
    // A visit with several services shares its money by each service's price (plan 4, 2.1); each person counts it once.
    const shares = visitShares(b);
    const counted = new Set<string>();
    // Product used counts once the visit happened (not a no-show or a cancel): each service's own cost, on whoever did it.
    const happened = b.status === "confirmed" && !b.noShow && Date.parse(b.start) <= now;
    const serviceIds = [b.serviceId, ...(b.parts || []).map((x) => x.serviceId)];
    shares.forEach((sh, i) => {
      const id = sh.staffId || NOBODY;
      const l = line(id, id ? sh.staffName || "Someone no longer listed" : "Not given to anyone", 0);
      // Rounded shares, with the last taking what is left so the total never drifts by a cent.
      const part = (total: number) => i === shares.length - 1 ? total - shares.slice(0, -1).reduce((n, x) => n + Math.round(total * x.share), 0) : Math.round(total * sh.share);
      l.takenMinor += part(taken);
      l.tipsMinor += part(tips);
      // A visit counts once it has started; later ones this month aren't visits yet.
      if (happened) l.costMinor += costOf(serviceIds[i]);
      if (!counted.has(id) && happened) { l.visits += 1; counted.add(id); }
    });
  }
  // Hours on the clock: on the person's own line when their entry has their sign-in email, else a line of their own.
  for (const s of shifts) {
    // A clock-out left open too long counts nothing until the owner adds the finish time (Hours worked flags it).
    if (s.day.slice(0, 7) !== month || forgotten(s, now)) continue;
    const p = staff.find((x) => (s.staffId && x.id === s.staffId) || (x.email && x.email.toLowerCase() === s.email));
    const l = p ? line(p.id, p.name, commissionOf(p.commissionPercent), hourlyOf(p.hourlyMinor)) : line(`${CLOCK_ONLY}${s.email}`, s.name || s.email, 0);
    l.minutes += shiftMinutes(s, now);
  }
  const people = [...lines.values()]
    .filter((l) => l.visits || l.takenMinor || l.tipsMinor || l.minutes || staff.some((p) => p.id === l.id && p.active))
    .map((l) => ({ ...l, commissionMinor: l.id && !l.id.startsWith(CLOCK_ONLY) ? commissionFor(l.takenMinor - l.costMinor, l.percent, l.steps) : 0, wagesMinor: Math.round((l.minutes * l.hourlyMinor) / 60) }))
    .sort((a, b) => Number(!a.id) - Number(!b.id) || b.takenMinor - a.takenMinor || b.minutes - a.minutes || a.name.localeCompare(b.name));
  const sum = (k: "takenMinor" | "costMinor" | "commissionMinor" | "tipsMinor" | "minutes" | "wagesMinor") => people.reduce((n, l) => n + l[k], 0);
  return { month, people, takenMinor: sum("takenMinor"), costMinor: sum("costMinor"), commissionMinor: sum("commissionMinor"), tipsMinor: sum("tipsMinor"), minutes: sum("minutes"), wagesMinor: sum("wagesMinor") };
}

/** The pay report as spreadsheet rows (amounts as plain numbers in the shop's currency). */
export function teamPayRows(pay: TeamPay): string[][] {
  const money = (minor: number) => (minor / 100).toFixed(2);
  const hours = (minutes: number) => (minutes / 60).toFixed(2);
  // Hours columns only once someone is on the clock or has an hourly rate, so a shop without them keeps its old sheet.
  const clock = pay.people.some((l) => l.minutes || l.hourlyMinor);
  const extra = (l: { minutes: number; hourlyMinor?: number; wagesMinor: number }, total = false) => clock ? [hours(l.minutes), total ? "" : l.hourlyMinor ? money(l.hourlyMinor) : "", money(l.wagesMinor)] : [];
  const all = (l: { commissionMinor: number; tipsMinor: number; wagesMinor: number }) => money(l.commissionMinor + l.tipsMinor + (clock ? l.wagesMinor : 0));
  // A product used column only once a service has a cost (plan 4, 4.5).
  const used = pay.costMinor > 0;
  const cost = (l: { costMinor: number }) => used ? [money(l.costMinor)] : [];
  return [
    ["Person", "Visits", "Taken before tax", ...(used ? ["Product used"] : []), "Commission %", "Commission", "Tips", ...(clock ? ["Hours", "Hourly rate", "Hourly pay", "Total pay"] : ["Commission and tips"])],
    ...pay.people.map((l) => [l.name, String(l.visits), money(l.takenMinor), ...cost(l), l.id && !l.id.startsWith(CLOCK_ONLY) ? [String(l.percent), ...l.steps.map((x) => `${x.percent} over ${money(x.overMinor)}`)].join(", then ") : "", money(l.commissionMinor), money(l.tipsMinor), ...extra(l), all(l)]),
    ["Total", String(pay.people.reduce((n, l) => n + l.visits, 0)), money(pay.takenMinor), ...cost(pay), "", money(pay.commissionMinor), money(pay.tipsMinor), ...extra(pay, true), all(pay)],
  ];
}


/**
 * Share your booking page (Beta, Services plan 2 extras): the link that opens the booking page, a service already picked
 * (`service`), and a person (`with`), as the booking page reads them (`wantedFromSearch` in features/site/bookTimeRules).
 */
export function bookingShareLink(pageUrl: string, pick: { service?: string; person?: string; from?: BookingChannel } = {}): string {
  const url = new URL(pageUrl);
  if (pick.service) url.searchParams.set("service", pick.service);
  if (pick.person) url.searchParams.set("with", pick.person);
  if (pick.from) url.searchParams.set("from", pick.from);
  return url.toString();
}

/**
 * Where to put the booking link on each place clients find the shop (plan 4, 2.7). Each gets its own link, so Figures
 * can say where bookings came from. The steps name what each site calls the place today.
 */
export const SOCIAL_PLACES: { from: Extract<BookingChannel, "instagram" | "tiktok" | "facebook" | "google">; name: string; where: string; steps?: string[] }[] = [
  // Most clients arrive from an Instagram tap on a phone (Booking menu plan, part 4): three steps, in Instagram's own words.
  { from: "instagram", name: "Instagram", where: "Most clients find a salon or studio here. Three steps:", steps: [
    "Copy your Instagram link below.",
    "In Instagram, tap Edit profile, then Links, then Add external link. Paste it and call it Book a time.",
    "In a story, add a Link sticker with the same link, so people can book straight from it.",
  ] },
  { from: "tiktok", name: "TikTok", where: "Put your link page in your TikTok profile:", steps: [
    "Copy your TikTok link below.",
    "In TikTok, tap Edit profile, then Website, and paste the link.",
  ] },
  { from: "facebook", name: "Facebook", where: "On your Page, Edit action button, then Book now, then Link to website. Paste the link." },
  { from: "google", name: "Google", where: "In your Business Profile, Edit profile, then Booking links. Paste the link so it shows on Search and Maps." },
];

/** The shop's link page (/links), optionally tagged with `from=<channel>`. */
export function linksHubUrl(bookPageUrl: string, from?: BookingChannel): string {
  const url = new URL(bookPageUrl);
  url.pathname = url.pathname.replace(/\/book\/?$/, "/links");
  if (from) url.searchParams.set("from", from);
  return url.toString();
}

/** CSV rows for the Figures › Channel ROI table. */
export function channelRoiCsvRows(
  rows: ReadonlyArray<{ label: string; visits: number; bookings: number; conversionPercent: number; revenueMinor: number; avgTicketMinor: number }>,
): string[][] {
  return [
    ["Channel", "Visits", "Bookings", "Conversion %", "Revenue", "Average ticket"],
    ...rows.map((r) => [
      r.label,
      String(r.visits),
      String(r.bookings),
      `${r.conversionPercent}%`,
      (r.revenueMinor / 100).toFixed(2),
      (r.avgTicketMinor / 100).toFixed(2),
    ]),
  ];
}

/** "On your website, from Instagram": how a booking was made, for the booking's details. */
export function bookedThrough(b: Pick<Booking, "source" | "cameFrom" | "walkIn">): string {
  if (b.walkIn) return "At the desk";
  if (b.source === "admin" || b.source === "desk") return "By you";
  const from = bookingChannel(b.cameFrom);
  return from ? `On your website, from ${from === "qr" ? "the QR code" : from === "button" ? "your Book now button" : CHANNEL_NAMES[from]}` : "On your website";
}

const htmlText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * A Book now button to paste into another website: a link that opens the booking page in a new tab. Its look is written
 * into the button so it works on any website. With `overlayScript` (the shop's /book-button.js, plan 4 step 2.6) the
 * link is marked and the script comes after it: a click on a computer then opens booking on top of that website, and
 * without the script (or on a phone) it is still the same plain link.
 */
export function bookButtonHtml(link: string, label: string, look: "dark" | "light" = "dark", overlayScript = ""): string {
  const colours = look === "dark" ? "background:#111111;color:#ffffff;border:2px solid #111111" : "background:#ffffff;color:#111111;border:2px solid #111111";
  const mark = overlayScript ? " data-book-overlay" : "";
  const button = `<a href="${htmlText(link)}"${mark} target="_blank" rel="noopener" style="display:inline-block;padding:12px 24px;border-radius:999px;${colours};font:600 16px/1.2 system-ui,sans-serif;text-decoration:none">${htmlText(label.trim() || "Book now")}</a>`;
  return overlayScript ? `${button}\n<script src="${htmlText(overlayScript)}" async></script>` : button;
}

/**
 * A poster to print for the window, the till or a flyer (plan 4, 2.7): the shop's name, the owner's big words, what the
 * code opens and the QR code large enough to scan from a step away, with the address under it for anyone without a
 * camera. Black on white, one page, the printer's own margins. Every word is the owner's or ours, made safe here.
 */
export function bookingPosterHtml(p: { shop: string; heading: string; what: string; qr: string; link: string }): string {
  const shown = p.link.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${htmlText(p.heading || "Book online")}</title><style>
@page { margin: 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #ffffff; color: #111111; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
main { min-height: calc(100vh - 2px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8mm; text-align: center; }
.shop { margin: 0; font-size: 16pt; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
h1 { margin: 0; font-size: 54pt; line-height: 1.02; font-weight: 800; letter-spacing: -0.02em; max-width: 16ch; }
.what { margin: 0; font-size: 20pt; line-height: 1.3; }
img { width: 110mm; height: 110mm; image-rendering: pixelated; border: 2px solid #111111; border-radius: 6mm; padding: 6mm; }
.scan { margin: 0; font-size: 15pt; font-weight: 600; }
.link { margin: 0; font: 12pt/1.4 ui-monospace, Menlo, monospace; overflow-wrap: anywhere; max-width: 150mm; }
</style></head><body><main>
${p.shop.trim() ? `<p class="shop">${htmlText(p.shop.trim())}</p>` : ""}
<h1>${htmlText(p.heading.trim() || "Book online")}</h1>
${p.what.trim() ? `<p class="what">${htmlText(p.what.trim())}</p>` : ""}
<img src="${htmlText(p.qr)}" alt="QR code">
<p class="scan">Scan with your phone's camera</p>
<p class="link">${htmlText(shown)}</p>
</main></body></html>`;
}

/** The Book button's script on the shop's own address (public/book-button.js), from the booking page's address. */
export function bookButtonScript(pageUrl: string): string {
  return new URL("/book-button.js", pageUrl).toString();
}

// ── Dragging on the calendar (bookings plan 4, step 1.2) ─────────────────────────────────────────────────────────────

/** How far a drag goes before it counts (a smaller wobble is a click). */
export const DRAG_SLOP_PX = 5;
/** A drag moves or stretches in quarter hours. */
export const DRAG_STEP_MIN = 15;

/**
 * Where a dragged booking lands: `move` keeps its length and shifts its start by the drag (to another day too), `stretch`
 * keeps its start and changes its length (never under a quarter hour or past 12 hours). The drag is snapped to quarter
 * hours, so a booking at 10:10 moved down an hour lands at 11:10. Times are the shop's.
 */
export function draggedTo(b: { start: string; minutes: number }, toDay: string, deltaMin: number, mode: "move" | "stretch", zone: string): { start: string; minutes: number } {
  const step = Math.round(deltaMin / DRAG_STEP_MIN) * DRAG_STEP_MIN;
  if (mode === "stretch") return { start: b.start, minutes: Math.max(DRAG_STEP_MIN, Math.min(720, b.minutes + step)) };
  const fromDay = dayOf(Date.parse(b.start), zone);
  const minuteOfDay = Math.round((Date.parse(b.start) - zonedTime(fromDay, "00:00", zone)) / 60_000);
  const m = Math.max(0, Math.min(24 * 60 - DRAG_STEP_MIN, minuteOfDay + step));
  const hhmm = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { start: new Date(zonedTime(toDay, hhmm, zone)).toISOString(), minutes: b.minutes };
}

/** A booking the owner may drag: one person's confirmed visit (not a class or a course) that hasn't ended. */
export const draggable = (b: Pick<Booking, "status" | "end"> & { course?: unknown; parts?: unknown[] | null; whole?: unknown }, places: number, nowMs: number): boolean =>
  b.status === "confirmed" && !b.course && !b.parts?.length && !b.whole && places <= 1 && Date.parse(b.end) > nowMs;

// ── Processing time (bookings plan 4, step 1.5) ──────────────────────────────────────────────────────────────────────

/**
 * Where a booking's processing time sits inside its card on the calendar, as shares of the card's height (`heightMin`
 * minutes tall), or null when it has none.
 */
export function processingBand(b: Pick<Booking, "minutes" | "processAfter" | "processMinutes">, heightMin: number): { top: string; height: string } | null {
  const gap = processingStretch(b, 0);
  if (!gap || heightMin <= 0) return null;
  const from = gap.start / 60_000;
  const to = Math.min(heightMin, gap.end / 60_000);
  if (to <= from) return null;
  return { top: `${(from / heightMin) * 100}%`, height: `${((to - from) / heightMin) * 100}%` };
}

/** "Processing 30 min, from 45 min in" for the booking drawer and the service list, or "". */
export function processingText(s: { minutes: number; processAfter?: number; processMinutes?: number }): string {
  return processingStretch(s, 0) ? `Processing ${s.processMinutes} min, from ${s.processAfter} min in` : "";
}

/**
 * Requests waiting for the owner's answer (plan 4, 2.5), the one to answer soonest first. A request whose answer time
 * has passed is left out: the sweep lets it go within minutes.
 */
export function requestsWaiting(rows: readonly Booking[], nowMs: number): Booking[] {
  const by = (b: Booking) => Date.parse(b.answerBy || b.start);
  return rows.filter((b) => b.status === "requested" && by(b) > nowMs).sort((a, b) => by(a) - by(b) || a.start.localeCompare(b.start));
}

/** "Answer within 5 hours", "Answer within 40 minutes": how long the owner has left to answer a request. */
export function answerWithin(b: Pick<Booking, "answerBy" | "start">, nowMs: number): string {
  const left = Math.max(0, Date.parse(b.answerBy || b.start) - nowMs);
  const minutes = Math.max(1, Math.round(left / 60_000));
  if (minutes < 60) return `Answer within ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round(minutes / 60);
  return `Answer within ${hours} hour${hours === 1 ? "" : "s"}`;
}

/** Coming up (plan 4, 5.1): how far ahead the owner can look. */
export const FUTURE_WINDOWS = [30, 60, 90] as const;
export type FutureDays = (typeof FUTURE_WINDOWS)[number];
export type FutureWindow = {
  days: FutureDays;
  /** Confirmed bookings still to come in the window, and requests waiting for the owner's answer. */
  count: number; waiting: number;
  /** What the confirmed ones are worth, what is already paid (card, deposit, gift card, pack) and what is left to take. */
  valueMinor: number; paidMinor: number; dueMinor: number;
  /** The fullest day in the window, or null when nothing is booked. */
  busiest: { day: string; count: number } | null;
};
export type FutureFigures = { windows: FutureWindow[]; weeks: { monday: string; count: number; valueMinor: number }[] };

/** The bookings to come in the next `days` shop days from `today` (today counts): confirmed or waiting, start not passed. */
export function futureList(rows: readonly Booking[], zone: string, today: string, nowMs: number, days: number): Booking[] {
  const end = addDays(today, days);
  return rows
    .filter((b) => (b.status === "confirmed" || b.status === "requested") && Date.parse(b.start) >= nowMs)
    .filter((b) => { const d = dayOf(Date.parse(b.start), zone); return d >= today && d < end; })
    .sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * The next 30, 60 and 90 days at a glance (plan 4, 5.1): bookings, what they are worth, what is paid and what is still to
 * take, the fullest day, and the next 13 weeks week by week. A request counts as waiting, never as booked money.
 */
export function futureFigures(rows: readonly Booking[], zone: string, today: string, nowMs: number): FutureFigures {
  const all = futureList(rows, zone, today, nowMs, 90);
  const windows = FUTURE_WINDOWS.map((days): FutureWindow => {
    const end = addDays(today, days);
    const inside = all.filter((b) => dayOf(Date.parse(b.start), zone) < end);
    const booked = inside.filter((b) => b.status === "confirmed");
    const perDay = new Map<string, number>();
    for (const b of booked) { const d = dayOf(Date.parse(b.start), zone); perDay.set(d, (perDay.get(d) || 0) + 1); }
    let busiest: FutureWindow["busiest"] = null;
    for (const [day, count] of [...perDay].sort((a, b) => a[0].localeCompare(b[0]))) if (!busiest || count > busiest.count) busiest = { day, count };
    const valueMinor = booked.reduce((n, b) => n + (b.priceMinor || 0), 0);
    const dueMinor = booked.reduce((n, b) => n + balanceDue(b), 0);
    return { days, count: booked.length, waiting: inside.length - booked.length, valueMinor, paidMinor: valueMinor - dueMinor, dueMinor, busiest };
  });
  const first = weekStartOf(today);
  const weeks = Array.from({ length: 13 }, (_, i) => ({ monday: addDays(first, i * 7), count: 0, valueMinor: 0 }));
  for (const b of all) {
    if (b.status !== "confirmed") continue;
    const w = weeks.find((x) => x.monday === weekStartOf(dayOf(Date.parse(b.start), zone)));
    if (w) { w.count++; w.valueMinor += b.priceMinor || 0; }
  }
  return { windows, weeks };
}

/** The coming-up list as spreadsheet rows, a header first: one row per booking, money in the shop's units. */
export function futureRows(list: readonly Booking[], zone: string): string[][] {
  const money = (minor: number) => (minor / 100).toFixed(2);
  return [
    ["Day", "Time", "Client", "Email", "Phone", "Service", "With", "Status", "Price", "Paid", "To pay"],
    ...list.map((b) => {
      const due = b.status === "confirmed" ? balanceDue(b) : 0;
      return [dayOf(Date.parse(b.start), zone), timeText(b.start, zone), plainCell(b.customer.name), plainCell(b.customer.email), plainCell(b.customer.phone || ""), visitName(b), b.staffName || "",
        b.status === "requested" ? "Waiting for your answer" : "Booked", money(b.priceMinor || 0), money(b.status === "confirmed" ? (b.priceMinor || 0) - due : 0), money(due)];
    }),
  ];
}

/** Team performance (plan 4, 5.2): one person's figures over a stretch of days. */
export type PerformanceLine = {
  id: string; name: string;
  /** Visits that happened (started, not a no-show), and what they took before tax, with the average per visit. */
  visits: number; takenMinor: number; perVisitMinor: number;
  /** Minutes of their own part of those visits. */
  minutes: number;
  /** Different clients they saw, and how many of their visits were followed by another booking from that client. */
  clients: number; rebooked: number; rebookPercent: number | null;
  /** Bookings with them the client didn't turn up for, and that as a share of those due to happen. */
  noShows: number; noShowPercent: number | null;
};
export type TeamPerformance = { people: PerformanceLine[]; total: PerformanceLine };

/** The three stretches Team performance offers: this month so far, last month, the last three months. */
export const PERFORMANCE_SPANS = ["month", "last", "quarter"] as const;
export type PerformanceSpan = (typeof PERFORMANCE_SPANS)[number];
export const SPAN_NAMES: Record<PerformanceSpan, string> = { month: "This month", last: "Last month", quarter: "Last 3 months" };
/** The days a stretch covers: `from` included, `to` left out, as YYYY-MM-DD shop days. */
export function spanDays(span: PerformanceSpan, today: string): { from: string; to: string } {
  const first = `${today.slice(0, 7)}-01`;
  const monthBack = (day: string, n: number) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };
  if (span === "month") return { from: first, to: addDays(today, 1) };
  if (span === "last") return { from: monthBack(first, 1), to: first };
  return { from: monthBack(first, 2), to: addDays(today, 1) };
}

/**
 * How each person did over `from`–`to` (plan 4, 5.2). Money and visits are shared the same way as Team pay (each part of
 * a visit with several services goes to whoever did it). "Rebooked" counts a visit when the same client has a later
 * booking (with anyone) that isn't cancelled, so `rows` should run some months past `to`.
 */
export function teamPerformance(rows: readonly Booking[], staff: readonly Pick<StaffMember, "id" | "name" | "active">[], zone: string, from: string, to: string, nowMs: number): TeamPerformance {
  const lines = new Map<string, PerformanceLine & { emails: Set<string> }>();
  const line = (id: string, name: string) => {
    if (!lines.has(id)) lines.set(id, { id, name, visits: 0, takenMinor: 0, perVisitMinor: 0, minutes: 0, clients: 0, rebooked: 0, rebookPercent: null, noShows: 0, noShowPercent: null, emails: new Set() });
    return lines.get(id)!;
  };
  for (const p of staff) if (p.active) line(p.id, p.name);
  const email = (b: Booking) => String(b.customer?.email || "").trim().toLowerCase();
  // Each client's later bookings, to tell whether a visit was followed by another one.
  const starts = new Map<string, number[]>();
  for (const b of rows) {
    if (b.status === "cancelled" || b.status === "held" || !email(b)) continue;
    const list = starts.get(email(b)) || [];
    list.push(Date.parse(b.start));
    starts.set(email(b), list);
  }
  for (const b of rows) {
    if (b.status !== "confirmed") continue;
    const day = dayOf(Date.parse(b.start), zone);
    if (day < from || day >= to) continue;
    const startMs = Date.parse(b.start);
    if (startMs > nowMs) continue;
    const kept = moneyKept(b);
    const taken = kept - taxIn(b, kept);
    const shares = visitShares(b);
    const parts = b.parts || [];
    const came = !b.noShow;
    const again = (starts.get(email(b)) || []).some((t) => t > startMs);
    const seen = new Set<string>();
    shares.forEach((sh, i) => {
      const id = sh.staffId || NOBODY;
      const l = line(id, id ? sh.staffName || "Someone no longer listed" : "Not given to anyone");
      const part = i === shares.length - 1 ? taken - shares.slice(0, -1).reduce((n, x) => n + Math.round(taken * x.share), 0) : Math.round(taken * sh.share);
      l.takenMinor += part;
      if (seen.has(id)) return;
      seen.add(id);
      if (!came) { l.noShows += 1; return; }
      l.visits += 1;
      l.minutes += i === 0 ? (parts.length ? Math.max(0, Math.round((Date.parse(parts[0].start) - startMs) / 60_000)) : b.minutes) : parts[i - 1]?.minutes || 0;
      if (email(b)) l.emails.add(email(b));
      if (again) l.rebooked += 1;
    });
  }
  const finish = (l: PerformanceLine & { emails?: Set<string> }): PerformanceLine => {
    const { emails, ...rest } = l;
    return { ...rest, clients: emails ? emails.size : l.clients,
      perVisitMinor: l.visits ? Math.round(l.takenMinor / l.visits) : 0,
      rebookPercent: l.visits ? Math.round((l.rebooked / l.visits) * 100) : null,
      noShowPercent: l.visits + l.noShows ? Math.round((l.noShows / (l.visits + l.noShows)) * 100) : null };
  };
  const all = [...lines.values()];
  const people = all.filter((l) => l.visits || l.noShows || l.takenMinor || staff.some((p) => p.id === l.id && p.active))
    .map(finish)
    .sort((a, b) => (a.id === NOBODY ? 1 : 0) - (b.id === NOBODY ? 1 : 0) || b.takenMinor - a.takenMinor || a.name.localeCompare(b.name));
  const everyone = new Set(all.flatMap((l) => [...l.emails]));
  const sum = (k: "visits" | "takenMinor" | "minutes" | "rebooked" | "noShows") => people.reduce((n, l) => n + l[k], 0);
  const total = finish({ id: "total", name: "Everyone", visits: sum("visits"), takenMinor: sum("takenMinor"), perVisitMinor: 0, minutes: sum("minutes"), clients: everyone.size, rebooked: sum("rebooked"), rebookPercent: null, noShows: sum("noShows"), noShowPercent: null });
  return { people, total };
}

/** Team performance as spreadsheet rows: a header, each person, then everyone. */
export function performanceRows(perf: TeamPerformance): string[][] {
  const money = (minor: number) => (minor / 100).toFixed(2);
  const pct = (n: number | null) => (n === null ? "" : String(n));
  const row = (l: PerformanceLine) => [l.name, String(l.visits), money(l.takenMinor), money(l.perVisitMinor), (l.minutes / 60).toFixed(2), String(l.clients), pct(l.rebookPercent), String(l.noShows), pct(l.noShowPercent)];
  return [["Person", "Visits", "Taken before tax", "Per visit", "Hours booked", "Clients", "Rebooked %", "No-shows", "No-show %"], ...perf.people.map(row), row(perf.total)];
}

/** One client's no-shows in the no-show report (plan 4, 5.3). */
export type NoShowClient = { email: string; name: string; phone: string; count: number; lastDay: string; keptMinor: number };
export type NoShowReport = {
  /** Bookings due in the stretch (confirmed, time passed) and how many of them were no-shows. */
  due: number; count: number; percent: number | null;
  /** The price of the missed visits not covered, and what was kept anyway (a deposit, card payment or missed-visit fee). */
  lostMinor: number; keptMinor: number;
  /** Who missed, most first; `repeat` counts clients with two or more. */
  clients: NoShowClient[]; repeat: number;
  /** No-shows by weekday, Monday first. */
  weekdays: { day: string; count: number }[];
};

/**
 * The no-show report (plan 4, 5.3): over `from`–`to`, how many booked visits didn't happen because the client didn't come,
 * what that cost and what was kept, which clients miss (repeat ones first) and which weekdays they fall on.
 */
export function noShowReport(rows: readonly Booking[], zone: string, from: string, to: string, nowMs: number): NoShowReport {
  let due = 0, count = 0, lostMinor = 0, keptMinor = 0;
  const clients = new Map<string, NoShowClient>();
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const b of rows) {
    if (b.status !== "confirmed" || Date.parse(b.start) > nowMs) continue;
    const day = dayOf(Date.parse(b.start), zone);
    if (day < from || day >= to) continue;
    due++;
    if (!b.noShow) continue;
    count++;
    const kept = moneyKept(b);
    keptMinor += kept;
    lostMinor += Math.max(0, (b.priceMinor || 0) - kept);
    weekdays[(weekdayOf(day) + 6) % 7]++;
    const key = String(b.customer?.email || b.customer?.name || b.id).trim().toLowerCase();
    const c = clients.get(key) || { email: b.customer?.email || "", name: b.customer?.name || "", phone: b.customer?.phone || "", count: 0, lastDay: "", keptMinor: 0 };
    c.count++; c.keptMinor += kept;
    if (day > c.lastDay) { c.lastDay = day; c.name = b.customer?.name || c.name; c.phone = b.customer?.phone || c.phone; }
    clients.set(key, c);
  }
  const list = [...clients.values()].sort((a, b) => b.count - a.count || b.lastDay.localeCompare(a.lastDay) || a.name.localeCompare(b.name));
  return { due, count, percent: due ? Math.round((count / due) * 100) : null, lostMinor, keptMinor, clients: list, repeat: list.filter((c) => c.count >= 2).length,
    weekdays: [1, 2, 3, 4, 5, 6, 0].map((d, i) => ({ day: WEEKDAYS[d], count: weekdays[i] })) };
}

/** The no-show list as spreadsheet rows. */
export function noShowRows(r: NoShowReport): string[][] {
  return [["Client", "Email", "Phone", "No-shows", "Last one", "Kept"], ...r.clients.map((c) => [plainCell(c.name), plainCell(c.email), plainCell(c.phone), String(c.count), c.lastDay, (c.keptMinor / 100).toFixed(2)])];
}

export type CalendarView = "week" | "day" | "month" | "list";

/** First day ("YYYY-MM-01") of the month containing `day`. */
export function monthStartOf(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Moves `monthStart` ("YYYY-MM-01") forward or backward by `delta` months. */
export function shiftMonth(monthStart: string, delta: number): string {
  const y = Number(monthStart.slice(0, 4));
  const m = Number(monthStart.slice(5, 7)) - 1;
  const d = new Date(Date.UTC(y, m + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** Human label for a month ("May 2026"). */
export function monthLabel(monthStart: string): string {
  const y = Number(monthStart.slice(0, 4));
  const m = Number(monthStart.slice(5, 7)) - 1;
  return `${MONTH_NAMES[m] ?? monthStart.slice(5, 7)} ${y}`;
}

export type MonthPreviewItem = {
  id: string;
  time: string;
  name: string;
  serviceName: string;
  status: Booking["status"];
};

export type MonthCell = {
  day: string;
  inMonth: boolean;
  closed: boolean;
  count: number;
  takenMinor: number;
  requests: number;
  noShows: number;
  preview: MonthPreviewItem[];
};

/**
 * Builds a Monday-first 5- or 6-week grid for `monthStart` ("YYYY-MM-01").
 * Excludes cancelled bookings from counts and previews (up to 3 earliest items per day).
 */
export function monthGrid(monthStart: string, rows: readonly Booking[], settings: BookingSettings, zone: string): MonthCell[][] {
  const targetYm = monthStart.slice(0, 7);
  const nextYm = shiftMonth(monthStart, 1).slice(0, 7);
  const gridStart = weekStartOf(monthStart);

  const byDayMap = new Map<string, Booking[]>();
  for (const b of rows) {
    if (b.status === "cancelled") continue;
    const d = dayOf(Date.parse(b.start), zone);
    const list = byDayMap.get(d);
    if (list) list.push(b);
    else byDayMap.set(d, [b]);
  }
  for (const list of byDayMap.values()) {
    list.sort((a, b) => a.start.localeCompare(b.start) || a.serviceName.localeCompare(b.serviceName));
  }

  const weeks: MonthCell[][] = [];
  let cursor = gridStart;
  for (let w = 0; w < 6; w++) {
    if (w >= 4 && cursor.slice(0, 7) >= nextYm) break;
    const row: MonthCell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = cursor;
      const inMonth = day.slice(0, 7) === targetYm;
      const closed = hoursOnDay(settings, day).length === 0;
      const list = byDayMap.get(day) || [];
      let takenMinor = 0;
      let requests = 0;
      let noShows = 0;
      for (const b of list) {
        takenMinor += moneyKept(b);
        if (b.status === "requested") requests++;
        if (b.noShow) noShows++;
      }
      const preview = list.slice(0, 3).map((b) => ({
        id: b.id,
        time: timeText(b.start, zone),
        name: b.customer.name,
        serviceName: visitName(b),
        status: b.status,
      }));
      row.push({ day, inMonth, closed, count: list.length, takenMinor, requests, noShows, preview });
      cursor = addDays(cursor, 1);
    }
    weeks.push(row);
  }
  return weeks;
}

export type BookingFilter = {
  staffId: string;
  serviceId: string;
  locationId?: string;
  status: "" | "confirmed" | "requested" | "checkedIn" | "unpaid" | "noShow";
};

export const EMPTY_BOOKING_FILTER: BookingFilter = { staffId: "", serviceId: "", locationId: "", status: "" };

/** Filters bookings by staff, service, location, and status across both single-service and multi-part visits. */
export function filterBookings(rows: readonly Booking[], filter: BookingFilter): Booking[] {
  if (!filter.staffId && !filter.serviceId && !filter.locationId && !filter.status) return [...rows];
  return rows.filter((b) => {
    if (filter.locationId && b.locationId !== filter.locationId) return false;
    if (filter.staffId) {
      const matchStaff = b.staffId === filter.staffId || (b.parts || []).some((p) => p.staffId === filter.staffId);
      if (!matchStaff) return false;
    }
    if (filter.serviceId) {
      const matchService = b.serviceId === filter.serviceId || (b.parts || []).some((p) => p.serviceId === filter.serviceId);
      if (!matchService) return false;
    }
    if (filter.status) {
      if (filter.status === "confirmed" && b.status !== "confirmed") return false;
      if (filter.status === "requested" && b.status !== "requested") return false;
      if (filter.status === "checkedIn" && !b.checkedInAt) return false;
      if (filter.status === "unpaid" && !(b.status === "confirmed" && !b.paid && balanceDue(b) > 0)) return false;
      if (filter.status === "noShow" && !b.noShow) return false;
    }
    return true;
  });
}

export type RebookInitial = {
  serviceId: string;
  staffId: string;
  extras: string[];
  customer: { name: string; email: string; phone: string };
  day: string;
};

/** Pre-fills NewBookingDialog from an existing booking, shifted forward by `weeksAhead` weeks. */
export function rebookInitial(booking: Booking, weeksAhead: number, zone: string): RebookInitial {
  const baseDay = dayOf(Date.parse(booking.start), zone);
  return {
    serviceId: booking.serviceId,
    staffId: booking.staffId || "",
    extras: (booking.extras || []).map((x) => x.id).filter(Boolean),
    customer: {
      name: booking.customer.name || "",
      email: booking.customer.email || "",
      phone: booking.customer.phone || "",
    },
    day: addDays(baseDay, Math.max(0, weeksAhead) * 7),
  };
}
