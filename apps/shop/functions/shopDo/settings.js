// The helper and everyday settings, and the stockroom's pages (overnight round, steps 15 and 16, 23 December 2026).
// Shop details and policies change with a yes. Payments, tax, the team, sign-in and the plan stay the owner's: the
// helper only opens the page. The stockroom's books live with the stockroom, so an expense, a count or a supplier order
// opens filled in and the owner saves it there.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, listed, money, day, dayWords, lineAt } = require("./common");

const PATH = "settings/website";
const DETAILS = {
  name: [["info", "name"], "Shop name", 100], description: [["info", "description"], "About line", 150], email: [["info", "email"], "Contact email", 254],
  street: [["location", "street"], "Street", 200], city: [["location", "city"], "City", 100], region: [["location", "state"], "Province or state", 100], postcode: [["location", "zip"], "Postal code", 20],
};
const POLICIES = { shipping: "Shipping policy", returns: "Returns policy", privacy: "Privacy policy", terms: "Terms of service" };
const PAGES = {
  payments: "Payments", taxes: "Sales tax", team: "Team", security: "Security", plan: "Plan and billing", shipping: "Shipping", notifications: "Emails",
  google: "Google", apps: "Apps", data: "Your data", move: "Move your shop", close: "Close shop",
};
// The same list as admin/stockroom/taxExpense.ts EXPENSE_CATEGORIES (settings.test.js compares them).
const EXPENSES = [
  "Software & Subscriptions", "Marketing & Advertising", "Printing & Production", "Editorial & Proofreading", "Illustration & Photography", "Rights & Permissions",
  "ISBN, Barcodes & Cataloging", "Shipping & Postage", "Warehousing & Fulfillment", "Packaging Materials", "Office Supplies", "Home Office", "Travel", "Meals & Entertainment",
  "Professional Services", "Sales Processing Fees", "Books, Research & Reference", "Events & Exhibitions", "Other",
];

async function details(ctx, request) {
  const { data } = await ctx.read(PATH), lines = [];
  for (const [name, [at, label, max]] of Object.entries(DETAILS)) {
    if (!given(request[name])) continue;
    const to = text(request[name], max);
    if (name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) refuse("That email address doesn't look right.");
    const line = lineAt(PATH, data, at, to, { on: "Your shop", label });
    if (line.from !== to) lines.push(line);
  }
  return { lines };
}

async function policy(ctx, request) {
  const which = String(request.which ?? "").trim().toLowerCase(), words = text(request.words, 20000);
  const label = Object.hasOwn(POLICIES, which) ? POLICIES[which] : refuse("Say which policy: shipping, returns, privacy or terms.");
  if (!words) refuse("Say what the policy should say.");
  const { data } = await ctx.read(PATH), before = text(data.policies?.[which], 20000), add = String(request.how ?? "add").trim().toLowerCase() !== "replace";
  if (add && before.includes(words)) return { label, lines: [] };
  const to = add && before ? `${before}\n\n${words}` : words;
  if (to.length > 20000) refuse("That policy is too long. Shorten it in Settings.");
  return { label, lines: [lineAt(PATH, data, ["policies", which], to, { on: "Your policies", label, show: { from: before ? (add ? "What's there now" : before) : "Nothing", to: add && before ? `The same, and: ${words}` : words } })] };
}

// Every other page of the admin, by its menu address (riso/nav.ts, combined.ts): the name it shows and when to use it.
// areas.test.js fails when a page is added to the admin and not here, so the helper always knows them all.
const PLACES = {
  overview: ["Home"], analytics: ["Analytics", "visitors, traffic, what sells"], orders: ["Orders", "make an order, a payment link, mark paid, returns, labels, pick lists"],
  customers: ["Customers", "store credit, points, one person's history"], inventory: ["Count"], catalog: ["Products", "a product's own page, photos, bulk changes, bringing products over"], collections: ["Collections"],
  discounts: ["Discounts"], giftCards: ["Gift cards", "make, change or resend one"], newsletter: ["Newsletter"], tellFriend: ["Tell a friend"], bringBack: ["Bring people back"],
  reviews: ["Reviews", "approve, hide, reply"], messages: ["Messages", "read, answer, archive"],
  bookings: ["Bookings", "make a booking, block time, rooms, packs, waiting list"], takePayment: ["Take a payment"],
  events: ["Events", "tickets, guest list"], classes: ["Classes", "timetable, check-in"], giving: ["Donations"], memberships: ["Members"], rentals: ["Rentals"],
  channels: ["Sales channels", "Google, Facebook, Instagram, Pinterest, TikTok"], socialPosts: ["Social posts"], searchCheck: ["Search", "how ready the shop is for Google"], design: ["Online store", "website look, starters, Studio, menus, pages"],
  reorder: ["Reorder"], sales: ["All sales", "every sale in one list"], alerts: ["Alerts"], help: ["Help"],
  "settings/general": ["Your shop", "opening the shop, pausing it, languages, units, web address"],
  "stockroom/todo": ["To-do"], "stockroom/dashboard": ["Stock and sales", "each product's copies and where they are"], "stockroom/history": ["Sales history", "change or void a sale made in person"],
  "stockroom/manual": ["Record a sale", "a sale made somewhere else"], "stockroom/pos": ["Till", "sell at a fair or counter, end of day"], "stockroom/shipping": ["Parcels"],
  "stockroom/consignment": ["Stockists", "send copies, returns, what a shop owes"], "stockroom/invoices": ["Invoices", "make, send, chase, mark paid"], "stockroom/quotes": ["Quotes"], "stockroom/recurring": ["Repeating invoices"],
  "stockroom/qrcodes": ["QR codes"], "stockroom/reconcile": ["Money in and out", "bank lines, card payouts, matching"], "stockroom/payouts": ["Payments", "payouts to the bank"], "stockroom/expenses": ["Expenses and receipts", "receipts, suppliers' bills, trips, repeating costs"],
  "stockroom/taxcenter": ["Tax centre", "sales tax to file, past returns"], "stockroom/books": ["Tax & Bookkeeping", "how the year is going"], "stockroom/artists": ["Shares and royalties", "what an author or partner is owed"], "stockroom/bkreports": ["Reports", "every download and spreadsheet"],
  "stockroom/intel": ["Insights"], "stockroom/sheets": ["Sales spreadsheet"], "stockroom/backups": ["Backups"],
};

async function placeOpen(_ctx, request) {
  const place = String(request.place ?? "").trim();
  const [name] = Object.hasOwn(PLACES, place) ? PLACES[place] : refuse("I can't open that page. Use the menu.");
  return { tab: place, title: name, button: `Open ${name}`, hint: "You do this one on its own page.", rows: [] };
}

async function pageOpen(_ctx, request) {
  const page = String(request.page ?? "").trim().toLowerCase();
  const name = Object.hasOwn(PAGES, page) ? PAGES[page] : refuse("I can't open that page. Use the menu.");
  return { tab: `settings/${page}`, title: name, button: `Open ${name}`, hint: "You change this one yourself.", rows: [] };
}

async function expenseOpen(ctx, request) {
  const desc = text(request.what, 200), amount = money(request.amount, "Say how much it was.");
  if (!desc) refuse("Say what it was for.");
  if (!(amount > 0)) refuse("Say how much it was.");
  const on = day(request.day) || shopDate(ctx.now);
  if (on > shopDate(ctx.now)) refuse("That day hasn't come yet.");
  const cat = EXPENSES.find((c) => c.toLowerCase() === String(request.category ?? "").trim().toLowerCase()) || "Other";
  const currency = /^[A-Za-z]{3}$/.test(String(request.currency ?? "").trim()) ? String(request.currency).trim().toUpperCase() : "";
  return {
    tab: "stockroom/expenses", title: "New expense", button: "Open it in Expenses", hint: "It's saved when you press Add expense there.",
    prefill: { expense: { desc, cat, date: on, amount: String(amount), ...(currency ? { currency } : {}) } },
    rows: [["For", desc], ["Amount", `${amount.toFixed(2)}${currency ? ` ${currency}` : ""}`], ["Day", dayWords(on)], ["Kind", cat]],
  };
}

const reorderOpen = async (ctx, request) => {
  const picked = given(request.products) ? await ctx.products(request.products, { max: 40 }) : [];
  return { tab: "reorder", title: "What to order", button: "Open the reorder list", hint: "It works out how many to order. You send the order yourself.", rows: picked.length ? [["Look for", listed(picked.map((p) => text(p.book.title, 200)), 12)]] : [] };
};
const countOpen = async () => ({ tab: "inventory", title: "Count your stock", button: "Start the count", hint: "Nothing changes until you press Finish count there.", prefill: { count: { start: true } }, rows: [] });

module.exports = {
  actions: {
    "shop.details": { kind: "setting", log: "settings", ai: `any of ${Object.keys(DETAILS).map((k) => `${k}?`).join(", ")}: change the shop's own details (exactly what the owner gives)`, plan: details, summary: (p) => `Change ${p.lines.length === 1 ? "one of your shop's details" : "your shop's details"}` },
    "shop.policy": { kind: "setting", log: "settings", ai: `which (${Object.keys(POLICIES).join(", ")}), words (only what the owner said, written clearly; never add a promise or a rule), how? ("add" puts it after what's there, "replace" only when the owner gives the whole new policy): change a policy`, plan: policy, summary: (p) => `Change your ${p.label.toLowerCase()}` },
  },
  opens: {
    "settings.open": { ai: `page (${Object.keys(PAGES).join(", ")}): open a settings page for what only the owner may change (payments, tax, the team, sign-in, the plan). Only when the owner asks for that page or setting, never as a step you added to a plan yourself`, plan: pageOpen },
    "page.open": { ai: `place (one of: ${Object.entries(PLACES).map(([id, [name, holds]]) => `${id} = ${name}${holds ? ` (${holds})` : ""}`).join("; ")}): open any other page, when the owner asks to go there or asks for something real that only that page does. Never when something above does it, never for a question you can answer, and never as a step you added yourself`, plan: placeOpen },
    "expense.log": { ai: `what, amount, day?, currency? (only when named), category? (${EXPENSES.join("; ")}): open a new expense filled in; the owner saves it`, plan: expenseOpen },
    "stock.reorder": { ai: "products? (ids): open the reorder list, which works out what to order from suppliers and how many", plan: reorderOpen },
    "stock.count": { ai: "open a stock count, to count what is on the shelf", plan: countOpen },
  },
  EXPENSES,
  PAGES,
  PLACES,
};
