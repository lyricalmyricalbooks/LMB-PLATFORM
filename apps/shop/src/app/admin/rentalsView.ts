// Rentals (beta): the pure rules behind Admin › Rentals (Rentals.tsx): the item form and what it sends, how a rental
// reads, the figures at the top and where each rental sits on a unit's timeline. Times show on the shop's own clock.
import { priceMinorOf, priceText } from "./eventsView";
import { rentalPrice, type RentalItem } from "../../shared/rentalRules";
import type { AdminRental, RentalStatus } from "./rentalsApi";

export type ItemForm = {
  id: string; name: string; description: string; photo: string; units: string; basis: "hour" | "day";
  hour: string; day: string; week: string; minLength: string; maxLength: string; cleanMinutes: string;
  opens: string; closes: string; daysAhead: string; chargeTax: boolean; status: "live" | "draft"; repair: number[];
  deposit: string; lateFee: string;
};

export const blankItem = (): ItemForm => ({
  id: "", name: "", description: "", photo: "", units: "1", basis: "day", hour: "", day: "", week: "", minLength: "1", maxLength: "14",
  cleanMinutes: "0", opens: "10:00", closes: "18:00", daysAhead: "90", chargeTax: true, status: "live", repair: [], deposit: "", lateFee: "",
});

export const formFromItem = (i: RentalItem): ItemForm => ({
  id: i.id, name: i.name, description: i.description, photo: i.photo, units: String(i.units), basis: i.basis,
  hour: priceText(i.hourMinor), day: priceText(i.dayMinor), week: priceText(i.weekMinor), minLength: String(i.minLength), maxLength: String(i.maxLength),
  cleanMinutes: String(i.cleanMinutes), opens: i.opens, closes: i.closes, daysAhead: String(i.daysAhead), chargeTax: i.chargeTax, status: i.status, repair: i.repair || [],
  deposit: priceText(i.depositMinor || 0), lateFee: priceText(i.lateFeeMinor || 0),
});

/** A new item's form from one the shop has: everything but the units out for repair, hidden until it is ready. */
export const copyItem = (i: RentalItem): ItemForm => ({ ...formFromItem(i), id: "", name: `${i.name} copy`.slice(0, 100), status: "draft", repair: [] });

/** What a few usual rentals would cost with the prices as typed, for the card beside the form. */
export function samplePrices(f: ItemForm, money: (m: number) => string): { length: string; price: string }[] {
  const of = (t: string) => priceMinorOf(t) || 0;
  const item = { basis: f.basis, hourMinor: f.basis === "hour" ? of(f.hour) : 0, dayMinor: of(f.day), weekMinor: f.basis === "day" ? of(f.week) : 0 };
  if (!(f.basis === "hour" ? item.hourMinor : item.dayMinor)) return [];
  const least = Math.max(1, Number(f.minLength) || 1); const most = Number(f.maxLength) || least;
  const usual = f.basis === "hour" ? [1, 2, 4, 8, 24] : [1, 3, 7, 14, 30];
  return usual.filter((n) => n >= least && n <= most).slice(0, 4).map((n) => ({ length: lengthWords({ length: n, basis: f.basis }), price: money(rentalPrice(item, n)) }));
}

/** What the form sends, or the problem in plain words (the server checks the rest). */
export function itemToSave(f: ItemForm): Record<string, unknown> | { problem: string } {
  const prices = { hourMinor: priceMinorOf(f.hour), dayMinor: priceMinorOf(f.day), weekMinor: priceMinorOf(f.week), depositMinor: priceMinorOf(f.deposit), lateFeeMinor: priceMinorOf(f.lateFee) };
  if (Object.values(prices).some((p) => Number.isNaN(p))) return { problem: "Type prices as amounts, like 25 or 12.50." };
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const nums = { units: whole(f.units), minLength: whole(f.minLength), maxLength: whole(f.maxLength), cleanMinutes: whole(f.cleanMinutes || "0"), daysAhead: whole(f.daysAhead) };
  if (Object.values(nums).some((n) => Number.isNaN(n))) return { problem: "Use whole numbers for units, lengths and days." };
  return {
    ...(f.id ? { id: f.id } : {}), name: f.name, description: f.description, photo: f.photo, basis: f.basis, ...prices, ...nums,
    opens: f.opens, closes: f.closes, chargeTax: f.chargeTax, status: f.status, repair: f.repair,
  };
}

const STATUS: Record<RentalStatus, { label: string; tone: "info" | "success" | "warning" | "neutral" | "danger" }> = {
  held: { label: "Paying now", tone: "warning" }, paid: { label: "Booked", tone: "info" }, out: { label: "Picked up", tone: "success" },
  returned: { label: "Returned", tone: "neutral" }, cancelled: { label: "Cancelled", tone: "neutral" },
};
export const statusOf = (r: AdminRental) => STATUS[r.status];
/** A rental still out after its return time. */
export const isLate = (r: AdminRental, nowMs: number) => r.status === "out" && r.endMs < nowMs;

export function priceLine(i: RentalItem, money: (m: number) => string): string {
  const parts = [i.hourMinor && `${money(i.hourMinor)} an hour`, i.dayMinor && `${money(i.dayMinor)} a day`, i.weekMinor && `${money(i.weekMinor)} a week`].filter(Boolean);
  return parts.join(" · ");
}
export const lengthWords = (r: Pick<AdminRental, "length" | "basis">) => `${r.length} ${r.basis === "hour" ? (r.length === 1 ? "hour" : "hours") : (r.length === 1 ? "day" : "days")}`;

/** A saved "09:00" as the rest of the admin writes times: "9:00 AM". */
export function clockText(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h % 24 < 12 ? "AM" : "PM"}` : time;
}

/** "Fri, Nov 20, 10:00 AM – 12:00 PM" or "Fri, Nov 20 – Thu, Nov 26", on the shop's clock. */
export function whenText(r: Pick<AdminRental, "startMs" | "endMs">, zone: string): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, weekday: "short", day: "numeric", month: "short" });
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const a = new Date(r.startMs);
  const b = new Date(r.endMs);
  return day.format(a) === day.format(b) ? `${day.format(a)}, ${clockText(time.format(a))} – ${clockText(time.format(b))}` : `${day.format(a)} – ${day.format(b)}`;
}

/** The figures at the top: out now, picked up today, coming in the next week, and money taken this month. */
export function rentalTotals(rentals: AdminRental[], nowMs: number) {
  const week = nowMs + 7 * 86_400_000;
  const month = new Date(nowMs).toISOString().slice(0, 7);
  const live = rentals.filter((r) => r.status !== "cancelled" && r.status !== "held");
  return {
    out: live.filter((r) => r.status === "out").length,
    late: live.filter((r) => isLate(r, nowMs)).length,
    coming: live.filter((r) => r.status === "paid" && r.startMs > nowMs && r.startMs < week).length,
    monthMinor: rentals.filter((r) => r.paidAt.slice(0, 7) === month).reduce((s, r) => s + r.chargedMinor - r.refundedMinor, 0),
  };
}

/** Where each rental sits on a unit's row in a window: left and width as percentages. */
export function timelineRows(item: RentalItem, rentals: AdminRental[], fromMs: number, toMs: number, nowMs = fromMs) {
  const span = toMs - fromMs;
  return Array.from({ length: item.units }, (_, i) => i + 1).map((unit) => ({
    unit,
    repair: !!item.repair?.includes(unit),
    gone: !!item.gone?.includes(unit),
    bars: rentals
      // A rental still out after its return time runs on to now, so a late one stays in sight.
      .map((r) => (r.status === "out" && r.endMs < nowMs ? { ...r, endMs: nowMs } : r))
      .filter((r) => r.itemId === item.id && r.unit === unit && r.status !== "cancelled" && r.endMs > fromMs && r.startMs < toMs)
      .map((r) => {
        const left = Math.max(0, (r.startMs - fromMs) / span) * 100;
        const right = Math.min(1, (r.endMs - fromMs) / span) * 100;
        return { rental: r, left, width: Math.max(1, right - left), late: r.status === "out" && r.endMs === nowMs && nowMs > fromMs };
      }),
  }));
}

/** Rentals handed back in the last fortnight, newest first: where a late or damage fee is decided. */
export const recentlyBack = (rentals: AdminRental[], nowMs: number) =>
  rentals.filter((r) => r.status === "returned" && Date.parse(r.returnedAt) > nowMs - 14 * 86_400_000).sort((a, b) => Date.parse(b.returnedAt) - Date.parse(a.returnedAt));

export const FEE_REASONS = { late: "Brought back late", damage: "Damage or repair", other: "Other charge" } as const;

/** The money lines under a rental: the card kept, fees charged and extra payments, in plain words. */
export function moneyLines(r: AdminRental, money: (m: number) => string): string[] {
  const lines: string[] = [];
  if (r.card) lines.push(`${r.card} kept for up to ${money(r.depositMinor || 0)}${r.fees?.length ? `, ${money(r.feeRoomMinor || 0)} left` : ""}`);
  for (const f of r.fees || []) lines.push(`${FEE_REASONS[f.reason] || FEE_REASONS.other}: ${money(f.amountMinor)} charged${f.note ? ` (${f.note})` : ""}`);
  for (const x of r.extrasPaid || []) lines.push(`Paid by link: ${money(x.amountMinor)}${x.note ? ` (${x.note})` : ""}`);
  for (const p of r.payLinks || []) lines.push(`Waiting to be paid: ${money(p.amountMinor)}${p.note ? ` (${p.note})` : ""}`);
  return lines;
}

/** What a unit is doing now, in the owner's words. */
export type UnitState = "ok" | "repair" | "writtenOff" | "sold";
export const UNIT_STATES: Record<UnitState, string> = { ok: "Can be rented", repair: "Out for repair", writtenOff: "Written off", sold: "Sold" };
export function unitStateOf(item: RentalItem & { goneWhy?: Record<string, { why?: string }> }, unit: number): UnitState {
  if (item.gone?.includes(unit)) return item.goneWhy?.[unit]?.why === "sold" ? "sold" : "writtenOff";
  return item.repair?.includes(unit) ? "repair" : "ok";
}
/** The item's unit line: "3 units", "3 units, 1 out for repair, 1 gone". */
export function unitsLine(item: RentalItem): string {
  const repair = (item.repair || []).length;
  const gone = (item.gone || []).length;
  const parts = [item.units === 1 ? "1 unit" : `${item.units} units`];
  if (repair) parts.push(`${repair} out for repair`);
  if (gone) parts.push(`${gone} written off or sold`);
  return parts.join(", ");
}

/** One moment in the shop's own time, short enough for a tile: "Wed 24, 4:00 p.m.". */
export const momentText = (ms: number, zone: string) => {
  const at = new Date(ms);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, weekday: "short", month: "short", day: "numeric" }).format(at);
  // "4:00 AM" never breaks in two on a narrow tile.
  return `${day}, ${new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(at).replace(/\s(?=[AP]M$)/, "\u00a0")}`;
};
