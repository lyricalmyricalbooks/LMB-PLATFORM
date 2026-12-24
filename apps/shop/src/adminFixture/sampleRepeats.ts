// Made-up repeat deliveries for Orders › Repeat deliveries in the admin fixture. Nothing here reaches a server.
import type { RepeatRow, repeatsApi } from "../app/admin/repeats/repeatsApi";
import { monthlyMinor, nextRepeatDay, plusDays } from "../shared/repeatDeliveries";
import { BUSY_ORDERS, BUSY_PRODUCTS } from "./busyShop";

const today = new Date().toISOString().slice(0, 10);
type Sample = [who: string, lines: Array<[id: string, quantity: number]>, every: string, count: number, next: number, more?: Partial<RepeatRow>];
const SAMPLES: Sample[] = [
  ["Jules Martin", [["tea", 2]], "1m", 3, 30, { lastSentDay: today }], ["Priya Nair", [["candle", 1]], "2m", 2, 61, { lastSentDay: today }],
  ["Ada Moreau", [["oil", 2]], "2w", 4, 4], ["Dee Walsh", [["tea", 1], ["jam", 1]], "1m", 1, 4], ["Hana Ito", [["candle", 3]], "2m", 2, 5],
  ["Kit Alder", [["kombucha", 4]], "2w", 6, 6], ["Dev Shah", [["jam", 2]], "1m", 5, 6], ["Cleo Tran", [["tea", 1]], "1m", 2, 11, { lastSentDay: "skip" }],
  ["Tom Wells", [["oil", 1]], "3m", 2, 3, { problem: { kind: "card", tries: 1 }, dueDay: plusDays(today, 3) }],
  ["Lena Voss", [["candle", 1]], "1m", 4, 2, { state: "paused", problem: { kind: "card", tries: 4 } }],
  ["Ben Okafor", [["notebook", 1]], "1m", 3, 9, { problem: { kind: "stock" }, dueDay: plusDays(today, 1) }],
  ["Marc Dubois", [["tea", 3]], "2m", 2, 0, { state: "paused" }], ["Noor Haddad", [["jam", 1]], "1m", 7, 0, { state: "ended" }],
];

export function sampleRepeats(kind: string): Partial<typeof repeatsApi> {
  const make = ([name, lines, every, count, next, more = {}]: Sample, i: number): RepeatRow => {
    const own = lines.map(([id, quantity]) => { const p: any = BUSY_PRODUCTS.find((b: any) => b.id === id) || BUSY_PRODUCTS[0]; return { id: p.id, title: p.title, photoUrl: String(p.photos[0]?.url || ""), quantity, price: Math.round(p.retailPrice * 90) / 100 }; });
    const beforeTaxMinor = Math.round(own.reduce((n, l) => n + l.price * l.quantity, 0) * 100), state = more.state || "active", nextDay = state === "active" ? plusDays(today, next) : "";
    const order = String((BUSY_ORDERS[i] as any)?.id || "o1");
    return { id: `r${i}`, state, every, nextDay, lines: own, beforeTaxMinor, monthlyMinor: state === "active" ? monthlyMinor(beforeTaxMinor, every) : 0, currency: "CAD", count,
      upcoming: nextDay ? [nextDay, nextRepeatDay(nextDay, every), nextRepeatDay(nextRepeatDay(nextDay, every), every)] : [], name, email: `${name.toLowerCase().replace(/ /g, ".")}@example.com`,
      firstOrderId: order, lastOrderId: order, dueDay: nextDay, problem: null, ...more, lastSentDay: more.lastSentDay === "skip" ? skipped(nextDay, every) : more.lastSentDay || plusDays(today, -9) };
  };
  let rows = kind === "none" ? [] : (kind === "few" ? [SAMPLES[2]] : SAMPLES).map(make);
  return {
    list: async () => { if (kind === "error") throw new Error("offline"); return { today, currency: "CAD", deliveries: rows, more: false }; },
    change: async (id, op) => {
      const r = rows.find((x) => x.id === id)!;
      const after: RepeatRow = op === "stop" ? { ...r, state: "ended", nextDay: "", upcoming: [], problem: null } : op === "pause" ? { ...r, state: "paused", nextDay: "", upcoming: [] }
        : op === "resume" ? { ...r, state: "active", nextDay: plusDays(today, 1), upcoming: [plusDays(today, 1)] } : op === "skip" ? { ...r, nextDay: nextRepeatDay(r.nextDay, r.every) } : { ...r, lastSentDay: today, count: r.count + 1, nextDay: nextRepeatDay(today, r.every) };
      rows = rows.map((x) => (x.id === id ? after : x));
      return after;
    },
  };
}
/** A day whose second repeat is `next`: the one in between was skipped. */
function skipped(next: string, every: string): string {
  for (let i = 1; i < 200; i++) { const day = plusDays(next, -i); if (nextRepeatDay(nextRepeatDay(day, every), every) === next) return day; }
  return next;
}
