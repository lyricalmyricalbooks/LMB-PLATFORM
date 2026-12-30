// Sell in person, a busy afternoon in a food shop: customers with credit, gift cards and a reward, two sales on hold and
// three people selling. `&till=quiet`: nobody's name is on a sale and nothing is on hold, as every shop starts.
import type { StockroomRecords } from "../app/admin/stockroom/stockroomData";
import type { TillCan, TillPerson } from "../app/admin/stockroom/tillCounter";
import { localDay } from "@stockroom/calendar-day.js";

const ITEMS: [string, string, number, number][] = [["olive-oil", "Olive oil", 22, 14], ["jam", "Strawberry jam", 11, 32], ["coffee", "House coffee", 18, 20], ["loose-tea", "Loose leaf tea", 16, 9],
  ["country-loaf", "Country loaf", 9, 6], ["baking-chocolate", "Baking chocolate", 8, 41], ["sourdough", "Sourdough", 10, 4], ["chocolate", "Chocolate bar", 7, 28], ["about", "Pantry box", 48, 5]];
const PEOPLE: TillPerson[] = [
  { name: "Priya Shah", email: "priya@example.com", phone: "555 010 0142", buys: 6 }, { name: "Priscilla Okoro", email: "priscilla@example.com", buys: 3 },
  { name: "Pria Lindqvist", email: "pria.l@example.com", buys: 1 }, { name: "Marcus Bell", email: "marcus@example.com", buys: 5 }, { name: "Ada Moreau", email: "ada@example.com", buys: 2 },
];
const NONE: TillCan = { credit: [], cards: [], rewards: [], points: { points: 0 } };
const CAN: Record<string, TillCan> = {
  "priya@example.com": { credit: [{ id: "credit01", last4: "CRED", leftMinor: 2000 }], cards: [{ id: "card0001", last4: "7KQ2", leftMinor: 2500 }], rewards: [{ id: "reward01", minor: 1000, until: "2027-03-01", birthday: false }], points: { points: 12 } },
  "priscilla@example.com": { ...NONE, points: { points: 84 } },
};

export function sampleTill(quiet: boolean) {
  const day = localDay(new Date()), at = Date.now();
  const hist: Record<string, Record<string, unknown>[]> = {};
  const notes = ["Card", "Cash", "Card", "Split (Card 12.00 + Store credit 10.00)", "Card", "Cash", "Stripe QR", "Split (Cash 4.00 + Gift card 15.00)"];
  const names = ["Mia Laurent", "Theo Banks", "Mia Laurent", "Mia Laurent", "Ines Moreau", "Theo Banks", "Mia Laurent", "Mia Laurent"];
  const sales: [string, number][] = [["olive-oil", 2], ["jam", 1], ["about", 2], ["olive-oil", 1], ["coffee", 3], ["loose-tea", 2], ["chocolate", 5], ["jam", 1]];
  sales.forEach(([id, qty], i) => (hist[id] ||= []).push({
    num: `POS-10${i}`, chan: "Book Fair", qty, price: i === 7 ? 19 : ITEMS.find((x) => x[0] === id)![2], date: day, notes: notes[i], cur: "CAD",
    sheetsId: `evt-${(at - (i + 1) * 600_000).toString(36)}-s${i}`, ...(quiet ? {} : { soldBy: names[i] }),
  }));
  const records: StockroomRecords = {
    books: ITEMS.map(([id, title, listPrice]) => ({ id, title, listPrice, currency: "CAD" })),
    states: Object.fromEntries(ITEMS.map(([id, , , stock]) => [id, { stock, hist: hist[id] || [] }])), taxCenter: null,
  };
  let people: unknown = quiet ? [] : ["Mia Laurent", "Theo Banks", "Ines Moreau"];
  try {
    for (const key of ["lm-admin-till-queue", "lm-admin-till-day", "lm-admin-till-tell", "lm-admin-till-people", "lm-admin-till-seller", "lm-admin-till-held"]) localStorage.removeItem(key);
    if (!quiet) {
      localStorage.setItem("lm-admin-till-people", JSON.stringify(people));
      localStorage.setItem("lm-admin-till-seller", "Mia Laurent");
      localStorage.setItem("lm-admin-till-held", JSON.stringify([
        { id: "h1", at: at - 4 * 60_000, name: "Marcus", cart: { "country-loaf": 1, jam: 1 }, customer: { name: "Marcus Bell", email: "marcus@example.com" } },
        { id: "h2", at: at - 11 * 60_000, name: "Blue coat", cart: { chocolate: 2, "loose-tea": 1 }, customer: null },
      ]));
    }
  } catch { /* storage blocked: the page opens without them */ }
  const told: unknown[] = [];
  return {
    records, photo: (id: string) => `/samples/food/${id}.webp`,
    setting: async () => people,
    updateSetting: async (_key: string, mutate: (current: unknown) => unknown) => { people = await mutate(people); return { status: "saved", value: people }; },
    api: {
      people: async () => PEOPLE, look: async (email: string) => CAN[email] || NONE,
      person: async (_code: string) => ({ name: "Priya Shah", email: "priya@example.com", can: CAN["priya@example.com"] }),
      card: async (code: string) => ({ id: `scan-${code}`, last4: code.replace(/\W/g, "").slice(-4).toUpperCase(), leftMinor: 1500 }),
      spend: async (key: string, _who: unknown, parts: any) => { told.push(["spend", key, parts]); return { parts }; },
      back: async (key: string) => { told.push(["back", key]); return { ok: true as const }; },
      sold: async (key: string, sale: unknown) => { told.push(["sold", key, sale]); return { ok: true as const, points: 1 }; },
    },
    told,
  };
}
