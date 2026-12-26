// A busy general shop on made-up data (`?busy=1`): eighteen products with photos, about sixty orders, gift cards, codes
// and stock at two stores, so a page can be looked at the way it is on a real working day. Only the admin fixture loads
// it, and only when asked; every other check keeps the small sample.
import { deriveOnHand } from "@stockroom/inventory.js";
import { returnPeriods } from "../shared/returnPeriods";
import { addressKey, packingKey } from "../app/admin/fulfillment";

const DAY = 86_400_000;
const at = (daysAgo: number, hour = 14) => { const d = new Date(Date.now() - daysAgo * DAY); d.setUTCHours(hour, (daysAgo * 17) % 60, 0, 0); return new Date(Math.min(d.getTime(), Date.now() - 900_000)).toISOString(); };
const day = (daysAgo: number) => (daysAgo < 0 ? new Date(Date.now() - daysAgo * DAY).toISOString() : at(daysAgo)).slice(0, 10);

/** `?long=1`: long names, big prices and a few products with no photo, the way a real shop fills them in. */
// ?pot=1: Tax & Bookkeeping with a share of the profit picked and some of it put aside.
// ?closed=1: every month before last closed (stockroom/closedMonths.ts).
const CLOSED = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("closed") === "1";
const POT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("pot") === "1";
// ?filed=1 (with tax=ca): earlier sales tax returns sent, the newest not paid, and "Just me" picked for income tax.
const FILED = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("filed") === "1";
function filedYear() {
  const sent = returnPeriods("quarterly", undefined, Date.now(), 6, false).filter((p) => p.end < day(0));
  const nets = [112425, 98610, 61277, 54020, 48815];
  return { incomeTax: { runs: "me", since: day(20) }, salesTaxReturns: Object.fromEntries(sent.map((p, i) => [`ca-cra:${p.id}`, { filedAt: `${p.due}T15:00:00.000Z`, netCents: nets[i], payments: i ? [{ at: `${p.due}T15:00:00.000Z`, cents: nets[i] }] : [] }])) };
}
const LONG = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("long") === "1";
const longer = (text: string, i: number) => (!LONG ? text : i % 3 === 0 ? `${text}, hand finished in small batches with a natural undyed trim` : i % 3 === 1 ? `Extraordinarily${text.replace(/ /g, "")}SpecialEdition` : text);
type P = [id: string, title: string, price: number, stock: number, photo: string, category: string, made: number];
const PRODUCTS: P[] = ([
  ["mug", "Stoneware mug", 28, 42, "/samples/home/mug.webp", "Home", 200],
  ["napkins", "Linen napkins", 36, 4, "/samples/home/napkins.webp", "Home", 120],
  ["tins", "Candle tin set", 32, 0, "/samples/home/candle-tins.webp", "Home", 60],
  ["print", "Botanical print", 24, 58, "/samples/books/botanical-print.webp", "Prints", 150],
  ["cardigan", "Crochet cardigan", 148, 6, "/samples/clothing/cardigan.webp", "Clothing", 24],
  ["oil", "Olive oil", 22, 31, "/samples/food/olive-oil.webp", "Pantry", 90],
  ["jam", "Strawberry jam", 11, 3, "/samples/food/jam.webp", "Pantry", 100],
  ["tea", "Loose leaf tea", 16, 26, "/samples/food/loose-tea.webp", "Pantry", 80],
  ["plates", "Dinner plates", 84, 12, "/samples/home/plates.webp", "Home", 40],
  ["bowls", "Serving bowls", 56, 9, "/samples/home/bowls.webp", "Home", 40],
  ["notebook", "Lined notebook", 14, 73, "/samples/books/notebook.webp", "Paper", 160],
  ["jumper", "Orange jumper", 62, 14, "/starters/tobin/jumper.jpg", "Clothing", 40],
  ["kombucha", "Bottled kombucha", 13, 0, "/starters/marchmount/kombucha.jpg", "Pantry", 60],
  ["pouch", "Pink pouch", 34, 21, "/starters/tobin/pouch.jpg", "Clothing", 60],
  ["candle", "Pillar candle", 18, 37, "/samples/home/pillar-candle.webp", "Home", 80],
  ["towels", "Bath towels", 48, 16, "/samples/home/towels.webp", "Home", 50],
  ["tee", "Striped tee", 44, 0, "/samples/clothing/striped-tee.webp", "Clothing", 40],
  ["stool", "Oak stool", 220, 2, "/samples/made/stool.webp", "Furniture", 12],
] as P[]).map(([id, title, price, stock, photo, category, made], i) =>
  [id, longer(title, i), LONG && i % 4 === 0 ? price * 100 + 0.75 : price, stock, LONG && i % 5 === 4 ? "" : photo, category, made] as P);
const product = (id: string) => PRODUCTS.find((p) => p[0] === id)!;

export const BUSY_PRODUCTS = PRODUCTS.map(([id, title, price, stock, photo, category], i) => ({
  id, slug: title.toLowerCase().replace(/ /g, "-"), title, authorName: "", retailPrice: price, stockLevel: stock, costPrice: Math.round(price * 0.42), trackInventory: true, kind: "other", ...(["mug", "plates", "bowls"].includes(id) ? { shippingProfileId: "fragile" } : {}),
  status: id === "tee" ? "draft" : "published", categories: [category], isFeatured: i < 3, photos: photo ? [{ id: `ph-${id}`, url: photo, alt: title, altText: i % 3 ? `${title}, photographed on a table in daylight` : "" }] : [], description: `${title}.`, weight: 300,
  metaDescription: i % 4 ? `${title}, made in small batches in our Toronto workshop. Free local pickup, and shipping across Canada and the United States.` : "",
  createdAt: at(120 - i * 5), updatedAt: at(i),
}));

const PEOPLE = ["Priya Nair", "Tom Wells", "Dana Oduya", "Jules Martin", "Ada Moreau", "Ben Okafor", "Cleo Tran", "Dee Walsh", "Dev Shah", "Cy Romano", "Flo Beck", "Gus Lind", "Hana Ito", "Ivo Marsh", "Jo Pike", "Kit Alder", "Lena Voss", "Marc Dubois", "Noor Haddad"];
const PLACES = [["Toronto", "ON", "Canada", "M5V 1A1"], ["Montréal", "QC", "Canada", "H2T 2V5"], ["Vancouver", "BC", "Canada", "V6B 1A1"], ["Halifax", "NS", "Canada", "B3H 1A1"], ["Portland", "ME", "United States", "04101"]];
// The last few live further away, so a page about places has more than five.
const AWAY = [["Calgary", "AB", "Canada", "T2P 1J9"], ["Winnipeg", "MB", "Canada", "R3C 0A5"], ["Ottawa", "ON", "Canada", "K1P 5M7"], ["London", "", "United Kingdom", "E2 7DD"], ["Brooklyn", "NY", "United States", "11201"], ["Saskatoon", "SK", "Canada", "S7K 1J5"]];
/** Most people buy over lunch or in the evening. */
const HOURS = [17, 16, 23, 18, 17, 14, 22, 17, 21, 13];
type Row = [person: number, items: Array<[string, number]>, daysAgo: number, state: "pack" | "label" | "transit" | "late" | "done" | "unpaid" | "address" | "refunded"];
const RECENT: Row[] = [
  [0, [["mug", 2], ["napkins", 1]], 1, "pack"], [1, [["cardigan", 1]], 0, "pack"], [2, [["oil", 1], ["jam", 2], ["tea", 1]], 0, "pack"],
  [3, [["print", 1]], 2, "label"], [4, [["plates", 1]], 3, "address"], [5, [["tins", 1]], 2, "transit"], [6, [["bowls", 1], ["mug", 1]], 4, "transit"],
  [7, [["print", 2]], 19, "late"], [8, [["jumper", 1]], 0, "unpaid"], [9, [["notebook", 3]], 3, "done"], [10, [["pouch", 1]], 4, "done"], [11, [["kombucha", 2], ["jam", 1]], 5, "done"],
  [12, [["towels", 1]], 5, "refunded"], [13, [["mug", 1]], 5, "done"], [14, [["candle", 2]], 6, "done"], [15, [["stool", 1]], 6, "done"],
];
const pool = PRODUCTS.map((p) => p[0]);
const OLDER: Row[] = Array.from({ length: 46 }, (_, i) => [(i * i + 3) % 16, [[pool[(i * 5) % pool.length], 1 + (i % 3 === 0 ? 1 : 0)], ...(i % 4 === 0 ? [[pool[(i * 5 + 4) % pool.length], 1] as [string, number]] : [])], 8 + i * 3, "done"]);

// Three who bought in the spring and not since: the "Worth a hello" tile on Customers.
const QUIET: Row[] = [[16, [["bowls", 1], ["print", 2]], 205, "done"], [17, [["jumper", 1]], 221, "done"], [18, [["tins", 1]], 248, "done"]];

export const BUSY_ORDERS = [...RECENT, ...OLDER, ...QUIET].sort((a, b) => a[2] - b[2]).map(([who, lines, ago, state], i, all) => {
  const name = LONG && who % 2 === 0 ? `${PEOPLE[who]}-Featherstonehaugh Montgomery` : PEOPLE[who];
  const [city, st, country, zip] = AWAY[who - 10] || PLACES[who % PLACES.length], hour = HOURS[(i * 7 + who) % HOURS.length];
  const items = lines.map(([id, quantity]) => ({ id, title: product(id)[1], quantity, price: product(id)[2] }));
  const subtotal = items.reduce((n, l) => n + l.price * l.quantity, 0);
  const sent = ["transit", "late", "done"].includes(state);
  const o: any = {
    id: `busy${all.length - i}`, orderId: String(1100 + all.length - i), createdAt: at(ago, hour), paidAt: state === "unpaid" ? null : at(ago, hour),
    status: state === "unpaid" ? "pending" : sent ? "shipped" : "paid", paymentStatus: state === "unpaid" ? "pending" : state === "refunded" ? "refunded" : "paid",
    customer: { name, email: `${name.split(" ")[0].toLowerCase()}@example.com` }, items, subtotal, shipping: 9, shippingCost: 9, total: subtotal + 9, referralSource: ["direct", "instagram", "direct", "google com", "instagram", "newsletter"][i % 6], trackingKey: `sample-${all.length - i}`, currency: "CAD", ...(ago > 8 && i % 5 === 2 ? { paymentMethod: "PayPal" } : {}), fee: Math.round(subtotal * 3), payoutId: `po_${Math.floor(ago / 7)}`, payoutDate: at(Math.max(0, ago - 3)),
    activity: state === "unpaid" ? [] : [
      { type: "event", message: "Paid by card", createdAt: at(ago, hour) },
      ...(sent ? [{ type: "event", message: "Packed", createdAt: at(Math.max(0, ago - 1), 10) }, { type: "event", message: "Handed to the carrier, tracking emailed", createdAt: at(Math.max(0, ago - 1), 15) }] : state === "label" ? [{ type: "event", message: "Packed", createdAt: at(1) }, { type: "note", message: "Asked for no plastic, used paper tape.", createdAt: at(1, 16) }] : []),
      ...(state === "done" ? [{ type: "event", message: "Delivered", createdAt: at(Math.max(0, ago - 3), 13) }] : []),
    ],
    shippingAddress: { street: state === "address" ? "" : "12 Example St", city, state: st, zip, country },
    fulfillmentStatus: state === "done" ? "delivered" : sent ? "shipped" : state === "label" ? "packed" : "unfulfilled",
    ...(state === "label" ? { status: "packed", packedAt: at(1) } : {}),
    ...(sent ? { shippedAt: at(Math.max(0, ago - 1)), trackingNumber: `70231100${1000 + i}`, trackingCarrier: "Canada Post" } : {}), ...(state === "done" ? { deliveredAt: at(Math.max(0, ago - 3)) } : {}),
    ...(who === 1 ? { locale: "fr-CA" } : {}),
  };
  o.customer.address = o.shippingAddress;
  // About a third used one of BUSY_DISCOUNTS.
  const used = i % 4 === 1 ? ["d1", "WINTER10", subtotal * 0.1] : i % 9 === 3 ? ["d2", "HELLO15", subtotal * 0.15] : i % 13 === 6 ? ["d3", "", 8] : null;
  if (used) Object.assign(o, { appliedDiscount: used[1] ? { id: used[0], code: used[1], type: "percentage" } : { id: used[0], code: null, automatic: true, title: "Two mugs for $48", type: "fixed" }, discount: used[2], total: o.total - Number(used[2]) });
  if (state !== "address") o.operations = { addressReviewed: addressKey(o) };
  if (state === "label") o.operations.packed = packingKey(o);
  return o;
});

/** Settings › Checkout questions, and one order's answers to them (a delivery day four days from now). */
export const BUSY_QUESTIONS = [
  { id: "when", kind: "date", label: "When should it arrive?", required: true, notice: 2, ahead: 60, weekdays: [1, 2, 3, 4, 5] },
  { id: "engrave", kind: "text", label: "Name for the engraving?", only: ["candle", "mug"], max: 20 },
  { id: "wrap", kind: "pick", label: "How should we wrap it?", required: true, choices: [{ id: "plain", label: "Plain" }, { id: "brown", label: "Brown paper" }, { id: "ribbon", label: "Ribbon" }] },
];
export const busyAnswers = () => [
  { id: "when", kind: "date", label: "When should it arrive?", value: day(-4) }, { id: "engrave", kind: "text", label: "Name for the engraving?", value: "Elin" },
  { id: "wrap", kind: "pick", label: "How should we wrap it?", value: "Brown paper" },
];

/** The same orders, each answering the questions above. */
export const withAnswers = (orders: any[]) => orders.map((o, i) => (i % 5 === 4 ? o : { ...o, answers: [
  { id: "when", kind: "date", label: "When should it arrive?", value: day(i < 9 ? -2 - (i % 4) : i) },
  ...(i % 3 === 0 ? [{ id: "engrave", kind: "text", label: "Name for the engraving?", value: ["Elin", "Mum & Dad", "June 12", "Theo", "Home"][i % 5] }] : []),
  { id: "wrap", kind: "pick", label: "How should we wrap it?", value: ["Brown paper", "Ribbon", "Brown paper", "Plain", "Ribbon", "Brown paper"][i % 6] }] }));

/** Activity logs: three days of changes. */
const hoursAgo = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
export const BUSY_ACTIVITY = ([
  ["catalog", "Updated book: Dinner plates", 1], ["orders", "Order archived: 1042", 2], ["campaigns", "Created campaign: WINTER10", 3], ["settings", "Updated settings: taxes, info", 26],
  ["shipping", "Updated shipping profile: Fragile", 27], ["security", "New two-step backup codes made for owner@example.com", 28], ["catalog", "Created book: Linen napkins", 50],
  ["customers", "Brought 212 customers over", 51], ["settings", "Changed the checkout questions", 52], ["inventory", "Counted stock: Candle tin set", 53],
] as const).map(([type, message, h], i) => ({ id: `a${i}`, type, message, createdAt: hoursAgo(h) }));

export function busyRecords(records: any): any {
  const code = "CAD";
  const books = PRODUCTS.map(([id, title, price, , , , made]) => ({ id: `item-${id}`, title, author: "", maxPrint: made, threshold: 5, listPrice: price, currency: code }));
  const shop = (i: number) => ["Corner Goods", "Harbour Gifts", "Atelier Nord", "Mill Street Mercantile"][i / 5];
  const soldOf = (i: number) => [6, 9, 4, 0][i / 5];
  const states: Record<string, any> = Object.fromEntries(PRODUCTS.map(([id, , price, stock, , , made], i) => {
    const away = i % 5 === 0 ? 12 : 0;
    const web = BUSY_ORDERS.filter((o) => o.paymentStatus === "paid").flatMap((o) => o.items.filter((l: any) => l.id === id).map((l: any) => ({ num: o.orderId, chan: "Website", qty: l.quantity, price, date: o.createdAt.slice(0, 10), shipName: o.customer.name, shipEmail: o.customer.email })));
    const left = Math.max(0, made - stock - away - web.reduce((n: number, h: any) => n + h.qty, 0));
    const months = [5, 12, 19, 33, 47, 61, 75, 96, 118, 140, 171, 203];
    const till = left ? months.map((ago, k) => ({ num: "", chan: ["POS", "Book Fair", "Direct", "Consignment"][(k + i) % 4], qty: Math.floor(left / months.length) + (k < left % months.length ? 1 : 0), price, date: day(ago) })).filter((h) => h.qty) : [];
    return [`item-${id}`, {
      hist: [...web, ...till],
      stores: away ? [{ id: i + 1, name: shop(i), contact: ["Maya", "Jules", "Camille", "Ruth"][i / 5], email: `${shop(i).split(" ")[0].toLowerCase()}@example.com`, city: ["Halifax", "Toronto", "Montréal", "Hudson"][i / 5], region: ["NS", "ON", "QC", "NY"][i / 5], country: i / 5 === 3 ? "United States" : "Canada", rate: 40, sent: away + soldOf(i), sold: soldOf(i), returned: 0, outstanding: away, amountOwed: i / 5 < 2 ? soldOf(i) * price * 0.6 : 0 }] : [],
      ledger: away ? [{ id: `sh${i}`, type: "Shipment", storeId: i + 1, storeName: shop(i), qty: away + soldOf(i), date: day(90 + i), status: "OK" },
        ...(soldOf(i) ? [{ id: `sl${i}`, type: "Sale", storeId: i + 1, storeName: shop(i), qty: soldOf(i), rate: 40, amountDue: soldOf(i) * price * 0.6, date: day(50), status: i / 5 < 2 ? "pending" : "paid" }] : [])] : [],
      invoices: away && soldOf(i) && i !== 5 ? [{ id: `iv${i}`, num: `INV-20${i}`, status: i ? "paid" : "sent", ...(i ? { paidAt: Date.parse(at(24)) } : {}), date: day(48), dueDate: day(18), total: soldOf(i) * price * 0.6, currency: code, storeName: shop(i), storeEmail: `${shop(i).split(" ")[0].toLowerCase()}@example.com`, storeId: i + 1 }] : [],
    }];
  }));
  // Invoices to people as well as shops, one of them late, one still a draft.
  const bill = (id: string, num: string, storeName: string, total: number, ago: number, due: number, more: any) => ({ id, num, storeName, total, date: day(ago), dueDate: day(due), currency: code, billTo: "person", storeEmail: `${storeName.split(" ")[0].toLowerCase()}@example.com`, ...more });
  states["item-tea"].invoices = [
    bill("ip1", "INV-231", "Maple Room Café", 312, 40, 9, { status: "sent" }), bill("ip2", "INV-238", "Priya Nair", 96, 12, -5, { status: "sent" }),
    bill("ip3", "INV-240", "Studio Lark", 540, 6, -24, { status: "sent" }), bill("ip4", "INV-241", "Dana Oduya", 128, 1, -29, { status: "draft" }),
    bill("ip5", "INV-226", "Studio Lark", 275, 52, 22, { status: "paid", paidAt: Date.parse(at(20)) }), bill("ip6", "INV-219", "Tom Wells", 64, 80, 50, { status: "paid", paidAt: Date.parse(at(62)) }),
  ];
  // Quotes out, won and lost, and four customers billed on a schedule.
  const quote = (id: string, storeName: string, total: number, ago: number, until: number, more: any) => ({ id, num: `Q-${day(ago).slice(0, 4)}-0${id.slice(1)}`, storeName, total, date: day(ago), validUntil: day(until), currencyCode: code, billTo: "person", storeEmail: `${storeName.split(" ")[0].toLowerCase()}@example.com`, items: [], ...more });
  states["item-tea"].quotes = [
    quote("q31", "Studio Lark", 1240, 4, -9, { status: "sent" }), quote("q30", "Maple Room Café", 486, 9, -21, { status: "sent" }), quote("q29", "Hana Ito", 220, 2, -28, { status: "draft" }),
    quote("q28", "Tom Wells", 340, 20, -10, { status: "accepted", acceptedAt: Date.parse(at(6)), invoiceNum: "INV-242" }), quote("q27", "Priya Nair", 175, 31, 1, { status: "accepted", acceptedAt: Date.parse(at(19)), invoiceNum: "INV-239" }),
    quote("q26", "Harbour Gifts", 610, 48, 18, { status: "sent" }), quote("q25", "Dana Oduya", 90, 60, 30, { status: "declined" }), quote("q24", "Studio Lark", 275, 70, 40, { status: "accepted", acceptedAt: Date.parse(at(54)), invoiceNum: "INV-226" }),
  ];
  const repeat = (id: string, storeName: string, total: number, every: string, next: number, made: number, more: any = {}) => ({ id, storeName, total, every, nextDate: day(-next), currencyCode: code, billTo: "person", storeEmail: `${storeName.split(" ")[0].toLowerCase()}@example.com`, status: "active", autoEmail: true, items: [], made: Array.from({ length: made }, (_, i) => ({ date: day((made - i) * 30 - next), num: `INV-1${id.slice(1)}${String(i + 1).padStart(2, "0")}`, invoiceId: `mk-${id}-${i}` })), ...more });
  states["item-tea"].recurringInvoices = [repeat("r1", "Maple Room Café", 180, "month", 6, 5), repeat("r2", "Studio Lark", 320, "quarter", 19, 2), repeat("r3", "Hana Ito", 24, "week", 3, 9), repeat("r4", "Tom Wells", 60, "month", 14, 3, { status: "paused" })];
  // The invoices those schedules made: all paid but the newest.
  for (const r of states["item-tea"].recurringInvoices) r.made.forEach((m: any, i: number) => states["item-tea"].invoices.push({
    id: m.invoiceId, num: m.num, storeName: r.storeName, storeEmail: r.storeEmail, total: r.total, date: m.date, dueDate: day(-(4 + 3 * r.made.length)), currency: code, billTo: "person",
    ...(i < r.made.length - 1 ? { status: "paid", paidAt: Date.parse(m.date) + (6 + (i % 4)) * 86_400_000 } : { status: "sent" }) }));
  // Four makers with a share of what their product sells for: some owed, some paid in earlier years.
  const makers: Array<[string, string, number]> = [["item-mug", "Wren Abara", 40], ["item-jumper", "Ines Moreau", 50], ["item-cardigan", "Theo Lindqvist", 35], ["item-napkins", "Hana Ito", 45]];
  for (const [i, [id, author, artistPct]] of makers.entries()) {
    const at = books.find((b) => b.id === id) as any;
    if (!at) continue;
    Object.assign(at, { author, productionCost: 0, profitTiers: [{ revenueUpTo: null, artistPct }] });
    states[id].artistPayouts = (i > 2 ? [2600] : [90, 160, 130, 210].slice(i % 2)).map((n, k, all) => ({ id: `pay${i}${k}`, date: day(40 + (all.length - 1 - k) * 365), amount: n, settlement: { heldSales: [], expenses: [], cur: code, priorPayoutIds: Array.from({ length: k }, (_, j) => `pay${i}${j}`), balance: { direction: "to-artist", amount: n } } }));
  }
  const makerNotes = {
    "wren abara": { kind: "royalty", email: "wren@example.com", address: "14 Larch Lane\nPeterborough ON K9H 1A1" }, "ines moreau": { kind: "royalty", email: "ines@example.com" },
    "theo lindqvist": { kind: "work", email: "theo@example.com" }, "hana ito": { kind: "goods" },
  };
  // What each product cost to make, about a fifth of its price, so profit has a "Making it" step.
  for (const b of books as any[]) if (!b.productionCost && b.maxPrint > 0) b.productionCost = Math.round(b.maxPrint * (Number(b.listPrice) || 0) * 0.22);
  // Paid orders still on the shelf by the door, and three that cost more to post than the buyer paid.
  const post = (item: string, num: string, who: number, ago: number, qty: number, more: any = {}) => states[`item-${item}`].hist.push({ num, chan: "Website", qty, price: product(item)[2], date: day(ago), shipName: PEOPLE[who], shipCity: PLACES[who % 5][0], shipCountry: PLACES[who % 5][2], ...more });
  post("bowls", "P-310", 4, 9, 1); post("cardigan", "P-314", 2, 7, 1); post("mug", "P-318", 6, 5, 2); post("print", "OLD-7", 9, 4, 1); post("tea", "P-322", 11, 3, 3);
  const dear: Array<[string, string, number, number, number]> = [["stool", "S-101", 4, 12, 41.2], ["plates", "S-107", 9, 14, 27.5], ["towels", "S-112", 3, 9, 15.8]];
  dear.forEach(([item, num, who, paid]) => post(item, num, who, 20, 1, { shippingPaid: paid, shipped: true }));
  const businessExpenses = [...(records.taxCenter?.businessExpenses || []), ...dear.map(([, num, , , cost]) => ({ id: `ship-${num}`, cat: "Shipping & Postage", desc: "Parcel", amount: cost, baseAmount: cost, date: day(19), shippingOrderNumber: num, shippingMatchStatus: "matched" })), ...spent()];
  const thisYear = Number(day(0).slice(0, 4)), monthNow = Number(day(0).slice(5, 7));
  const closedRows = Array.from({ length: Math.max(0, monthNow - 2) }, (_, i) => ({ id: `${thisYear}-${String(i + 1).padStart(2, "0")}`, at: new Date(Date.UTC(thisYear, i + 1, 3, 15)).toISOString(), by: "Fern Avery" }));
  const costLimits = { [thisYear]: { "Rent & Utilities": 3300, "Booths & Fairs": 1100, "Materials & Supplies": 1500, "Marketing & Advertising": 1400, "Software & Subscriptions": 600, "Shipping & Postage": 400 } };
  const homeYears = { [thisYear]: { way: "share", unit: "rooms", room: 1, home: 5, hours: 0, months: 12, costs: { rent: 14400, power: 1860, insurance: 420, tax: 0, upkeep: 0, other: 0 } } };
  // The saved count each item carries, which stock value and the year-end count read.
  for (const b of books as any[]) if (states[b.id] && states[b.id].stock == null) states[b.id].stock = deriveOnHand(states[b.id], b);
  return { ...records, books, states, taxCenter: { ...records.taxCenter, costLimits, homeYears, businessExpenses, makers: makerNotes, ...(POT ? { taxPot: { percent: 22, aside: { [day(0).slice(0, 4)]: 3200 } } } : {}), ...(FILED ? filedYear() : {}), ...(CLOSED ? { closedMonths: closedRows } : {}) } };
}

/** A year of a small maker's spending: rent, clay, fairs, one thing logged twice and a kiln claimed as a big purchase. */
function spent() {
  const slip = "/icon.svg";
  const cost = (id: string, ago: number, cat: string, desc: string, vendor: string, amount: number, taxPaid = 0, more: any = {}) => ({ id, date: day(ago), cat, desc, vendor, amount, baseAmount: amount, taxPaid, currency: "CAD", ...(more.receipt === null ? {} : { receipt: slip }), ...more, ...(more.receipt === null ? { receipt: "" } : {}) });
  return [
    ...Array.from({ length: 10 }, (_, i) => cost(`sp-rent${i}`, 23 + i * 30, "Rent & Utilities", "Studio rent", "Dovercourt Studios", 300, 34.51)),
    cost("sp-clay", 2, "Materials & Supplies", "Clay, 4 boxes", "Northside Clay", 186.4, 21.44), cost("sp-tape1", 11, "Materials & Supplies", "Packing tape", "Paper & Box Co.", 23.6, 2.71), cost("sp-tape2", 12, "Materials & Supplies", "Packing tape", "Paper & Box Co.", 23.6, 2.71),
    cost("sp-glaze", 64, "Materials & Supplies", "Glaze and brushes", "Northside Clay", 412, 47.4), cost("sp-boxes", 90, "Materials & Supplies", "Mailing boxes, 500", "Paper & Box Co.", 638, 73.4),
    cost("sp-fair", 19, "Booths & Fairs", "Table at Winter Makers Fair", "Winter Makers Fair", 640, 73.63), cost("sp-fair2", 170, "Booths & Fairs", "Summer market, two days", "Harbourfront Market", 520, 59.82),
    cost("sp-ads", 41, "Marketing & Advertising", "Postcards for the holidays", "Example Print Co.", 288, 33.13), cost("sp-photos", 120, "Marketing & Advertising", "Product photos", "Lena Park", 620, 0, { receipt: null }),
    cost("sp-soft", 33, "Software & Subscriptions", "Photo editing, one year", "Pixel Desk", 312, 35.89), cost("sp-soft2", 200, "Software & Subscriptions", "Design program, one year", "Drawline", 300, 34.51),
    cost("sp-ins", 210, "Insurance", "Shop insurance", "Maple Mutual", 540), cost("sp-lunch", 19, "Meals & Entertainment", "Lunch at the fair", "Corner Deli", 32.4, 0, { receipt: null }),
    cost("sp-kiln", 75, "Equipment & Tools", "Electric kiln", "Potter’s House", 3890, 447.52, { capital: true, big: { kind: "equipment", name: "Electric kiln", part: 100 } }),
    cost("sp-laptop", 260, "Equipment & Tools", "Laptop", "Byte Shop", 1690, 194.42, { capital: true, big: { kind: "computer", name: "Laptop", part: 80 } }),
  ];
}

/** Product pages opened each day, by this shop's own products. */
export const busyViews = (visits: number) => Object.fromEntries([["mug", 0.3], ["cardigan", 0.22], ["print", 0.17], ["stool", 0.15], ["jumper", 0.12], ["tee", 0.09], ["tea", 0.07], ["oil", 0.04], ["plates", 0.08], ["towels", 0.06], ["notebook", 0.11], ["bowls", 0.05], ["tins", 0.07], ["kombucha", 0.03]].map(([id, part]) => [id, Math.round(visits * (part as number))]));

/** A day of the busy shop's own counter: a rising, uneven stream of people, further into checkout than most get, and a few things going wrong. */
export function busyDay(row: any): any {
  const n = Math.round(Date.parse(`${row.date}T00:00:00Z`) / DAY), ago = Math.round(Date.now() / DAY) - n, week = new Date(`${row.date}T12:00:00Z`).getUTCDay();
  const visits = Math.max(6, Math.round((52 - Math.min(30, ago * 0.16)) * (1 + 0.22 * Math.sin(n / 3.1) + 0.12 * Math.sin(n * 1.7)) * (week === 0 || week === 4 ? 1.25 : week === 2 ? 0.8 : 1)));
  const part = (share: number) => Math.round(visits * share);
  return { ...row, visits,
    sources: { instagram: part(0.36), direct: part(0.28), "google com": part(0.22), newsletter: part(0.09), "chatgpt com": n % 3 ? 0 : 1 },
    devices: { phone: part(0.68), computer: part(0.27), tablet: part(0.05) },
    bookViews: busyViews(visits), bookAdds: { mug: part(0.05), cardigan: part(0.02) }, unbuyableViews: { tins: part(0.07), kombucha: part(0.03) }, wishlistAdds: { cardigan: n % 2, stool: n % 3 ? 0 : 1, plates: n % 5 ? 0 : 1 },
    funnel: { view: part(0.62), add_to_cart: part(0.15), checkout_start: part(0.07), purchase: n % 3 ? 1 : 0 },
    checkout: { email: part(0.065), address: part(0.05), delivery: part(0.045), pay: part(0.035), fields: n % 4 ? 0 : 1, declined: n % 6 ? 0 : 1, failed: n % 29 ? 0 : 1 },
    vitals: { phone_ggg: part(0.38), phone_ogg: part(0.17), phone_pog: part(0.08), computer_ggg: part(0.23), computer_ogg: part(0.03) },
    searches: { mug: 2, scarf: 1, ...(n % 3 ? {} : { "gift box": 1 }), ...(n % 4 ? {} : { candle: 1 }) }, noResults: n % 5 ? {} : { teapot: 1 } };
}

export const BUSY_DISCOUNTS = [
  { id: "d1", code: "WINTER10", method: "code", type: "percentage", value: 10, minOrderAmount: 30, isActive: true, usageCount: 41, usageLimit: 100, expiryDate: day(-5), createdAt: at(30) },
  { id: "d2", code: "HELLO15", method: "code", type: "percentage", value: 15, isActive: true, usageCount: 12, createdAt: at(90) },
  { id: "d3", method: "automatic", title: "Two mugs for $48", type: "fixed", value: 8, minQuantity: 2, isActive: true, usageCount: 19, createdAt: at(60) },
  { id: "d4", code: "SHIPFREE", method: "code", type: "freeship", minOrderAmount: 80, isActive: true, usageCount: 7, createdAt: at(45) },
  { id: "d5", code: "LAUNCH", method: "code", type: "freeship", isActive: true, expiryDate: day(40), usageCount: 31, createdAt: at(200) },
  { id: "d6", code: "FRIENDS", method: "code", type: "fixed", value: 5, isActive: false, usageCount: 3, createdAt: at(150) },
];

export const BUSY_GIFT_CARDS = [
  { id: "g1", last4: "4F2A", balanceMinor: 5000, initialMinor: 5000, currency: "CAD", source: "order", orderId: "busy12", recipientName: "Cleo Tran", recipientEmail: "cleo@example.com", code: "FERN-7K2M-QX4T-4F2A", createdAt: at(3), history: [{ type: "issued", minor: 5000, orderId: "busy12", at: at(3) }] },
  { id: "g2", last4: "77B1", balanceMinor: 1850, initialMinor: 7500, currency: "CAD", source: "order", orderId: "busy20", recipientName: "Gus Lind", recipientEmail: "gus@example.com", code: "FERN-2M9P-LD6R-77B1", expiresOn: day(-12), createdAt: at(26), history: [{ type: "issued", minor: 7500, orderId: "busy20", at: at(26) }, { type: "redeemed", minor: 5650, orderId: "busy22", at: at(9) }] },
  { id: "g3", last4: "9E04", balanceMinor: 2500, initialMinor: 2500, currency: "CAD", source: "manual", recipientName: "Hana Ito", recipientEmail: "hana@example.com", code: "FERN-6T3W-PB8N-9E04", createdAt: at(34), history: [{ type: "issued", minor: 2500, at: at(34) }] },
  { id: "g4", last4: "B810", balanceMinor: 0, initialMinor: 4000, currency: "CAD", source: "order", orderId: "busy30", recipientName: "Kit Alder", createdAt: at(70) },
  { id: "g5", last4: "0C9D", balanceMinor: 5000, initialMinor: 5000, currency: "CAD", source: "manual", enabled: false, createdAt: at(90) },
];

/** Products inside the two hand-picked collections, and reviews of real products of this shop. */
/** Social posts with product photos: one turned down, three waiting, the rest out (the Social posts page). */
const FB = { id: "fb:111", kind: "facebookPage", name: "Example Press" }, IG = { id: "ig:222", kind: "instagram", name: "@examplepress" }, PIN = { id: "pin:900", kind: "pinterestBoard", name: "New books" };
export const BUSY_POSTS = ([
  ["mug", "Back on the shelf: our stoneware mug, thrown and glazed by hand.", 0.1, "partly", [FB, PIN]], ["cardigan", "New this week. One of each size.", -1, "scheduled", [FB, IG]],
  ["print", "Botanical print, now in A3.", -3, "scheduled", [IG]], ["tea", "A warm cup for a cold week.", -6, "scheduled", [FB, IG, PIN]],
  ["napkins", "Linen napkins, set of four.", 3, "posted", [FB, IG]], ["candle", "Tin candles, three new scents.", 7, "posted", [IG]], ["stool", "The oak stool is made to order.", 12, "posted", [FB, IG, PIN]],
] as [string, string, number, string, (typeof FB)[]][]).map(([id, caption, ago, status, places], i) => {
  const p = BUSY_PRODUCTS.find((b) => b.id === id) || BUSY_PRODUCTS[i];
  const when = new Date(Date.now() - ago * 86_400_000).toISOString();
  return { id: `bp${i}`, bookId: p.id, bookTitle: p.title, imageUrl: p.photos[0]?.url || "", caption, status, sendAt: when, createdAt: when, places,
    results: status === "scheduled" ? {} : Object.fromEntries(places.map((x) => [x.id, status === "partly" && x === PIN ? { state: "failed", message: "Pinterest turned that down. Check the photo and the words, then try again." } : { state: "posted" }])) };
});
export const BUSY_COLLECTIONS: Record<string, string[]> = { "Staff picks": ["mug", "cardigan", "print", "tea", "stool"], "Gifts under $40": ["candle", "notebook", "jam"] };
export const BUSY_REVIEWED = ["mug", "jumper", "mug", "print", "candle", "tins"];

/** Settings filled in, for judging the Settings pages (`?busy=1`). */
export const BUSY_SETTINGS = {
  info: { name: "Fern & Kiln", email: "hello@fernandkiln.example", description: "Stoneware, linen and small-batch things for the table, made by eleven makers we know by name." },
  location: { street: "12 Example Street", city: "Hamilton", state: "Ontario", zip: "L8P 1A1", country: "Canada", phone: "" },
  social: { instagram: "https://instagram.com/example" },
  policies: { shipping: "Sent in two days." },
  payments: { testMode: false, stripe: { connected: true, publicKey: "pk_live_exampleexampleexample1", secretKeyStored: true }, paypal: { connected: false },
    manualMethods: [{ id: "m1", type: "bank", name: "e-Transfer", instructions: "Send it to hello@fernandkiln.example.", enabled: true }] },
  taxes: { collect: true, setup: { country: "CA", registered: true, method: "regular", frequency: "quarterly", businessNumber: "123456789 RT0001", ratesChecked: "2026-12-05", doneAt: at(170) } },
};
export const BUSY_PRIVACY = [
  { id: "pr1", email: "cleo.tran@example.com", type: "delete", status: "open", verified: true, createdAt: at(1), message: "Please remove my account." },
  { id: "pr2", email: "gus.lind@example.com", type: "copy", status: "open", createdAt: at(3) },
  { id: "pr3", email: "hana.ito@example.com", type: "copy", status: "done", createdAt: at(31) },
];
const flat = (id: string, name: string, base: number, additional: number, deliveryDays: string) => ({ id, name, type: "flat", enabled: true, base, additional, deliveryDays });
export const BUSY_PROFILES = [
  { id: "general-profile", name: "General", zones: [
    { id: "z1", name: "Canada", countries: ["CA"], rates: [flat("r1", "Standard", 8, 3, "3-5")] },
    { id: "z2", name: "United States", countries: ["US"], rates: [flat("r2", "Tracked", 14, 4, "5-10")] },
    { id: "z3", name: "Everywhere else", countries: [], restOfWorld: true, rates: [flat("r3", "Airmail", 26, 9, "10-20")] }] },
  { id: "fragile", name: "Fragile", zones: [{ id: "z4", name: "Canada", countries: ["CA"], rates: [flat("r4", "Packed by hand", 15, 6, "3-5")] }, { id: "z5", name: "Everywhere else", countries: [], restOfWorld: true, rates: [flat("r5", "Packed by hand", 48, 20, "10-20")] }] },
];
