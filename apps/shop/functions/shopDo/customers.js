// The helper and customers (overnight round, step 11, 23 December 2026). It saves groups (the Customers page's own
// filters under a name, admin/customerGroups.ts) and keeps private notes. It is never shown who anyone is: the owner
// names the person or gives an order's number, the shop finds them, and only the owner sees who that was (`inside`).
"use strict";
const { createHash } = require("node:crypto");
const { refuse, text, same, given, several, idFrom, lineAt } = require("./common");
const { findOrder } = require("./orders");
const { kept, theirs } = require("./people");

const GROUPS = "adminPrefs/customerGroups";
// What the AI says, the page's own filter, and what the owner reads. Mirrors SEGMENTS in admin/customerGroups.ts.
const WHO = {
  everyone: ["all", "Everyone"], bought_twice: ["returning", "Bought at least twice"], best: ["vip", "Your best customers"], best_drifting: ["vip-lapsed", "Your best customers, drifting away"],
  new: ["new", "Bought once, lately"], drifting: ["at-risk", "Haven't bought in a while"], booked: ["booked", "Booked, no order yet"], in_person: ["in-person", "Bought in person"], brought_over: ["moved", "Brought over, not ordered here yet"],
};
const MAIL = { subscribed: "On your newsletter", none: "Not on your newsletter", opted_out: "Asked for no marketing" };
const lower = (value) => String(value ?? "").trim().toLowerCase();

const NAMES = new Intl.DisplayNames(["en"], { type: "region" });
/** A country the way this shop's orders have it ("CA" or "Canada"): the Customers page matches it exactly. */
async function countryIn(ctx, said) {
  const full = (value) => { const code = String(value || "").trim().toUpperCase(); return lower(/^[A-Z]{2}$/.test(code) ? NAMES.of(code) : value); };
  const held = (await ctx.get(ctx.db.collection("orders").orderBy("createdAt", "desc").limit(2000))).docs.map((d) => d.data().customer?.address?.country).filter(Boolean);
  return held.find((country) => full(country) === full(said)) || refuse("None of your customers is in that country yet.");
}

async function group(ctx, request) {
  const who = lower(request.who).replace(/[\s-]+/g, "_") || "everyone", mail = lower(request.newsletter).replace(/[\s-]+/g, "_");
  if (!Object.hasOwn(WHO, who)) refuse("I can group people by how often they buy, whether they get your newsletter, a tag or a country.");
  if (mail && !Object.hasOwn(MAIL, mail)) refuse("Say if they are on your newsletter or not.");
  const tag = text(request.tag, 60), country = given(request.country) ? text(await countryIn(ctx, text(request.country, 60)), 60) : "";
  const words = [WHO[who][1], mail && MAIL[mail], tag && `Tagged ${tag}`, country && `In ${/^[A-Z]{2}$/.test(country) ? NAMES.of(country) : country}`].filter(Boolean).filter((w, i, l) => l.length === 1 || w !== "Everyone").join(", ");
  // Not given a name: it is called what it is.
  const name = text(request.name, 60) || text(words, 60);
  const { data } = await ctx.read(GROUPS);
  const all = Array.isArray(data.data) ? data.data : [];
  const same = all.find((g) => lower(g?.name) === lower(name));
  if (!same && all.length >= 30) refuse("You can keep up to 30 groups. Take one away on the Customers page first.");
  const id = same?.id || idFrom("group", lower(name)).slice(0, 12);
  const made = { id, name, seg: WHO[who][0], q: "", consent: mail ? mail.replace("_", "-") : "all", tag, country, sort: "spent" };
  if (made.seg === "all" && made.consent === "all" && !tag && !country) refuse("Say who belongs in the group.");
  return { name, lines: [lineAt(GROUPS, data, ["data", `#${id}`], made, { on: `Group: ${name}`, label: "Who is in it", show: { from: same ? "As it was" : "Not there", to: words } })] };
}

/** The one person the owner means: by an order's number, an email they typed, or a name only one customer has. */
async function whoIs(ctx, request) {
  if (given(request.order)) {
    const { order } = await findOrder(ctx, request.order);
    const email = lower(order.customer?.email);
    return email ? { email, name: text(order.customer?.name, 120) } : refuse("That order has no email address, so there's nobody to keep a note on.");
  }
  const said = lower(request.customer).replace(/\s+/g, " ");
  if (!said) refuse("Say who: their name, their email or an order's number.");
  const people = new Map();
  for (const doc of (await ctx.get(ctx.db.collection("orders").orderBy("createdAt", "desc").limit(2000))).docs) {
    const { email, name } = doc.data().customer || {};
    if (lower(email) && !people.has(lower(email))) people.set(lower(email), text(name, 120));
  }
  const rows = [...people].map(([email, name]) => ({ email, name }));
  const exact = rows.filter((p) => p.email === said || lower(p.name).replace(/\s+/g, " ") === said);
  const found = exact.length ? exact : rows.filter((p) => lower(p.name).split(/\s+/).includes(said));
  if (!found.length) {
    const known = [...new Map(theirs(await kept(ctx), said, (n) => n).map((n) => [n.email, n])).values()];
    if (known.length === 1) return known[0];
    if (known.length > 1) refuse("More than one customer has that name. Give their email or an order's number.");
  }
  if (!found.length) refuse("I can't find that customer. Give their email or an order's number.");
  if (found.length > 1) refuse("More than one customer has that name. Give their email or an order's number.");
  return found[0];
}

async function note(ctx, request) {
  const { email, name } = await whoIs(ctx, request);
  const words = text(request.note, 1000);
  if (!words) refuse("Say what the note should be.");
  const path = noteFile(email);
  const { exists, data } = await ctx.read(path);
  const before = text(data.note, 10000);
  const common = { on: name || email, private: true };
  return {
    lines: [
      ...(exists && data.email ? [] : [lineAt(path, data, ["email"], email, { ...common, label: "Email" })]),
      lineAt(path, data, ["note"], before ? `${before}\n${words}` : words, { ...common, label: "Private note", show: { from: before ? "What's there now" : "Not there", to: before ? `The same, and: ${words}` : words } }),
    ],
  };
}

const noteFile = (email) => `customerNotes/${createHash("sha256").update(email).digest("hex")}`;
const cleanTags = (value) => [...new Set(several(value, 40).map((t) => t.toLowerCase()))];

async function tags(ctx, request) {
  const { email, name } = await whoIs(ctx, request);
  const add = cleanTags(request.add), remove = cleanTags(request.remove);
  if (!add.length && !remove.length) refuse("Say which tag.");
  const path = noteFile(email), { exists, data } = await ctx.read(path);
  const now = Array.isArray(data.tags) ? data.tags : [], kept = now.filter((t) => !remove.includes(lower(t)));
  const next = [...kept, ...add.filter((t) => !kept.some((k) => lower(k) === t))].slice(0, 20), common = { on: name || email, private: true };
  if (same(now, next)) return { lines: [] };
  return { lines: [
    ...(exists && data.email ? [] : [lineAt(path, data, ["email"], email, { ...common, label: "Email" })]),
    lineAt(path, data, ["tags"], next, { ...common, label: "Tags", show: { from: now.join(", ") || "None", to: next.join(", ") || "None" } }),
  ] };
}

async function groupRemove(ctx, request) {
  const { data } = await ctx.read(GROUPS), said = text(request.group, 60);
  const found = (Array.isArray(data.data) ? data.data : []).find((g) => g?.id === said || lower(g?.name) === lower(said)) || refuse(`There's no group called ${said || "that"}.`);
  return { name: text(found.name, 60), lines: [lineAt(GROUPS, data, ["data", `#${found.id}`], null, { on: `Group: ${text(found.name, 60)}`, label: "The group", show: { from: "Saved", to: "Gone. The customers stay." } })] };
}

/** An address the owner typed, or the person they named. Who it is goes to the owner's own browser, never on a row the AI may read back. */
async function address(ctx, request) {
  const typed = lower(request.email);
  if (typed) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(typed) ? typed : refuse("That email address doesn't look right.");
  return (await whoIs(ctx, request)).email;
}
const page = (plan) => ({ tab: "customers", button: "Open Customers", prefill: {}, rows: [], ...plan });

const subscribe = async (ctx, request) => page({ title: "Add someone to your newsletter", finish: { run: "addSubscriber", args: { email: await address(ctx, request) } } });
const theirData = async (ctx, request) => page({ tab: "settings/general", button: "Open Your shop", title: "Download what your shop keeps about a customer", finish: { run: "customerData", args: { email: await address(ctx, request) } } });
const REVIEWS = { keep: "anonymize", hide: "unpublish", blank: "remove-text" };
async function forget(ctx, request) {
  const reviews = Object.hasOwn(REVIEWS, lower(request.reviews)) ? REVIEWS[lower(request.reviews)] : "anonymize";
  return page({
    tab: "settings/general", button: "Open Your shop", title: "Delete what your shop keeps about a customer", finish: { run: "deleteCustomerData", args: { email: await address(ctx, request), reviews } },
    rows: [["Goes", "Their name, address, account, saved cart, messages and newsletter sign-up"], ["Stays", "Paid orders, as tax records, and what is left on their gift cards"], ["Their reviews", { anonymize: "Stay, without their name", unpublish: "Come off your website", "remove-text": "Lose their words" }[reviews]]],
  });
}

// Who they are is found and shown in the owner's browser (helper/showPeople.ts): the AI only names what to show.
const SHOWS = { best: "Your best customers", quiet: "Customers who went quiet", new: "New customers, last 30 days", bought: "Who bought", person: "Your customer" };
async function show(ctx, request) {
  const about = lower(request.about) || (given(request.customer) || given(request.order) || given(request.email) ? "person" : given(request.product) || given(request.bought) ? "bought" : "best");
  if (!Object.hasOwn(SHOWS, about)) refuse("Say what to show: your best customers, new ones, ones who went quiet, who bought a product, or one person.");
  const args = { about };
  let title = SHOWS[about];
  if (about === "bought") {
    const [picked] = await ctx.products(given(request.product) ? request.product : request.bought, { max: 1 });
    args.productId = picked.id; title = `Who bought ${text(picked.book.title, 200)}`;
  }
  if (about === "person") args.who = given(request.order) ? (await whoIs(ctx, { order: request.order })).email : text(request.email, 200) || text(request.customer, 200) || refuse("Say who: their name, their email or an order's number.");
  return page({ title, finish: { run: "showCustomers", args } });
}

async function facts({ read }) {
  const { data } = await read(GROUPS);
  const names = (Array.isArray(data.data) ? data.data : []).map((g) => text(g?.name, 60)).filter(Boolean).slice(0, 30);
  return names.length ? { "customer groups": names } : {};
}

module.exports = {
  actions: {
    "customer.group": { kind: "customer", ai: `name?, who (${Object.keys(WHO).join(", ")}), newsletter? (${Object.keys(MAIL).join(", ")}), tag?, country?: save a group of customers to pick on the Customers page`, plan: group, summary: (p) => `Save the customer group “${p.name}”` },
    "customer.note": { kind: "customer", inside: true, together: true, ai: "note, and customer (exactly the name or email the owner typed) or order (its number): keep a private note on a customer", plan: note, summary: () => "Add a private note on a customer" },
    "customer.tags": { kind: "customer", inside: true, together: true, ai: "add and/or remove (tags), and customer (exactly the name or email the owner typed) or order (its number): tag a customer, or take a tag off", plan: tags, summary: () => "Change a customer's tags" },
    "customer.group_remove": { kind: "customer", ai: "group (its name): take away a saved group; the customers in it stay", plan: groupRemove, summary: (p) => `Take away the customer group “${p.name}”` },
  },
  opens: {
    "customer.show": { kind: "customer", ai: "about (one of best, new, quiet, bought, person). quiet is no order for six months; bought needs product (id), like about: bought, product: mug; person goes with customer (the name or email exactly as the owner typed it) or order): show the owner who their customers are, or one customer's details and orders. For any question about who: you don't see names yourself", plan: show },
    "customer.subscribe": { kind: "customer", ai: "email (exactly as the owner typed it), or customer or order: add someone who agreed to it to the newsletter list", plan: subscribe },
    "customer.data": { kind: "customer", ai: "email, customer or order: download everything the shop keeps about one person, because they asked for it", plan: theirData },
    "customer.forget": { kind: "remove", ai: "email, customer or order, reviews? (keep, hide or blank): delete one person's details from the shop for good, because they asked for it", plan: forget },
  },
  whoIs, facts,
};
