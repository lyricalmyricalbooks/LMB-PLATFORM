// What the helper's cards can finish in the chat, on the owner's own yes: a refund, a parcel, publishing, a newsletter,
// a delete. The helper only says which one and with what (functions/shopDo, `finish`). The work is the admin's own
// function, run here as the person signed in, so nobody can do more in the chat than on their own pages.
//
//   check(args)  reads the thing as it is now: what the button says and what will happen, or why it can't be done here.
//                What it adds to the card stays in this browser, so a customer's address may be in it.
//   run(args)    does it, and says how it went. Only after the same check still gives the same answer.
//   undo(args)   puts it back, where that is possible.
import { adminApi } from "../api";
import { bookReferences } from "../catalogList";
import { catalogPublishIssues } from "../catalogPublishReview";
import { addressKey, dispatchProblem, packingKey } from "../fulfillment";
import { invalidateOrders } from "../ordersCache";
import { deleteProductAndSend, placeFor } from "../deleteProduct";
import { chargedOf, formatMinor, parseMoneyToMinor, refundableMinor } from "../orderLines";
import { providerName } from "../providerWords";
import { missingLawFacts } from "../typeFacts";
import { typeOfProduct } from "../../../shared/productTypes";
import { BOOKING_FINISHERS } from "./finishBookings";
import { CATALOG_FINISHERS } from "./finishCatalog";
import { byHand, ORDER_FINISHERS, orderNow, trackingLink } from "./finishOrders";
import { REVIEW_FINISHERS } from "./finishReviews";
import { WAYS_FINISHERS } from "./finishWays";

/** One order as its card draws it: where it stands, how far along it is (`at`: the step it has reached), what is in it. */
export type OrderShown = { says: string; steps?: string[]; at: number; items: { id: string; title: string; detail: string; price: string }[] };
/** A label, what it says, and the place it opens when it is something of its own (goTo.ts). A place may hold an address: it stays in this browser. */
export type Row = [label: string, value: string, place?: string];
/** `yes` empty: there is nothing to say yes to, the card only shows what was asked. */
export type FinishCheck = { yes: string; rows: Row[]; order?: OrderShown; stop?: undefined } | { stop: string };
export type Finisher = {
  check: (args: any) => Promise<FinishCheck>;
  /** `id`: the card's own, so what it makes can be found again to undo it, and never made twice. */
  run: (args: any, id: string) => Promise<string>;
  undo?: (args: any, id: string) => Promise<string>;
  /** When only some of what it does can be put back. */ undoIf?: (args: any) => boolean;
  /** On the button while it is being done. */ busy: string;
};

const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? "person" : "people"}`;
/** How much goes back, by the same rules as the order's own Refund window: everything left is a full refund. */
function refundPlan(order: any, amount: number | null) {
  const { currency } = chargedOf(order), left = refundableMinor(order);
  const minor = amount === null ? left : parseMoneyToMinor(String(amount)) ?? 0;
  return { currency, left, minor, partial: minor < left };
}

const refund: Finisher = {
  busy: "Refunding…",
  async check({ orderId, amount }) {
    const order = await orderNow(orderId);
    if (order.paymentStatus !== "paid") return { stop: "This order isn't paid any more, so there's nothing to give back." };
    if (order.partShipments?.length || Number(order.giftCardAmount) > 0) return { stop: "Part of this order was already sent, or a gift card paid for it. Finish this one on the order's page." };
    const { currency, left, minor, partial } = refundPlan(order, amount);
    if (!left) return { stop: "Everything on this order was already given back." };
    if (!(minor > 0) || minor > left) return { stop: `At most ${formatMinor(left, currency)} can be given back on this order.` };
    return {
      yes: `Refund ${formatMinor(minor, currency)}`,
      rows: [
        ["Goes back", byHand(order) ? "By you, the way the customer paid. This only writes it down." : `Through ${order.paypalCaptureId ? "PayPal" : providerName()}, to the way they paid`],
        ["The order", partial ? "Stays paid" : "Is cancelled"],
        ["Stock", "Stays as it is"],
      ],
    };
  },
  async run({ orderId, amount, reason }) {
    const order = await orderNow(orderId), { currency, minor, partial } = refundPlan(order, amount);
    const result = await adminApi.refundOrder(orderId, partial ? { reason, restock: false, amountMinor: minor, restockLines: [] } : { reason, restock: false });
    const sum = formatMinor(minor, currency);
    if (result?.provider === "manual") return `${sum} is written down as refunded. Send the money back the way the customer paid.`;
    return result?.status === "pending" ? `The refund of ${sum} has started. The order updates when it's through.` : `${sum} is on its way back to the customer.`;
  },
};

const checkedAndPacked = (o: any) => ({ ...o, operations: { ...o.operations, addressReviewed: addressKey(o), packed: packingKey(o) } });
const label = (o: any, { carrier, tracking }: { carrier: string; tracking: string }) => (o.labelUrl || (o.trackingSource === "inventory-app" && o.trackingNumber)
  ? { trackingCarrier: o.trackingCarrier, trackingNumber: o.trackingNumber } : { trackingCarrier: carrier, trackingNumber: tracking });

const send: Finisher = {
  busy: "Marking it sent…",
  async check(args) {
    const order = await orderNow(args.orderId), problem = dispatchProblem(checkedAndPacked(order));
    if (problem) return { stop: problem };
    const { trackingCarrier, trackingNumber } = label(order, args);
    if (!trackingCarrier || !trackingNumber) return { stop: "Tell me the carrier and the tracking number, or buy the label on the order's page." };
    const a = order.customer?.address || {};
    return {
      yes: "It’s packed, mark it sent",
      rows: [["Going to", [order.customer?.name, [a.street, a.unit].filter(Boolean).join(", "), a.city, a.state, a.zip, a.country].filter(Boolean).join(", ")], ...(trackingNumber === args.tracking ? [] : [["Label", `${trackingCarrier}, ${trackingNumber}`] as [string, string]]), ["The customer", "Is told it's on its way, with the tracking"]],
    };
  },
  async run(args) {
    const order = await orderNow(args.orderId), id = args.orderId;
    if (order.operations?.addressReviewed !== addressKey(order)) await adminApi.fulfillmentAction(id, "review", { addressKey: addressKey(order) });
    if (order.operations?.packed !== packingKey(order)) await adminApi.fulfillmentAction(id, "pack", { packingKey: packingKey(order) });
    const with_ = label(order, args);
    await adminApi.fulfillmentAction(id, "dispatch", { ...with_, trackingUrl: trackingLink(with_.trackingCarrier, with_.trackingNumber) });
    return "Marked as sent. The customer is being told.";
  },
};

async function productNow(id: string) {
  const book: any = await adminApi.getBook(id);
  if (!book) throw new Error("That product isn't there any more.");
  return book;
}
const first = (text: string) => text.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase());

const publishProduct: Finisher = {
  busy: "Publishing…",
  async check({ id }) {
    const book = await productNow(id);
    if (book.status === "published") return { stop: "It's already in your shop." };
    if ((await adminApi.takenDown?.())?.[id]) return { stop: "We took this off your website. Its page says why, under Visibility." };
    const issues = catalogPublishIssues(book), facts = missingLawFacts(book, typeOfProduct(book));
    const missing = [...issues.filter((i) => i.blocking || i.key === "photos").map((i) => first(i.message)), ...facts.map((f: any) => `fill in ${first(f.label)}`)];
    if (missing.length) return { stop: `Before it can go in your shop: ${missing.join("; ")}.` };
    const nice = issues.filter((i) => !i.blocking && i.key !== "photos").map((i) => i.message.replace(/\.$/, ""));
    return { yes: "Publish it", rows: [["Now", book.status === "archived" ? "Archived" : "Draft"], ["After", "In your shop, for everyone"], ...(nice.length ? [["You could still", nice.slice(0, 3).map(first).join("; ")] as [string, string]] : [])] };
  },
  async run({ id }) { const book = await productNow(id); await adminApi.updateBook(id, { ...book, status: "published" }, book); return "It's in your shop now."; },
  async undo({ id, was }) { const book = await productNow(id); await adminApi.updateBook(id, { ...book, status: was }, book); return "Taken out of your shop again."; },
};

type Post = { id: string; from: "pages" | "posts"; was?: string };
async function postNow({ id, from }: Post) {
  const all: any[] = from === "pages" ? await adminApi.getPages() : await adminApi.getPosts();
  const post = all.find((p) => p.id === id);
  if (!post) throw new Error("That post isn't there any more.");
  return post;
}
const setPost = async (args: Post, status: string) => {
  const post = await postNow(args);
  if (args.from === "pages") await adminApi.updatePage(args.id, { title: post.title, slug: post.slug, status }); else await adminApi.updatePost(args.id, { ...post, status });
};

const publishPost: Finisher = {
  busy: "Publishing…",
  async check(args) {
    const post = await postNow(args);
    if (post.status === "published") return { stop: "It's already on your website." };
    if (!String(post.body || post.sections?.length || "").trim()) return { stop: "There's nothing in it yet. Write it first, then publish it." };
    return { yes: "Publish it", rows: [["Now", "Draft"], ["After", "On your website, for everyone"]] };
  },
  async run(args) { await setPost(args, "published"); return "It's on your website now."; },
  async undo(args) { await setPost(args, args.was || "draft"); return "Taken off your website again."; },
};

const GONE: [string, string] = ["After", "It can't be brought back"];

const deleteProduct: Finisher = {
  busy: "Deleting…",
  async check({ id }) {
    const book = await productNow(id), all: any[] = await adminApi.getAllBooks({ includePrivate: false });
    const [used] = bookReferences([id], all), place = await placeFor(book, all);
    return { yes: `Delete ${book.title}`, rows: [["Its photos", "Are deleted with it"], ["Past orders", "Keep its name and price"], ...(place ? [["Its old link", `Leads to ${place.name}`] as [string, string]] : []), ...(used ? [["Still used by", used.usedBy.join(", ")] as [string, string]] : []), GONE] };
  },
  async run({ id }) {
    const book = await productNow(id), place = await placeFor(book, await adminApi.getAllBooks({ includePrivate: false }));
    return (await deleteProductAndSend(book, place?.to || "")) || (place ? `Deleted. Its old link leads to ${place.name}.` : "Deleted.");
  },
};

const deleteCollection: Finisher = {
  busy: "Deleting…",
  async check({ id }) {
    const settings: any = await adminApi.getSettings(), found = (settings?.collections || []).find((c: any) => c.id === id);
    if (!found) return { stop: "That collection isn't there any more." };
    return { yes: `Delete ${found.name}`, rows: [["Its products", "Stay in your shop"], ["Links to it", "Stop working"], GONE] };
  },
  async run({ id }) {
    await adminApi.changeCollections((live) => live.filter((c) => c.id !== id), "Deleted a collection");
    return "Deleted. Its products are still in your shop.";
  },
};

const deletePost: Finisher = {
  busy: "Deleting…",
  async check(args) {
    const post = await postNow(args);
    return { yes: `Delete ${post.title}`, rows: [["Now", post.status === "published" ? "On your website" : "Draft"], GONE] };
  },
  async run({ id, from }) { if (from === "pages") await adminApi.deletePage(id); else await adminApi.deletePost(id); return "Deleted."; },
};

const sendNewsletter: Finisher = {
  busy: "Sending…",
  async check({ sendAt, to = "list", group }) {
    const { audience = 0 } = await adminApi.newsletterAdmin("audience", { to, ...(group ? { group: group.id } : {}) });
    if (!audience && group) return { stop: `Nobody in “${group.name}” is on your mailing list yet, so there's no one to send it to.` };
    if (!audience) return { stop: to === "list" ? "Nobody on your mailing list has confirmed yet, so there's no one to send it to." : "Nobody has bought from you yet, or they asked for no news, so there's no one to send it to." };
    return { yes: sendAt ? `Plan it for ${people(audience)}` : `Send to ${people(audience)}`, rows: [["Goes to", `${people(audience)} ${group ? `in “${group.name}”` : { list: "on your mailing list", buyers: "who bought from you", everyone: "on your mailing list or who bought from you" }[to as string]}`], sendAt ? ["After", "You can stop it until then"] : ["When", "Now. It starts within 15 minutes and can't be taken back."]] };
  },
  async run({ subject, body, itemIds, sendAt, to = "list", group }) {
    const r = await adminApi.newsletterAdmin("send", { subject, body, buttonText: "", buttonUrl: "", to, itemIds, ...(group ? { group: group.id } : {}), ...(sendAt ? { sendAt } : {}) });
    return sendAt ? `Planned for ${people(r.audience ?? 0)}. You can change or stop it under Newsletter.` : `Sending to ${people(r.audience ?? 0)}. You can stop the rest under Newsletter.`;
  },
};

// The stockroom's own rules are a lot of code, so they load when a card first needs them. `undo`: which can be put back.
const later = (load: () => Promise<Record<string, Finisher>>, names: Record<string, { busy?: string; undo?: boolean | ((args: any) => boolean) }>): Record<string, Finisher> =>
  Object.fromEntries(Object.entries(names).map(([name, { busy = "Saving…", undo }]) => [name, {
    busy, check: async (args) => (await load())[name].check(args), run: async (args, id) => (await load())[name].run(args, id),
    ...(undo ? { undo: async (args, id) => (await load())[name].undo!(args, id) } : {}), ...(typeof undo === "function" ? { undoIf: undo } : {}),
  } satisfies Finisher]));
const back = { undo: true }, notSent = { busy: "Making it…", undo: (args: any) => !args.send }, sending = { busy: "Sending…" }, deleting = { busy: "Deleting…" }, gone = { ...deleting, undo: true };
export const LATER = {
  ...later(async () => (await import("./finishStockroom")).STOCKROOM, { addStock: back, movePlace: back, closePlace: {}, authorCopies: back, showStock: {}, addStockItem: {}, changeStockItem: back, recordSale: back, voidSale: {}, sendSupplierOrder: sending, keepSupplierOrder: {}, supplierArrived: {}, closeSupplierOrder: {} }),
  ...later(async () => (await import("./finishStockists")).STOCKISTS, { stockistSend: back, stockistSold: back, stockistReturn: back, stockistAdd: {}, stockistChange: back, stockistPageOpen: { busy: "Making it…", undo: true }, stockistPageClose: {}, stockistCount: {}, showStockists: {} }),
  ...later(async () => (await import("./finishInvoices")).INVOICES, { makeInvoice: notSent, copyInvoice: back, changeInvoice: {}, emailInvoice: sending, invoiceSent: {}, invoicePaid: {}, deleteInvoice: deleting, invoicePromise: {}, remindInvoice: sending, invoiceCardLink: { busy: "Making it…" }, showInvoices: {},
    makeQuote: notSent, quoteSent: {}, quoteAccept: { busy: "Making it…" }, quoteDecline: back, quoteReopen: {}, deleteQuote: deleting, emailQuote: sending, makeRepeat: back, pauseRepeat: back, resumeRepeat: {}, deleteRepeat: deleting }),
  ...later(async () => (await import("./finishMoney")).MONEY, { addExpense: back, addExpenses: back, addReceipt: back, changeExpense: back, deleteExpense: gone, expectCost: back, expectedRemind: back, deleteExpected: gone, expectedCame: back, addRepeatCost: back, changeRepeatCost: back, pauseRepeatCost: back, deleteRepeatCost: gone,
    addBill: back, billPaid: back, changeBill: back, deleteBill: gone, addTrip: back, changeTrip: {}, deleteTrip: deleting, addDrive: back, deleteDrive: gone, sortRule: back, deleteSortRule: gone, taxFiled: back, taxUnfiled: back, taxPaid: back, writeDown: back, writeOff: {}, sharePaid: back, setShare: back }),
  ...later(async () => ({ downloadFile: (await import("./downloads")).downloadFile }), { downloadFile: { busy: "Making it…" } }),
  ...later(async () => ({ showMoney: (await import("./showMoney")).showMoney }), { showMoney: {} }),
  ...later(async () => { const { showCustomers, showOrder } = await import("./showPeople"); return { showCustomers, showOrder }; }, { showCustomers: {}, showOrder: {} }),
  ...later(async () => { const { showVisitors, showGaps, showReviews, showLeft, switchWay } = await import("./showShop"); return { showVisitors, showGaps, showReviews, showLeft, switchWay }; }, { showVisitors: {}, showGaps: {}, showReviews: {}, showLeft: {}, switchWay: { busy: "Switching…", undo: true } }),
  ...later(async () => (await import("./finishDelivery")).DELIVERY, { changeRate: back, addRate: back, deleteRate: gone, addPlaces: back, removePlaces: gone, shippingRules: back, addShippingGroup: { busy: "Adding…" }, moveToShippingGroup: back, deleteShippingGroup: deleting, liveRates: back, setPickup: back, setDeliveryArea: back, deleteLocal: gone, setReturns: back, showShipping: {} }),
  ...later(async () => (await import("./finishSettings")).SETTINGS, { shopDoors: back, taxSetup: back, taxRate: back, deleteTaxRate: gone, duties: back, showTax: {} }),
  ...later(async () => (await import("./finishEmails")).EMAILS, { emailSwitch: back, emailWords: back, emailTiming: back, emailSender: back, ownerEmail: back, testEmail: sending, showEmails: {} }),
  ...later(async () => (await import("./finishExtras")).EXTRAS, { repeatChange: { busy: "Saving…", undo: ({ what }: any) => what === "pause" || what === "resume" }, tradeShop: { busy: "Saving…", undo: ({ what }: any) => what !== "approve" }, tradeAdd: { busy: "Adding…" }, filterSet: back, filtersOn: { busy: "Turning them on…" }, orderChange: { busy: "Saving…" } }),
};

export const FINISHERS: Record<string, Finisher> = { ...LATER, refund, send, publishProduct, publishPost, deleteProduct, deleteCollection, deletePost, sendNewsletter, ...ORDER_FINISHERS, ...REVIEW_FINISHERS, ...CATALOG_FINISHERS, ...BOOKING_FINISHERS, ...WAYS_FINISHERS };

/** Orders are kept for a minute by the screens that list them: one changed here is read again. */
export const afterFinish = (run: string) => { if (run === "refund" || run === "send" || Object.hasOwn(ORDER_FINISHERS, run)) invalidateOrders(); };

export const canUndo = ({ run, args }: { run: string; args: any }) => { const f = FINISHERS[run]; return !!f?.undo && (!f.undoIf || f.undoIf(args)); };
