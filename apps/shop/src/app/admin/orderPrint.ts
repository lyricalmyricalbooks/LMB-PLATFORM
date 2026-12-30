import { buildPickList, itemsToPack } from "./fulfillment";
import { packingBlocked, packingStatus } from "./packingStatus";
import { lineDetails } from "./orderLines";
import { answerWords, orderAnswers } from "../../shared/checkoutQuestions";
import { documentCss, documentFrame, documentTable, docRaw } from "../../shared/documentKit";
const escape = (v: any) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
// Add-ons (sign / inscribe / wrap) and the books inside a box set print under their line, in bold
// enough to notice: the packer has to act on them.
const details = (i: any, o?: any, fr = false) => {
 const tally = Object.entries(i.addOnCounts || {}).map(([label, n]) => `${fr ? "Option" : "Add-on"}: ${label} × ${n}`);
 const lines = [...lineDetails(i, o), ...tally];
 return lines.length ? `<ul class="extras">${lines.map(l => `<li>${escape(l)}</li>`).join("")}</ul>` : "";
};
/** A box to tick with a pen. */
const BOX = docRaw('<i class="box"></i>');
/** What the packing papers add to the document kit: pen boxes, larger lines, and the notes a packer has to see. */
const PACKING_CSS = [
 ".doc-table td{font-size:15px;padding:14px 10px;vertical-align:middle}.doc-table td:nth-child(2){font-size:20px;font-weight:700}.doc-table th.narrow{width:96px}",
 ".box{display:block;width:22px;height:22px;border:2px solid #1f1e1b;border-radius:6px}",
 ".extras{margin:8px 0 0;padding-left:18px;font-weight:700}",
 ".doc h3{margin:26px 0 0;font-size:16px;break-after:avoid}",
 ".note{margin-top:14px;padding:14px 16px;border-radius:16px;background:#efede8;white-space:pre-wrap;break-inside:avoid}.note p{margin:4px 0 0}",
 ".note.gift{background:#f0c7f9}.note.asked{background:#cde3f5}.note.asked strong{font-size:1.15em}.note.hold{background:#ffcca2;font-weight:600}",
 ".count{font-size:28px;line-height:1.1}",
 ".thanks{margin:26px 0 0;font-size:17px;font-weight:600}",
].join("");

/** Who the parcel is from, printed on every packing slip (Settings › General › Location). */
/** `goods`: the shop sells something other than books (shopSells.ts), so the item column and the pick list use its words. */
export type SlipShop = { name?: string; location?: any; thanks?: string; goods?: boolean; fr?: boolean };
const itemHeading = (shop: SlipShop) => shop.fr ? (shop.goods ? "Article / option" : "Livre / édition") : (shop.goods ? "Item / option" : "Book / edition");
export const shopAddressLines = (location: any): string[] => {
 const l = location || {};
 return [[l.street, l.unit].filter(Boolean).join(", "), [l.city, [l.state, l.zip].filter(Boolean).join(" ")].filter(Boolean).join(", "), l.country]
  .map(v => String(v || "").trim()).filter(Boolean);
};

/**
 * Items the customer added after paying (code plan 24.6): orders with `shipsWith` = this order. Paid ones print under their
 * own heading so they go in the same parcel; unpaid ones print a line saying not to pack them yet.
 */
export async function packingBatch(selected: any[], load: (ids: string[]) => Promise<any[]>) {
 const unique = new Map(selected.map(o => [o.id, o]));
 const roots = [...unique.values()].filter(o => !o.shipsWith || !unique.has(o.shipsWith));
 const ids = roots.filter(o => !o.shipsWith).map(o => o.id);
 const additions = ids.length ? await load(ids) : [];
 const added: Record<string, any[]> = Object.create(null);
 const seen = new Set(roots.map(o => o.id));
 const picks = [...roots];
 for (const child of additions) {
  const parent = unique.get(child.shipsWith);
  if (!parent || parent.shipsWith || !!parent.isTest !== !!child.isTest || seen.has(child.id)) continue;
  seen.add(child.id);
  const row = { ...child, operations: child.operations ?? unique.get(child.id)?.operations };
  (added[parent.id] ||= []).push(row);
  if (packingStatus(parent) === "ready" && packingStatus(row) === "ready") picks.push(row);
 }
 if (selected.some(o => !seen.has(o.id))) throw new Error("Order group changed");
 return { roots, added, picks };
}

function addedHtml(added: any[], shop: SlipShop = {}, allow = true): string {
 const paid = added.filter(a => allow && packingStatus(a) === "ready");
 const waiting = added.filter(a => packingStatus(a) === "waiting");
 const skipped = added.length - paid.length - waiting.length;
 return paid.map(a => {
  const id = escape(a.orderId || a.id);
  const title = shop.fr ? "Ajout (" + id + ") à emballer dans ce colis" : "Added later (" + id + "), pack in this parcel";
  return "<h3>" + title + "</h3>" + packingTable(itemsToPack(a), shop, a, id);
 }).join("") + (waiting.length ? '<p class="note hold">' + (shop.fr
  ? "Ajouts en attente de paiement (" + waiting.length + "). Ne pas les emballer."
  : (waiting.length === 1 ? "One more order of added items is" : waiting.length + " more orders of added items are") + " waiting for payment. Don't pack " + (waiting.length === 1 ? "it" : "them") + " yet.") + "</p>" : "")
 + (skipped ? '<p class="note">' + (shop.fr ? "Ajouts exclus de ce colis" : "Added orders excluded from this parcel") + " (" + skipped + ")</p>" : "");
}

/** `ref`: the order number, in the column heading so it repeats on a slip's second page. */
function packingTable(items: any[], shop: SlipShop, order?: any, ref = "") {
 return documentTable(
  [{ label: ref ? `${itemHeading(shop)} · ${ref}` : itemHeading(shop) }, { label: shop.fr ? "Quantité" : "Quantity", narrow: true }, { label: shop.fr ? "Emballé" : "Packed", narrow: true }],
  items.map(i => [docRaw(`<strong>${escape(i.title)}</strong>${i.variantName ? `, ${escape(i.variantName)}` : ""}${i.sku ? `<br><small>${escape(i.sku)}</small>` : ""}${details(i, order, shop.fr)}`), String(i.quantity ?? ""), BOX]),
 );
}

/** What the shopper answered at checkout, where the packer reads it: the day to arrive, the name to engrave. */
function answersNote(o: any, fr: boolean): string {
 const answers = orderAnswers(o);
 return answers.length ? `<div class="note asked">${answers.map(a => `<p>${escape(a.label)}<br><strong>${escape(answerWords(a, fr))}</strong></p>`).join("")}</div>` : "";
}

/** One packing slip's HTML (pure, tested). `added`: orders of items added to it later (code plan 24.6). */
export function packingSlipHtml(o: any, shop: SlipShop = {}, added: any[] = []): string {
 const a = o.customer?.address || {};
 const address = shopAddressLines(shop.location);
 const press = { name: shop.name, lines: address.length ? [...address, shop.fr ? "Adresse de retour" : "Return address"] : [] };
 // A gift parcel is opened by someone else: it greets them, carries the buyer's message and drops the buyer's thank-you.
 const giftFor = o.gift === true ? String(o.customer?.address?.name || o.customer?.name || "").trim().split(/\s+/)[0] : "";
 const giftHtml = o.gift === true ? `<div class="note gift"><strong>${giftFor ? shop.fr ? `Un cadeau pour ${escape(giftFor)}.` : `A present for ${escape(giftFor)}.` : shop.fr ? "Un cadeau pour vous." : "A present for you."}</strong>${o.giftMessage ? `<p>${escape(o.giftMessage)}</p>` : ""}</div>` : "";
 const thanks = o.gift === true ? "" : shop.thanks === undefined ? shop.fr ? "Merci pour votre commande!" : `Thank you for your order${shop.name ? ` from ${shop.name}` : ""}!` : shop.thanks;
 const items = itemsToPack(o);
 const count = items.reduce((n: number, i: any) => n + (Number(i.quantity) || 0), 0);
 const shipTo = [o.customer?.name, [a.street, a.unit].filter(Boolean).join(", "), [a.city, [a.state, a.zip].filter(Boolean).join(" ")].filter(Boolean).join(", "), a.country].filter(Boolean).map(escape).join("<br>");
 return documentFrame({
  press, title: shop.fr ? "Bon de préparation" : "Packing slip", reference: String(o.orderId || o.id),
  details: [...(o.poNumber ? [{ label: shop.fr ? "Votre numéro de commande" : "Your order number", value: String(o.poNumber) }] : []), ...(shipTo ? [{ label: shop.fr ? "Destinataire" : "Ship to", value: docRaw(shipTo) }] : []), { label: shop.fr ? "Articles à emballer" : "Items to pack", value: docRaw(`<span class="count">${count}</span>`) }],
  body: giftHtml + packingTable(items, shop, o, String(o.orderId || o.id)) + addedHtml(added, shop, !o.paymentStatus || packingStatus(o) === "ready")
   + answersNote(o, !!shop.fr)
   + (o.orderNote ? `<div class="note"><strong>${shop.fr ? "Note ou message cadeau du client" : "Note / gift message from the customer"}</strong><p>${escape(o.orderNote)}</p></div>` : "")
   + (thanks ? `<p class="thanks">${escape(thanks)}</p>` : ""),
 });
}

export async function printPackingBatch(selected: any[], pickList: boolean, shop: SlipShop, load: (ids: string[]) => Promise<any[]>, report: (message: string) => void) {
 const fr = /^fr/i.test(document.documentElement.lang);
 if (selected.some(o => packingBlocked(o) || (o.shipsWith && !selected.some(parent => parent.id === o.shipsWith)))) {
  report(fr ? "Vérifiez les commandes en attente et sélectionnez la commande initiale pour les ajouts." : "Review held orders and select the original order for added items.");
  return;
 }
 try {
  const { roots, added, picks } = await packingBatch(selected, load);
  printOrders(pickList ? picks : roots, pickList, { ...shop, fr }, added);
 } catch {
  report(fr ? "Impossible de vérifier les ajouts. Rechargez les commandes et réessayez." : "Could not verify added items. Reload orders and try again.");
 }
}

/** The whole printable page: one slip per order, or one list of everything to pull from the shelves. */
export function printedOrdersHtml(orders: any[], pickList = false, shop: SlipShop = {}, added: Record<string, any[]> = {}): string {
 const picks = pickList ? buildPickList(orders) : [];
 const body = pickList ? documentFrame({
  press: { name: shop.name }, title: shop.fr ? "Liste de prélèvement" : shop.goods ? "Pick list" : "Publisher pick list",
  details: [
   { label: shop.fr ? "Commandes" : "Orders", value: docRaw(`<span class="count">${orders.length}</span>`) },
   { label: shop.fr ? "Articles à prélever" : "Items to pick", value: docRaw(`<span class="count">${picks.reduce((n: number, i: any) => n + (Number(i.quantity) || 0), 0)}</span>`) },
  ],
  body: packingTable(picks, shop),
  footer: `${shop.fr ? "Commandes" : "Orders"}: ${orders.map(o => o.orderId || o.id).join(", ")}`,
 }) : orders.map(o => packingSlipHtml(o, shop, added[o.id] || [])).join("");
 return `<!doctype html><html lang="${shop.fr ? "fr-CA" : "en"}"><head><meta charset="utf-8"><title>${shop.fr ? "Documents de préparation" : "Packing documents"}</title><style>${documentCss()}${PACKING_CSS}</style></head><body>${body}</body></html>`;
}

export function printOrders(orders: any[], pickList = false, shop: SlipShop = {}, added: Record<string, any[]> = {}) {
 const html = printedOrdersHtml(orders, pickList, shop, added);
 const frame = document.createElement("iframe");
 frame.title = shop.fr ? "Documents de préparation" : "Packing documents"; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-9999px";
 frame.onload = () => { frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), { once: true }); frame.contentWindow?.focus(); frame.contentWindow?.print(); };
 frame.srcdoc = html;
 document.body.appendChild(frame);
}
