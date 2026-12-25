// What a card can finish with the features of 24 December 2026 (functions/shopDo/extras.js): someone's repeat delivery,
// a shop that buys at trade prices, a filter, and what is in a paid order. Who it is about is found here, in the owner's
// browser, and every one runs its own page's function, whose rules decide.
import { cleanTradeRules, tradeLadder } from "../../../shared/tradeRules";
import { filterRowsIn, shopFilterSettings } from "../../features/site/catalogFilters";
import { getPublishedBooks } from "../../features/site/selectors";
import { adminApi } from "../api";
import { invalidateOrders } from "../ordersCache";
import { canChangeOrder, choicesFor, firstName, lineCopies, lineFixed, sum } from "../orderChange/changeView";
import { changeApi, ChangeRefused, type ChangeAsk, type RefundTo, type Settle } from "../orderChange/changeApi";
import { repeatsApi, type RepeatChange, type RepeatRow } from "../repeats/repeatsApi";
import { moneyText } from "../eventsView";
import { refusedWords } from "../repeats/repeatsView";
import { tradeApi } from "../trade/tradeApi";
import { termsWords, type TradeShop } from "../trade/tradeView";
import type { Finisher } from "./finish";
import { orderNow } from "./finishOrders";
import { card, dayText, GONE, matches, one, stop, UNDO, type Rec, type Row } from "./stockroomFind";
import { change } from "./settingChange";

// ── Repeat deliveries ──
const holds = (r: RepeatRow) => r.lines.map((l) => `${l.quantity} × ${l.title}${l.variantName ? `, ${l.variantName}` : ""}`).join(", ");
const whose = (r: RepeatRow) => r.name || r.email || "This person";
async function delivery({ who, product, what }: { who: string; product: string; what: RepeatChange }): Promise<RepeatRow> {
  const { deliveries } = await repeatsApi.list();
  let found = deliveries.filter((r) => r.state !== "ended");
  if (who) found = found.filter((r) => matches([r], who, (x) => x.name).length || r.email.toLowerCase() === who.trim().toLowerCase());
  if (product) found = found.filter((r) => r.lines.some((l) => matches([l], product, (x) => x.title).length));
  // Two of theirs, one paused: "pause it" can only mean the other.
  const fits = found.filter((r) => (what === "resume" ? r.state === "paused" : what === "pause" || what === "skip" || what === "sooner" ? r.state === "active" : true));
  if (!found.length) return stop(`I can't find that repeat delivery. ${who ? `Nobody called ${who} has one running.` : ""}`.trim());
  if (!fits.length) return stop(what === "resume" ? "It's running already." : "It's paused. Carry on with it first.");
  if (fits.length > 1) return stop(`There is more than one: ${fits.slice(0, 5).map((r) => `${whose(r)}, ${holds(r)}`).join("; ")}. Say whose, and what's in it.`);
  return fits[0];
}
const REPEAT: Record<RepeatChange, { yes: string; after: (r: RepeatRow) => Row; done: string }> = {
  skip: { yes: "Skip the next one", after: (r) => ["After", r.upcoming[1] ? `The next one goes on ${dayText(r.upcoming[1])}` : "It moves to the one after"], done: "Skipped. It moves to the one after." },
  pause: { yes: "Pause it", after: () => ["After", "Nothing is sent or charged until you carry on"], done: "Paused. Nothing is sent or charged for now." },
  resume: { yes: "Carry on with it", after: () => ["After", "It's sent and charged again when it's due"], done: "Running again." },
  stop: { yes: "Stop it", after: () => ["After", "Nothing more is sent or charged. They can start again from your website"], done: "Stopped. Nothing more is sent or charged." },
  sooner: { yes: "Charge them and send it", after: (r) => ["Their card is charged", `${moneyText(r.beforeTaxMinor, r.currency)} plus any tax`], done: "Sent. Their card was charged, and it's an order to pack now." },
};
/** The server says why in a code; the page has the words. */
const changed = (id: string, what: RepeatChange) => repeatsApi.change(id, what).catch((error) => { const why = refusedWords(error?.code); throw why ? new Error(why) : error; });
const OPPOSITE: Partial<Record<RepeatChange, RepeatChange>> = { pause: "resume", resume: "pause" };
const repeatChange: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const r = await delivery(args), does = REPEAT[args.what as RepeatChange];
    // The page offers these only while nothing is in the way.
    if (r.problem && (args.what === "skip" || args.what === "sooner" || (args.what === "resume" && r.problem.kind === "card"))) return stop(`${{ card: "Their card was refused, and we've written to them for a new one.", stock: "It's waiting for something that's out of stock.", checking: "We're still checking their payment.", other: "The last one didn't go through." }[r.problem.kind]} See it under Orders, Repeat deliveries.`);
    return { yes: does.yes, rows: [["Who", whose(r)], ["What", holds(r)], ...(r.state === "active" && r.nextDay ? [["Next one now", dayText(r.nextDay)] as Row] : []), does.after(r), ...(OPPOSITE[args.what as RepeatChange] ? [UNDO] : [])] };
  },
  async run(args, id) { const r = await delivery(args); await changed(r.id, args.what); repeated.set(id, r.id); return REPEAT[args.what as RepeatChange].done; },
  undoIf: ({ what }) => !!OPPOSITE[what as RepeatChange],
  async undo({ what }, id) {
    const was = repeated.get(id), back = OPPOSITE[what as RepeatChange];
    if (!was || !back) throw new Error("This page was reloaded since, so change it back under Orders, Repeat deliveries.");
    await changed(was, back);
    return back === "pause" ? "Paused again." : "Running again.";
  },
});
const repeated = new Map<string, string>();

// ── Trade shops ──
const shopNow = async (said: string): Promise<{ shop: TradeShop; page: Awaited<ReturnType<typeof tradeApi.load>> }> => {
  const page = await tradeApi.load(), asked = page.shops.filter((s) => s.id === said.trim().toLowerCase());
  return { page, shop: asked[0] ?? one(page.shops, said, (s) => s.name || s.id, `I can't find a trade shop called ${said}.`) };
};
const pays = (page: { rules: unknown }): Row => {
  const ladder = tradeLadder(cleanTradeRules(page.rules));
  return ["They pay", ladder.length ? ladder.map((s) => `${s.percentOff}% off${s.minQty > 1 ? ` from ${s.minQty}` : ""}`).join(", then ") : "Your normal prices, except products with a trade price"];
};
async function welcomed(id: string, name: string) {
  try { await tradeApi.welcome(id); return `${name} is in. We emailed them where to order.`; }
  catch { return `${name} is in, but the email didn't go. Send them your order page link from Trade accounts.`; }
}
const shopWas = new Map<string, Rec>();
const tradeShop: Finisher = card({
  busy: "Saving…",
  async check({ shop: said, what, terms }) {
    const { shop, page } = await shopNow(said), rows: Row[] = [["Shop", shop.name || shop.id], ["Email", shop.id]];
    if (what === "approve") {
      if (shop.status !== "asked") return stop(`${shop.name} has trade prices already.`);
      return { yes: "Say yes and email them", rows: [...rows, pays(page), ["How they pay", termsWords(terms ?? shop.terms ?? 0)], ...(shop.note ? [["They wrote", shop.note] as Row] : []), ["The shop", "Gets an email with where to order"]] };
    }
    if (shop.status === "asked") return stop(`${shop.name} asked for trade prices and is still waiting for your yes.`);
    if ((shop.status === "paused") === (what === "pause")) return stop(what === "pause" ? "They're paused already." : `${shop.name} has trade prices already.`);
    return { yes: what === "pause" ? "Pause them" : "Give them trade prices again", rows: [...rows, what === "pause" ? ["After", "They pay your normal prices"] : pays(page), ["The shop", "Isn't told"], UNDO] };
  },
  async run({ shop: said, what, terms }, id) {
    const { shop } = await shopNow(said);
    shopWas.set(id, { id: shop.id, status: shop.status });
    await tradeApi.saveShop(shop.id, what === "pause" ? { status: "paused" } : { status: "approved", ...(terms === null ? {} : { terms }) });
    return what === "approve" ? welcomed(shop.id, shop.name || shop.id) : what === "pause" ? "Paused. They pay your normal prices for now." : "They have trade prices again.";
  },
  undoIf: ({ what }) => what !== "approve",
  async undo(_args, id) {
    const was = shopWas.get(id);
    if (!was) throw new Error("This page was reloaded since, so change it back under Customers, Trade accounts.");
    await tradeApi.saveShop(was.id, { status: was.status });
    return "Put back as it was.";
  },
});
const tradeAdd: Finisher = card({
  busy: "Adding…",
  async check({ name, email, terms }) {
    const page = await tradeApi.load(), there = page.shops.find((s) => s.id === email);
    if (there) return stop(there.status === "asked" ? `${there.name} asked already. Say “say yes to ${there.name}”.` : `${there.name} is a trade shop already.`);
    return { yes: "Add them and email them", rows: [["Shop", name], ["Email", email], pays(page), ["How they pay", termsWords(terms)], ["The shop", "Gets an email with where to order"]] };
  },
  async run({ name, email, terms }) {
    if (!(await tradeApi.load()).shops.some((s) => s.id === email)) await tradeApi.saveShop(email, { name, terms, status: "approved", createdAt: new Date().toISOString() });
    return welcomed(email, name);
  },
});

// ── Filters (Products › Filters) ──
type Filters = { set: ReturnType<typeof shopFilterSettings>; on: boolean };
const filtersOn = (design: Rec | undefined) => { const look: Rec = { ...design, ...design?.storefront }; return look.showCatalogControls ?? look.catalogLayoutStyle === "modern"; };
const BUILT_IN: Record<string, string> = { colour: "Colour", size: "Size", material: "Material", pattern: "Pattern", author: "Author", brand: "Brand", format: "Format", price: "Price" };
const filterSet = change<Filters>({
  page: "Products, Filters",
  read: async () => { const s: any = await adminApi.getSettings(); return { set: shopFilterSettings(s?.shopFilters), on: filtersOn(s?.design) }; },
  async plan({ filter, on, name }, now) {
    const items = getPublishedBooks((await adminApi.getAllBooks({ includePrivate: false })) as any[]);
    const said = String(filter).replace(/^color$/i, "Colour");
    const row = one(filterRowsIn(items, now.set).map((r) => ({ ...r, says: r.name || BUILT_IN[r.key] || r.key })), said, (r) => r.says, `Your products don't give a filter called ${filter}. A filter shows up when products have at least two different choices for it.`);
    const next = { ...now, set: { ...now.set, shown: { ...now.set.shown }, names: { ...now.set.names } } };
    if (on !== null) next.set.shown[row.key] = on;
    if (name) next.set.names[row.key] = name;
    const shown = on ?? row.shown;
    return {
      yes: on === false ? "Hide it" : on && !row.shown ? "Show it" : "Rename it", next, said: "Saved. Shoppers see it now.",
      rows: [["Filter", row.says], ["Shoppers see it", shown === row.shown ? (shown ? "Yes, as now" : "No, as now") : shown ? "Yes" : "No"], ...(name ? [["Called", name] as Row] : []), ...(shown && !now.on ? [["Note", "All filters are off just now. Ask me to turn filters on"] as Row] : [])],
    };
  },
  save: (next) => adminApi.saveShopFilters(next.set),
});
const filtersOnAgain: Finisher = card({
  busy: "Turning them on…",
  async check() {
    if (filtersOn(((await adminApi.getSettings()) as any)?.design)) return stop("Shoppers can filter your shop already.");
    return { yes: "Turn filters on", rows: [["After", "Shoppers can narrow your shop with them"], ["To turn them off", "The designer has the switch, under Search, sort and filters"]] };
  },
  async run() { await adminApi.turnOnShopFilters(); return "Shoppers can filter your shop now."; },
});

// ── A paid order's own contents (Orders › Change order) ──
const OWED: Record<Settle, string> = { link: "By a link we email them", paid: "They paid it another way already", forgive: "You let it go" };
const BACK: Record<RefundTo, string> = { original: "The way they paid", credit: "Store credit, by email", self: "You pay it back yourself" };
async function orderPlan(args: Rec) {
  const order: any = await orderNow(args.orderId);
  if (!canChangeOrder(order)) return stop("This order can't be changed any more: it was sent, given back, or something else on it is still open. See the order's page.");
  const books: any[] = args.add.length ? await adminApi.getAllBooks({ includePrivate: false }) as any[] : [];
  const out: string[] = [], put: string[] = [], lines: ChangeAsk["lines"] = [], added: ChangeAsk["added"] = [];
  for (const id of args.take as string[]) {
    const mine = (order.items || []).map((item: any, index: number) => ({ item, index, had: lineCopies(order, index) })).filter((l: any) => l.item?.id === id && l.had > 0);
    if (!mine.length) return stop("One of those isn't in this order.");
    if (mine.length > 1) return stop(`This order has it more than once (${mine.map((l: any) => l.item.variantName || l.item.title).join(", ")}). Change that one on the order's page.`);
    const { item, index, had } = mine[0];
    if (lineFixed(item)) return stop(`${item.title} was sent by email, so it can't be taken out. Refund it instead.`);
    if (args.takeMany > had) return stop(`There ${had === 1 ? "is only 1" : `are only ${had}`} of ${item.title} in this order.`);
    const left = args.takeMany ? had - args.takeMany : 0;
    lines.push({ index, quantity: left });
    out.push(`${had - left} × ${item.title}${left ? `, leaving ${left}` : ""}`);
  }
  for (const id of args.add as string[]) {
    const book = books.find((b) => b.id === id), all = book ? choicesFor([book], "", 100) : [];
    if (!all.length) return stop(`${book?.title || "That product"} isn't for sale now, so it can't be added.`);
    const picked = args.size ? matches(all, args.size, (c) => c.variantName) : all;
    if (picked.length !== 1) return stop(`Which ${book.title}: ${all.slice(0, 8).map((c) => c.variantName).filter(Boolean).join(", ")}?`);
    const [c] = picked;
    if (c.soldOut || (c.left !== null && c.left < args.addMany)) return stop(c.soldOut ? `${c.title} is sold out.` : `There ${c.left === 1 ? "is only 1" : `are only ${c.left}`} of ${c.title} left.`);
    added.push({ id: c.id, variantId: c.variantId, quantity: args.addMany });
    put.push(`${args.addMany} × ${[c.title, c.variantName].filter(Boolean).join(", ")}`);
  }
  const ask: ChangeAsk = { lines, added, takeOffMinor: Math.round((Number(args.off) || 0) * 100) };
  const rows: Row[] = [["Take out", out.join("; ")], ["Add", put.join("; ")], ["Take off", ask.takeOffMinor ? sum(ask.takeOffMinor) : ""]].filter(([, said]) => said) as Row[];
  // The server works out every amount, tax and discount included, and says why it can't be done.
  const total = await changeApi.preview(order.id, ask).catch((error) => (error instanceof ChangeRefused ? stop(error.message) : Promise.reject(error)));
  return { order, ask, total, rows };
}
/** What the owner was shown for each ask: their yes is for that amount only. */
const shownNet = new Map<string, number>();
const orderChange: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { order, total, rows } = await orderPlan(args), net = total.netMinor, who = firstName(order), extra = args.extra as Settle, back = args.back as RefundTo;
    shownNet.set(JSON.stringify(args), net);
    if (net < 0 && back === "original" && (order.paymentMethod && !order.paypalCaptureId && !/card|stripe|apple|google/i.test(String(order.paymentMethod)))) return stop(`${who} paid by ${order.paymentMethod}, so ${sum(-net)} can't go back by itself. Say “as store credit” or “I'll pay it back myself”.`);
    return {
      yes: net > 0 ? { link: "Save and send the link", paid: "Save as paid", forgive: "Save and let it go" }[extra] : net < 0 ? { original: `Save and refund ${sum(-net)}`, credit: `Save and send ${sum(-net)} credit`, self: "Save as paid back" }[back] : "Save the change",
      rows: [...rows, ["New total", sum(total.newTotalMinor)], [net > 0 ? `${who} still owes` : net < 0 ? `${who} gets back` : "The difference", net ? sum(Math.abs(net)) : "None"], ...(net ? [["How", net > 0 ? OWED[extra] : BACK[back]] as Row] : []), GONE],
    };
  },
  async run(args, id) {
    const { order, ask, total } = await orderPlan(args), net = total.netMinor;
    if (shownNet.get(JSON.stringify(args)) !== net) throw new Error("The amount has changed since this was shown, so nothing was saved. Ask me again to see the new one.");
    const done = await changeApi.save(order.id, { ...ask, changeId: id, netMinor: net, ...(net > 0 ? { settle: args.extra as Settle } : net < 0 ? { refundTo: args.back as RefundTo } : {}) });
    invalidateOrders();
    if (done.emailed === false) return `The order is changed, but the email to ${firstName(order)} didn't go. Send it again from the order's page.`;
    return net > 0 && args.extra === "link" ? `The order is changed. ${firstName(order)} has a link for the ${sum(net)}.` : net < 0 && args.back === "original" ? `The order is changed, and ${sum(-net)} is on its way back.` : "The order is changed.";
  },
});

export const EXTRAS: Record<string, Finisher> = { repeatChange, tradeShop, tradeAdd, filterSet, filtersOn: filtersOnAgain, orderChange };
