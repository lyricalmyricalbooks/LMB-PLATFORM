// The helper and everyday settings, and the stockroom's pages (overnight round, steps 15 and 16, 23 December 2026).
// Shop details, policies, limits, and opening or pausing the shop change with a yes. Payments, keys, the team, sign-in,
// the plan and closing the shop stay the owner's: the helper only opens the page. Shipping, sales tax and emails have
// files of their own (delivery.js, taxes.js, emails.js). The stockroom's books live with the stockroom, so a count or the reorder list
// opens and the owner saves it there.
"use strict";
const { SOCIAL_NETWORKS, readSocialInput, savedSocialAccounts } = require("../shared/socialLinks");
const { digitalCountries, EVERY_OTHER_COUNTRY } = require("../shared/digitalFiles");
const { findCountry } = require("../shared/shippingZones");
const { refuse, text, given, count, several, same, listed, lineAt } = require("./common");

const PATH = "settings/website";
const DETAILS = {
  name: [["info", "name"], "Shop name", 100], description: [["info", "description"], "About line", 150], email: [["info", "email"], "Contact email", 254],
  legal_name: [["info", "legalName"], "Legal name", 120], phone: [["location", "phone"], "Phone", 40],
  street: [["location", "street"], "Street", 200], city: [["location", "city"], "City", 100], region: [["location", "state"], "Province or state", 100], postcode: [["location", "zip"], "Postal code", 20],
};
const POLICIES = { shipping: "Shipping policy", returns: "Returns policy", privacy: "Privacy policy", terms: "Terms of service" };
const PAGES = {
  payments: "Payments", taxes: "Sales tax", accounts: "Customer accounts", questions: "Checkout questions", rules: "Rules", team: "Team", security: "Security", plan: "Plan and billing", refer: "Refer a shop", shipping: "Shipping", notifications: "Emails",
  google: "Google", apps: "Apps", data: "Your data", move: "Move your shop", close: "Close shop",
};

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

const ACCOUNTS = Object.fromEntries(SOCIAL_NETWORKS.flatMap((n) => [[n.key, n], [n.name.toLowerCase(), n]]));
async function social(ctx, request) {
  const said = String(request.where ?? "").trim().toLowerCase(), network = Object.hasOwn(ACCOUNTS, said) ? ACCOUNTS[said] : refuse(`Say which one: ${listed(SOCIAL_NETWORKS.map((n) => n.name), 20)}.`);
  const off = /^(none|remove|no|off)$/i.test(text(request.account, 300)), { url, problem } = off ? { url: "" } : readSocialInput(network.key, text(request.account, 300));
  if (problem || (!off && !url)) refuse(problem || `Say your ${network.name} name, or give its link.`);
  const { data } = await ctx.read(PATH), was = savedSocialAccounts(data), from = String(was[network.key] || "");
  return { name: network.name, lines: from === url ? [] : [lineAt(PATH, data, ["social"], { ...was, [network.key]: url }, { on: "Your accounts", label: network.name, show: { from: from || "None", to: url || "None" } })] };
}

const LIMITS = { copies_each: ["perBook", "Most copies of one product, per shopper", 99, 10], copies_in_all: ["units", "Most copies in total, per shopper", 2000, 50], open_checkouts: ["orders", "Most open checkouts, per shopper", 50, 3] };
const countryWords = (list) => (list.length ? listed(list.map((c) => (c === EVERY_OTHER_COUNTRY ? "every other country" : findCountry(c)?.name || c)), 12) : "Nowhere");
async function limits(ctx, request) {
  const { data } = await ctx.read(PATH), lines = [];
  const line = (at, label, max, usual, value) => {
    const to = count(value, `Give ${label.toLowerCase()} as a whole number.`), from = Number(data[at[0]]?.[at[1]]) || usual;
    if (to < 1 || to > max) refuse(`${label}: from 1 to ${max}.`);
    if (from !== to) lines.push(lineAt(PATH, data, at, to, { on: "Your checkout", label, show: { from: String(from), to: String(to) } }));
  };
  for (const [name, [key, label, max, usual]] of Object.entries(LIMITS)) if (given(request[name])) line(["stockHolds", key], label, max, usual, request[name]);
  if (given(request.downloads)) line(["digitalDownloads", "limit"], "Downloads of each file bought", 100, 10, request.downloads);
  if (given(request.download_countries)) {
    const to = [...new Set(several(request.download_countries, 60).map((said) => (/^(everywhere|every other country|everywhere else|\*)$/i.test(said) ? EVERY_OTHER_COUNTRY : ["CA", "US"].find((c) => c === findCountry(said)?.code) || refuse("Downloads can be for Canada, the United States and every other country."))))], from = digitalCountries(data);
    if (!same([...from].sort(), [...to].sort())) lines.push(lineAt(PATH, data, ["digitalDownloads", "countries"], to, { on: "Your checkout", label: "Where buyers of downloads can be", show: { from: countryWords(from), to: countryWords(to) } }));
  }
  return { lines };
}

const DOORS = { open: "Open your shop", private: "Close your shop to shoppers for now", paused: "Pause your checkout" };
/** Opening, hiding or pausing: the owner's browser runs the page's own last check first (admin/helper/finishSettings.ts). */
function doors(_ctx, request) {
  const to = String(request.to ?? "").trim().toLowerCase(), title = Object.hasOwn(DOORS, to) ? DOORS[to] : refuse("Say whether to open the shop, make it private, or pause the checkout.");
  return { tab: "settings/general", title, button: "Open Your shop", prefill: {}, rows: [], finish: { run: "shopDoors", args: { to, message: text(request.message, 200) } } };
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
  overview: ["Home"], analytics: ["Analytics", "visitors, traffic, what sells, the owner's own reports, notes on days"], orders: ["Orders", "make an order, a payment link, mark paid, returns, labels, pick lists"],
  repeats: ["Repeat deliveries", "what people get again and again, what to pack this week, refused cards, skipping, pausing or stopping one"],
  customers: ["Customers", "store credit, points, one person's history"], trade: ["Trade accounts", "shops that resell your products: their prices, smallest order, how they pay, saying yes to one that asked"], inventory: ["Count"], catalog: ["Products", "a product's own page, photos, bulk changes, bringing products over"], collections: ["Collections"], filters: ["Filters", "which filters shoppers get, their names, order and colour groups"], launches: ["Launches", "something coming soon, its date, who is waiting for it"],
  countries: ["Prices by country", "what people pay in US dollars, euros or pounds"], languages: ["Languages", "the shop's words in Spanish, French or German"],
  points: ["Points", "what buying earns, the reward, who is close to one, bonus weeks, the birthday treat"],
  shopCard: ["Shop card", "the card customers keep on their phone: its colour and picture, what it shows, who has it, the sign to print"],
  discounts: ["Discounts"], giftCards: ["Gift cards", "make, change or resend one"], newsletter: ["Newsletter"], tellFriend: ["Tell a friend"], bringBack: ["Bring people back"], linkPage: ["Link page", "the page behind the link in an Instagram or TikTok bio: what is on it, its order, photo and layout"], campaignLinks: ["Campaign links", "a short link or QR code for a poster or a post, and what it sold"],
  reviews: ["Reviews", "approve, hide, reply"], messages: ["Messages", "read, answer, archive"],
  bookings: ["Bookings", "make a booking, block time, rooms, packs, waiting list"], takePayment: ["Take a payment"],
  events: ["Events", "tickets, guest list"], classes: ["Classes", "timetable, check-in"], giving: ["Donations"], memberships: ["Members"], rentals: ["Rentals"],
  channels: ["Sales channels", "Google, Facebook, Instagram, Pinterest, TikTok"], ads: ["Ads", "make, pause or change an ad at Google, Instagram and others, and what each one sold"], socialPosts: ["Social posts"], searchCheck: ["SEO", "how ready the shop is for Google"], design: ["Online store", "website look, starters, the designer, menus, pages"],
  reorder: ["Reorder"], sales: ["All sales", "every sale in one list"], alerts: ["Alerts"], help: ["Help"],
  "settings/general": ["Your shop", "opening the shop, pausing it, languages, units, web address"],
  "stockroom/todo": ["To-do"], "stockroom/dashboard": ["Stock and sales", "each product's copies and where they are"], "stockroom/history": ["Sales history", "change or void a sale made in person"],
  "stockroom/manual": ["Record a sale", "a sale made somewhere else"], "stockroom/pos": ["Till", "sell at a fair or counter, end of day"], "stockroom/shipping": ["Parcels"],
  "stockroom/consignment": ["Stockists", "send copies, returns, what a shop owes"], "stockroom/invoices": ["Invoices", "make, send, chase, mark paid"], "stockroom/quotes": ["Quotes"], "stockroom/recurring": ["Repeating invoices"],
  "stockroom/qrcodes": ["QR codes", "make a QR code for any link, page or product"], "stockroom/reconcile": ["Money in and out", "bank lines, card payouts, matching"], "stockroom/payouts": ["Payments", "payouts to the bank"], "stockroom/expenses": ["Expenses and receipts", "receipts, suppliers' bills, trips, repeating costs"],
  "stockroom/taxcenter": ["Tax centre", "sales tax to file, past returns"], "stockroom/books": ["Tax & Bookkeeping", "how the year is going"], "stockroom/artists": ["Shares and royalties", "what an author or partner is owed"], "stockroom/bkreports": ["Reports", "every download and spreadsheet"],
  "stockroom/intel": ["Insights"], "stockroom/sheets": ["Sales spreadsheet"], "stockroom/backups": ["Backups"],
};

// Pages where the helper may fill in the boxes while the owner watches (admin/helper/pageWork.ts); the owner presses Save.
// "people" pages can hold customers' names, so only the plainest box names leave the browser. The rest only open: they
// have nothing to fill in, take a payment, or work the moment they are touched.
const FILLS = {
  boxes: ["settings/general", "catalog", "collections", "discounts", "newsletter", "tellFriend", "bringBack", "linkPage", "campaignLinks", "channels", "socialPosts", "searchCheck", "reorder",
    "stockroom/dashboard", "stockroom/qrcodes", "stockroom/taxcenter", "stockroom/books", "stockroom/bkreports"],
  people: ["orders", "repeats", "customers", "trade", "points", "giftCards", "reviews", "bookings", "events", "classes", "giving", "memberships", "rentals", "sales",
    "stockroom/history", "stockroom/manual", "stockroom/shipping", "stockroom/consignment", "stockroom/invoices", "stockroom/quotes", "stockroom/recurring",
    "stockroom/reconcile", "stockroom/payouts", "stockroom/expenses", "stockroom/artists"],
};

/** A page that isn't in this shop's menu: the platform has its feature off, or the owner hasn't switched it on. */
function shown(has, id, name) {
  if ((has?.noPages || []).includes(id)) refuse(`Your shop doesn't have ${name} just now.`);
  if (["countries", "languages"].includes(id) && (has?.extrasOff || []).includes(id)) refuse(`${name} is off. Ask me to switch it on first.`);
}

async function placeOpen(ctx, request) {
  const place = String(request.place ?? "").trim();
  const [name] = Object.hasOwn(PLACES, place) ? PLACES[place] : refuse("I can't open that page. Use the menu.");
  shown(ctx.has, place, name);
  const words = text(request.fill, 600), people = FILLS.people.includes(place);
  if (!words || !(people || FILLS.boxes.includes(place))) return { tab: place, title: name, button: `Open ${name}`, hint: "You do this one on its own page.", rows: [] };
  return { tab: place, title: `Fill it in on ${name}`, button: `Open ${name} and fill it in`, hint: "You watch, check it, and press Save yourself.", rows: [["I'll put in", words]], work: { page: name, words, people } };
}

async function pageOpen(ctx, request) {
  const page = String(request.page ?? "").trim().toLowerCase();
  const name = Object.hasOwn(PAGES, page) ? PAGES[page] : refuse("I can't open that page. Use the menu.");
  shown(ctx.has, `settings/${page}`, name);
  return { tab: `settings/${page}`, title: name, button: `Open ${name}`, hint: "You change this one yourself.", rows: [] };
}

const reorderOpen = async (ctx, request) => {
  const picked = given(request.products) ? await ctx.products(request.products, { max: 40 }) : [];
  return { tab: "reorder", title: "What to order", button: "Open the reorder list", hint: "It works out how many to order. You send the order yourself.", rows: picked.length ? [["Look for", listed(picked.map((p) => text(p.book.title, 200)), 12)]] : [] };
};
const countOpen = async () => ({ tab: "inventory", title: "Count your stock", button: "Start the count", hint: "Nothing changes until you press Finish count there.", prefill: { count: { start: true } }, rows: [] });

module.exports = {
  actions: {
    "shop.details": { kind: "setting", log: "settings", ai: `any of ${Object.keys(DETAILS).map((k) => `${k}?`).join(", ")}: change the shop's own details (exactly what the owner gives)`, plan: details, summary: (p) => `Change ${p.lines.length === 1 ? "one of your shop's details" : "your shop's details"}` },
    "shop.social": { kind: "setting", log: "settings", ai: `where (${SOCIAL_NETWORKS.map((n) => n.name).join(", ")}), account (a name or a link, or none): the shop's own accounts, shown on its website and emails`, plan: social, summary: (p) => `Change your ${p.name} account` },
    "shop.limits": { kind: "setting", log: "settings", ai: `any of ${Object.keys(LIMITS).map((k) => `${k}?`).join(", ")} (the most one shopper can hold while checking out; copies_each is the limit for the same thing across the whole shop), downloads? (times each bought file can be downloaded), download_countries? (the whole list: Canada, United States, everywhere)`, plan: limits, summary: () => "Change your checkout's limits" },
    "shop.policy": { kind: "setting", log: "settings", ai: `which (${Object.keys(POLICIES).join(", ")}), words (only what the owner said, written clearly; never add a promise or a rule), how? ("add" puts it after what's there, "replace" only when the owner gives the whole new policy): change a policy`, plan: policy, summary: (p) => `Change your ${p.label.toLowerCase()}` },
  },
  opens: {
    "shop.doors": { kind: "doors", ai: "to (open: anyone can visit and buy; private: shoppers see a page saying it isn't open; paused: people can look but not buy), message? (what shoppers read while it's paused: this alone tells people why and until when, so no announcement as well): open the shop, close it for now, or pause buying. Never for closing the shop for good", plan: doors },
    "settings.open": { ai: `page (${Object.keys(PAGES).join(", ")}): open a settings page for what only the owner may change (payments, keys, connecting another company, the team, sign-in, the plan, closing the shop for good). Only when the owner asks for that page or setting, never as a step you added to a plan yourself`, plan: pageOpen },
    "page.open": { ai: `place (one of: ${Object.entries(PLACES).map(([id, [name, holds]]) => `${id} = ${name}${holds ? ` (${holds})` : ""}`).join("; ")}), fill? (when the owner gave something to put in there: all of it, in their own words): open any other page, when the owner asks to go there or asks for something real that only that page does. Never when something above does it, never for a question you can answer, and never as a step you added yourself`, plan: placeOpen },
    "stock.reorder": { ai: "products? (ids): open the reorder list, which works out what to order from suppliers and how many", plan: reorderOpen },
    "stock.count": { ai: "open a stock count, to count what is on the shelf", plan: countOpen },
  },
  PAGES,
  PLACES,
  FILLS,
};
