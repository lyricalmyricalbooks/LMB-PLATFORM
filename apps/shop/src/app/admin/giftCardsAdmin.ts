// Admin › Gift cards: status, money and search helpers. Pure, tested.
// Balances live in whole cents (CAD) on `giftCards/{id}`; only the server writes them.
import { shopDate } from "../features/site/preorder";
import type { GiftCardBody } from "../../shared/giftCardActions";
import type { BadgeTone } from "./riso/components";
import { MONEY_SIGN } from "./moneySign";
import { shopDayLabel } from "./discountDescribe";
import { settleCommas } from "./typedAmount";

export type GiftCardStatus = { key: "active" | "used" | "disabled" | "expired" | "test"; label: string; tone: BadgeTone };

export function giftCardStatus(card: any, today: string = shopDate()): GiftCardStatus {
  if (card?.isTest === true) return { key: "test", label: "Test", tone: "info" };
  if (card?.enabled === false) return { key: "disabled", label: "Disabled", tone: "neutral" };
  const expires = String(card?.expiresOn || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(expires) && expires < today) return { key: "expired", label: "Expired", tone: "warning" };
  if (!(Number(card?.balanceMinor) > 0)) return { key: "used", label: "Used up", tone: "neutral" };
  return { key: "active", label: "Active", tone: "success" };
}

/** CA$12.50 from 1250 cents. */
export const formatMinor = (minor: any) => `${MONEY_SIGN}${((Number(minor) || 0) / 100).toFixed(2)}`;

/** The card's last few words: why it can't be spent, or how the shop came to have it and when. */
export function cardNote(card: any, status: GiftCardStatus = giftCardStatus(card)): string {
  if (status.key === "used") return "Spent";
  if (status.key === "disabled") return "Turned off";
  if (status.key === "expired") return `Expired ${shopDayLabel(String(card.expiresOn).slice(0, 10))}`;
  if (status.key === "test") return "Test card";
  if (card?.sendOn) return card.sendError ? "The email didn't go out" : `Goes out ${shopDayLabel(String(card.sendOn).slice(0, 10))}`;
  const made = createdTime(card);
  const verb = card?.source === "order" ? "Bought" : card?.source === "import" ? "Brought over" : "Given";
  return made ? `${verb} ${shopDayLabel(shopDate(new Date(made)))}` : verb;
}

/** "••••ABCD" */
export const maskedCode = (card: any) => `••••${String(card?.last4 || String(card?.code || "").slice(-4) || "????")}`;

/** Dollars typed by the owner ("25", "25.5", "-10") → whole cents; NaN when it isn't a number. */
export function dollarsToMinor(value: unknown): number {
  const text = settleCommas(String(value ?? "").trim().replace(/^CA\$|^\$/i, ""));
  if (!/^-?\d+(\.\d{0,2})?$/.test(text)) return NaN;
  return Math.round(Number(text) * 100);
}

export function matchesGiftCard(card: any, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/^•+/, "");
  if (!q) return true;
  // A whole code as typed or pasted: hyphens, spaces and case don't matter.
  const bare = (v: any) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (bare(q).length >= 8 && bare(card?.code) === bare(q)) return true;
  return [card?.last4, card?.recipientEmail, card?.recipientName, card?.purchaserEmail, card?.orderId]
    .some((v) => String(v || "").toLowerCase().includes(q));
}

/** Issue form → server payload, or a list of problems to show. */
export function issuePayload(form: { amount: string; recipientEmail: string; recipientName: string; message: string; expiresOn: string; note: string; sendEmail: boolean; /** Email it on this day instead of now. */ sendOn?: string }, today: string = shopDate()):
  { ok: true; payload: GiftCardBody<"issue"> } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const amountMinor = dollarsToMinor(form.amount);
  // Same limits as the server (functions/index.js handleGiftCardAdmin).
  if (!(amountMinor >= 100 && amountMinor <= 1000000)) problems.push(`Enter an amount between ${MONEY_SIGN}1 and ${MONEY_SIGN}10,000, e.g. 25.`);
  const email = form.recipientEmail.trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) problems.push("Check the recipient's email address.");
  if (form.sendEmail && !email) problems.push("Add the recipient's email to send them the code, or turn off emailing.");
  if (form.expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(form.expiresOn) || form.expiresOn < today)) problems.push("The expiry date must be today or later.");
  if (form.sendEmail && form.sendOn !== undefined && form.sendOn !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.sendOn) || form.sendOn <= today) problems.push("Pick a day after today to send it on, or choose Now.");
    else if (form.expiresOn && form.expiresOn < form.sendOn) problems.push("The card would expire before it is sent.");
  }
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    payload: {
      amountMinor,
      ...(email ? { recipientEmail: email } : {}),
      ...(form.recipientName.trim() ? { recipientName: form.recipientName.trim().slice(0, 100) } : {}),
      ...(form.message.trim() ? { message: form.message.trim().slice(0, 300) } : {}),
      ...(form.expiresOn ? { expiresOn: form.expiresOn } : {}),
      ...(form.note.trim() ? { note: form.note.trim().slice(0, 500) } : {}),
      ...(form.sendEmail && email && form.sendOn ? { sendOn: form.sendOn } : {}),
      sendEmail: !!form.sendEmail && !!email && !form.sendOn,
    },
  };
}

const HISTORY_LABEL: Record<string, string> = {
  issued: "Given", redeemed: "Used at checkout", refunded: "Money put back (refund)", adjusted: "Balance adjusted",
  disabled: "Disabled", enabled: "Enabled again", emailed: "Code emailed", expiry: "Expiry changed", imported: "Brought over from your old shop",
};
export const historyLabel = (type: string) => HISTORY_LABEL[type] || type;
/** A history line's label: a booking's use and its put-back read as such (they share the order lines' types). */
export const historyLabelOf = (entry: { type: string; bookingId?: string }) =>
  entry.bookingId ? (entry.type === "redeemed" ? "Used on a booking" : entry.type === "refunded" ? "Put back (booking cancelled)" : historyLabel(entry.type)) : historyLabel(entry.type);

/** "+CA$10.00" / "−CA$5.00" for a history line; "" when no money moved. Removals keep their minus sign. */
export function historyAmount(entry: any): string {
  const minor = Number(entry?.minor) || 0;
  if (!minor) return "";
  const out = entry?.type === "redeemed" || minor < 0;
  return `${out ? "−" : "+"}${formatMinor(Math.abs(minor))}`;
}

const toTime = (v: any) => (typeof v?.toDate === "function" ? v.toDate().getTime() : Date.parse(String(v || ""))) || 0;
export const createdTime = (card: any) => toTime(card?.createdAt);
export const historyTime = (entry: any) => toTime(entry?.at);

// Spreadsheet-safe cell: a leading = + - @ (not a plain number) can't start a formula (as orderCsv.ts).
function cell(v: any) {
  const text = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Admin › Gift cards › Export CSV. Codes are masked unless `fullCodes` (the owner confirms that first). */
export function giftCardsCsv(cards: any[], { fullCodes = false, today = shopDate() }: { fullCodes?: boolean; today?: string } = {}): string {
  const header = ["Code", "Balance (CAD)", "Initial value (CAD)", "Status", "Recipient name", "Recipient email", "Source", "Order", "Created", "Expires"];
  const money = (m: any) => ((Number(m) || 0) / 100).toFixed(2);
  const created = (c: any) => { const t = createdTime(c); return t ? new Date(t).toISOString().slice(0, 10) : ""; };
  const rows = cards.map((c) => [
    fullCodes ? c.code || maskedCode(c) : maskedCode(c), money(c.balanceMinor), money(c.initialMinor), giftCardStatus(c, today).label,
    c.recipientName || "", c.recipientEmail || "", c.source === "order" ? "Bought in the shop" : "Given by you", c.orderId || "",
    created(c), c.expiresOn || "",
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

/** A failure after which the server may still have done the work: the connection dropped, timed out, or it answered with no reason. */
export const outcomeUnknown = (err: any) => err instanceof TypeError || err?.name === "AbortError"
  || /network|failed to fetch|load failed|timed? ?out|couldn't be updated\.$/i.test(String(err?.message || ""));
export const MAYBE_DONE = "This may have gone through. Check the list before trying again.";
