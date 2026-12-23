// The busy shop after years of trading (`?busy=years`): 300 products, 3,000 orders from 1,200 people, 1,500 expenses and
// 250 bank lines to look at, for judging how FAST a page is (scripts/admin-speed-check.mjs). How a page looks is still
// judged with `?busy=1`. Every number is worked out from its position, so two runs measure the same shop.
import { addressKey } from "../app/admin/fulfillment";
import type { BankLine } from "../app/admin/stockroom/bankFeedApi";
import { BUSY_ORDERS, BUSY_PRODUCTS, busyRecords } from "./busyShop";

const DAY = 86_400_000;
const COPIES = 17;
const at = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY - 3_600_000).toISOString();
const day = (daysAgo: number) => at(daysAgo).slice(0, 10);
const COLOURS = ["Blue", "Green", "Red", "Sand", "Ink", "Rose", "Moss", "Clay", "Sky", "Plum", "Oat", "Rust", "Fern", "Slate", "Gold", "Teal"];

const product = (p: any, n: number) => (n === 0 ? p : { ...p, id: `${p.id}-${n}`, slug: `${p.slug}-${n}`, title: `${p.title}, ${COLOURS[n - 1]}`, photos: p.photos.map((f: any) => ({ ...f, id: `${f.id}-${n}` })) });
export const YEARS_PRODUCTS: any[] = Array.from({ length: COPIES }, (_, n) => BUSY_PRODUCTS.map((p) => product(p, n))).flat();

const FIRST = ["Ada", "Ben", "Cleo", "Dev", "Eve", "Finn", "Gia", "Hal", "Ivy", "Jo", "Kit", "Lena", "Marc", "Noor", "Omar", "Pia", "Quinn", "Rae", "Sol", "Tess", "Uma", "Vik", "Wren", "Yara", "Zed", "Ana", "Bo", "Cy", "Dee", "Eli"];
const LAST = Array.from({ length: 40 }, (_, i) => `${["Ash", "Birch", "Cole", "Dale", "Elm", "Ford", "Glen", "Hill"][i % 8]}${["ton", "well", "man", "worth", "ley"][i % 5]}`);
const older = 3000 - BUSY_ORDERS.length;
export const YEARS_ORDERS: any[] = [...BUSY_ORDERS, ...Array.from({ length: older }, (_, i) => {
  const who = (i * 7) % 1200;
  const name = `${FIRST[who % FIRST.length]} ${LAST[(who * 3 + Math.floor(who / 30)) % LAST.length]}`;
  const items = Array.from({ length: 1 + (i % 3) }, (_l, k) => { const p = YEARS_PRODUCTS[(i * 11 + k * 5) % YEARS_PRODUCTS.length]; return { id: p.id, title: p.title, quantity: 1 + ((i + k) % 4 === 0 ? 1 : 0), price: p.retailPrice }; });
  const subtotal = items.reduce((n, l) => n + l.price * l.quantity, 0);
  const ago = 8 + Math.floor((i * 1000) / older);
  const when = at(ago);
  const address = { street: `${i % 400} Example St`, city: ["Toronto", "Montréal", "Vancouver", "Halifax"][who % 4], state: ["ON", "QC", "BC", "NS"][who % 4], zip: "M5V 1A1", country: "Canada" };
  const o: any = {
    id: `years${older - i}`, orderId: String(9000 - i), createdAt: when, paidAt: when, status: "shipped", paymentStatus: i % 60 === 0 ? "refunded" : "paid",
    customer: { name, email: `reader${who}@example.com`, address }, items, subtotal, shippingCost: 9, total: subtotal + 9, currency: "CAD", fee: Math.round(subtotal * 3),
    payoutId: `po_y${Math.floor(ago / 7)}`, payoutDate: at(Math.max(0, ago - 3)), shippingAddress: address, fulfillmentStatus: "delivered",
    shippedAt: at(ago - 1), deliveredAt: at(ago - 4), trackingNumber: `7023200${10000 + i}`, trackingCarrier: "Canada Post",
  };
  o.operations = { addressReviewed: addressKey(o) };
  return o;
})];

const SHOPS = ["Paper Supply", "Ink House", "Parcel Post", "Studio Rent", "Cloud Tools", "Print Works", "Market Stall", "Phone Line"];
export function yearsRecords(records: any): any {
  const r = busyRecords(records);
  const sold: Record<string, any[]> = {};
  for (const o of YEARS_ORDERS.slice(BUSY_ORDERS.length)) {
    if (o.paymentStatus !== "paid") continue;
    for (const l of o.items) (sold[l.id] ||= []).push({ num: o.orderId, chan: "Website", qty: l.quantity, price: l.price, date: o.createdAt.slice(0, 10), shipName: o.customer.name, shipEmail: o.customer.email, shipCity: o.shippingAddress.city, shipped: true, shippingPaid: 9 });
  }
  const books: any[] = []; const states: Record<string, any> = {};
  for (let n = 0; n < COPIES; n++) for (const b of r.books) {
    const id = n ? `${b.id}-${n}` : b.id;
    const was = r.states[b.id];
    books.push(n ? { ...b, id, title: `${b.title}, ${COLOURS[n - 1]}`, maxPrint: 900 } : { ...b, maxPrint: 900 });
    const till = n ? was.hist.filter((h: any) => h.chan !== "Website") : was.hist;
    states[id] = { ...was, ...(n ? { stores: [], ledger: [], invoices: [] } : {}), hist: [...till, ...(sold[id.slice(5)] || [])] };
  }
  const spent = Array.from({ length: 1500 }, (_, i) => ({ id: `y-exp-${i}`, cat: ["Printing", "Office Supplies", "Shipping & Postage", "Rent", "Software", "Advertising"][i % 6], desc: `${SHOPS[i % SHOPS.length]} ${i}`, vendor: SHOPS[i % SHOPS.length],
    amount: 12 + ((i * 37) % 400), baseAmount: 12 + ((i * 37) % 400), currency: "CAD", date: day(Math.floor((i * 1050) / 1500)), ...(i % 3 ? { receiptUrl: "data:," } : {}) }));
  return { ...r, books, states, taxCenter: { ...r.taxCenter, businessExpenses: [...(r.taxCenter?.businessExpenses || []), ...spent] } };
}

export const YEARS_BANK_LINES: BankLine[] = Array.from({ length: 250 }, (_, i) => ({ id: `y-line-${i}`, bankId: "bank-1", date: day(i % 120), cents: i % 5 === 0 ? 4200 + i * 13 : -(1200 + ((i * 3700) % 40000)), currency: "CAD", name: `${SHOPS[i % SHOPS.length]} ${i}`, account: "Chequing ••4417" }));
