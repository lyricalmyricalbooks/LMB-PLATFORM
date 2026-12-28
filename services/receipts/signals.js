// What an email says about itself before any AI is asked: a delivery notice or an email with no amount in it is set
// aside unread (reading costs money), an order's own hidden facts are kept, and a receipt that is only a link is named
// as one. The rules come from the publisher's own receipt finder, where they were worked out on a real mailbox.
// Every pattern is bounded, because it runs on whatever anyone sends in. All pure.

/** A currency beside a number, or a money word followed by an amount with cents. */
const AMOUNT = new RegExp([
  String.raw`(?:[$€£¥₹]|\b(?:CAD|USD|EUR|GBP|AUD|NZD|CHF|JPY|MXN|INR)\b)\s?-?\d`,
  String.raw`\d\s?(?:[$€£]|\b(?:CAD|USD|EUR|GBP|AUD|NZD|CHF|SEK|NOK|DKK)\b)`,
  String.raw`\b(?:total|subtotal|amount|paid|charged|balance|due)\b[^\n\d]{0,40}\d[\d,.]{0,15}[.,]\d{2}\b`,
].join("|"), "i");
const NOTICE = /\b(?:has shipped|have shipped|is on (?:its|the) way|out for delivery|was delivered|has been delivered|delivery update|shipment update|tracking (?:number|update)|rate your|review your|how did we do|tell us what you think|verify your|reset your password|password reset|security alert|sign-?in attempt)\b/i;

/** Why an email isn't worth reading: "notice", "no-amount", or "" when it is. `hasFile`: it carries a photo or PDF; `total`: what its hidden order facts say. */
export function skipReason({ subject = "", text = "", hasFile = false, total = "" }) {
  if (hasFile) return "";
  if (NOTICE.test(String(subject).slice(0, 300))) return "notice";
  return total || AMOUNT.test(`${subject}\n${text}`) ? "" : "no-amount";
}

const typesOf = (node) => [node?.["@type"]].flat().map((t) => String(t ?? "").replace(/^.*[/#]/, ""));
const word = (value, max = 120) => (typeof value === "string" || typeof value === "number" ? String(value).replace(/\s+/g, " ").trim().slice(0, max) : "");
const money = (value) => {
  const n = Number(typeof value === "string" ? value.replace(/[,\s$]/g, "") : value);
  return Number.isFinite(n) && n > 0 && n < 1e7 ? n.toFixed(2) : "";
};
const day = (value) => /^(\d{4}-\d{2}-\d{2})/.exec(word(value, 40))?.[1] ?? "";

/**
 * The order facts many shops hide in their emails for Gmail to show (schema.org Order or Invoice): exact, and free.
 * Only what is plainly there: { vendor?, total?, currency?, number?, date? }, or null.
 */
export function orderFacts(html) {
  const source = String(html ?? "");
  if (!/schema\.org/i.test(source)) return null;
  const nodes = [];
  const collect = (value, depth) => {
    if (depth > 6 || nodes.length > 200 || !value || typeof value !== "object") return;
    if (Array.isArray(value)) { for (const v of value) collect(v, depth + 1); return; }
    nodes.push(value);
    if (value["@graph"]) collect(value["@graph"], depth + 1);
  };
  let at = 0;
  for (let i = 0; i < 20; i += 1) {
    const open = source.indexOf("application/ld+json", at);
    if (open < 0) break;
    const start = source.indexOf(">", open) + 1;
    const end = start ? source.toLowerCase().indexOf("</script", start) : -1;
    if (end < 0) break;
    try { collect(JSON.parse(source.slice(start, end)), 0); } catch { /* not readable: the words are read instead */ }
    at = end;
  }
  const order = nodes.find((n) => typesOf(n).some((t) => t === "Order" || t === "Invoice"));
  if (!order) return null;
  const due = [order.totalPaymentDue].flat()[0];
  const facts = {
    vendor: word(order.merchant?.name ?? order.seller?.name ?? order.provider?.name ?? order.broker?.name),
    total: money(order.price ?? order.total ?? due?.price ?? due?.value),
    currency: word(order.priceCurrency ?? due?.priceCurrency ?? due?.currency, 3).toUpperCase(),
    number: word(order.orderNumber ?? order.confirmationNumber ?? order.accountId, 60),
    date: day(order.orderDate ?? order.dateCreated ?? order.paymentDueDate),
  };
  const kept = Object.fromEntries(Object.entries(facts).filter(([, v]) => v));
  return kept.total || kept.number ? kept : null;
}

const LINK_WORDS = /\b(?:view|download|see|open|get)\b.{0,30}\b(?:receipt|invoice|bill|statement)\b/i;

/** The web address behind a "View your receipt" button, or "". Only https. */
export function receiptLink(html) {
  const source = String(html ?? "").slice(0, 400_000);
  let seen = 0;
  for (const m of source.matchAll(/<a\b([^>]{0,4000})>/gi)) {
    if ((seen += 1) > 300) break;
    const from = m.index + m[0].length;
    const words = source.slice(from, from + 600).split(/<\/a>/i)[0].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    if (!LINK_WORDS.test(words)) continue;
    const href = /\bhref\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1]?.replace(/&amp;/g, "&") ?? "";
    if (/^https:\/\//i.test(href) && href.length <= 2000) return href;
  }
  return "";
}

/** Mail over 25 MB goes out as links to Google Drive, so what was forwarded isn't in the email at all. */
export const sentThroughDrive = ({ html = "", text = "" }) => /https:\/\/drive\.google\.com\/(?:file|open|drive|uc)/i.test(`${html}\n${text}`);
