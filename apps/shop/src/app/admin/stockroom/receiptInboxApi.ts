// Bookkeeping › Receipts › Receipts by email (beta, 12 November 2026). The shop's own receipts address and the emailed
// receipts waiting to be checked, through the shop's server (functions/receiptInbox.js, action `receiptInbox`). The
// server only reads and keeps them waiting: an expense is added by the Log expense page, after the owner has looked.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import { blankExpense, type ExpenseForm } from "./taxExpense";
import { receiptPatch, type ReceiptFacts } from "./receiptRead";

export type WaitingReceipt = {
  id: string; from: string; subject: string; receivedAt: string; facts: Partial<ReceiptFacts> | null;
  /** False when the reader thinks the email isn't a receipt at all. */ looksLike: boolean;
  hasFile: boolean; fileName: string; snippet: string;
  /** Left out unread: "notice", "no-amount" or "sender". */ skip?: string; /** Where a "View your receipt" button goes. */ link?: string; /** Forwarded through Google Drive. */ drive?: boolean;
  /** Totals to set beside the one read: in the email's words, and in the order facts it carries. */ said?: string; orderTotal?: string; /** The big email it came in. */ batch?: string;
  /** Files that came with it and couldn't be kept: too big, of a kind we can't open, or a second PDF beside the one kept. */ missed?: Array<{ name: string; why: "big" | "type" | "more" }>;
};
export type SenderRule = { from: string; rule: "never" | "always" };
export type InboxView = {
  /** False until the platform has opened receipts by email: the page says "Opening soon". */ available: boolean;
  on: boolean; address: string; checkedAt: string;
  /** The code Gmail sends when the owner sets up automatic forwarding. */ gmailCode: { code: string; from: string } | null;
  waiting: WaitingReceipt[];
  /** Still being read: ask again. */ more?: boolean; /** How far into a big email it is. */ reading?: { read: number; of: number } | null;
  /** The day's most were read; the rest come tomorrow. */ limited?: boolean; /** As many are waiting as can be kept. */ full?: boolean;
  senders?: SenderRule[]; /** Senders turned down three times or more. */ turnedDown?: string[];
};

export const EMPTY_INBOX: InboxView = { available: false, on: false, address: "", checkedAt: "", gmailCode: null, waiting: [] };

/** "Example Print Co." out of `"Example Print Co." <billing@print.example>`; the address when there is no name. Pure. */
export function senderName(from: string): string {
  const name = /^\s*"?([^"<]*?)"?\s*</.exec(from)?.[1]?.trim();
  return name || from.replace(/[<>]/g, "").trim();
}

/** What a waiting receipt is called on its card: who it is from, else the email's subject. Pure. */
export function receiptTitle(r: Pick<WaitingReceipt, "facts" | "subject" | "from">): string {
  return String(r.facts?.vendor || "").trim() || r.subject.trim() || senderName(r.from) || "Emailed receipt";
}

/** The Log expense form an emailed receipt starts with; what the reader missed is left for the owner. Pure. */
export function formFromReceipt(r: WaitingReceipt, base: string, currencies: string[], today: string): ExpenseForm {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(r.receivedAt)?.[0] || today;
  const form = { ...blankExpense(base, day), ...receiptPatch(r.facts || {}, currencies) };
  if (!form.desc) form.desc = r.subject.trim() || senderName(r.from);
  return form;
}

/** "5 minutes ago" for the last look. Pure. */
export function checkedAgo(checkedAt: string, now = Date.now()): string {
  const at = Date.parse(checkedAt);
  if (!Number.isFinite(at)) return "Not checked yet";
  const mins = Math.max(0, Math.round((now - at) / 60000));
  if (mins < 1) return "Checked just now";
  if (mins < 60) return `Checked ${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `Checked ${hours} h ago` : `Checked ${Math.round(hours / 24)} d ago`;
}

async function door(step: string, extra: Record<string, unknown> = {}): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "receiptInbox", step, ...extra }),
    });
  } catch {
    throw new Error("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || "That didn't work just now. Try again in a minute."), { code: data?.code });
  return data;
}

const view = (d: any): InboxView => ({ ...EMPTY_INBOX, ...d, waiting: Array.isArray(d?.waiting) ? d.waiting : [] });

export const receiptInboxApi = {
  status: async (): Promise<InboxView> => view(await door("status")),
  start: async (): Promise<InboxView> => view(await door("start")),
  stop: async (): Promise<InboxView> => view(await door("stop")),
  newAddress: async (): Promise<InboxView> => view(await door("newAddress")),
  check: async (): Promise<InboxView> => view(await door("check")),
  codeSeen: async (): Promise<InboxView> => view(await door("codeSeen")),
  /** The receipt's own file: the attachment, or the email's words as a PDF. */
  file: async (id: string): Promise<File> => {
    const { file } = await door("file", { id });
    const bytes = Uint8Array.from(atob(String(file?.data || "")), (c) => c.charCodeAt(0));
    if (!bytes.length) throw new Error("The receipt's file couldn't be opened. Try again in a minute.");
    return new File([bytes], String(file.name || "receipt.pdf"), { type: String(file.type || "application/pdf") });
  },
  /** After Add or Not a receipt: the email is binned and leaves the list. */
  done: async (id: string): Promise<void> => { await door("done", { id }); },
  /** The same for many at once. `no`: they weren't receipts. */
  doneAll: async (ids: string[], no = false): Promise<void> => { if (ids.length) await door("done", { ids, ...(no ? { no: true } : {}) }); },
  /** The email's own words, to check the figures against. */
  words: async (id: string): Promise<string> => String((await door("words", { id }))?.text || ""),
  /** Reads one that was left out, because the owner says it is a receipt. */
  read: async (id: string): Promise<InboxView> => view(await door("read", { id })),
  sender: async (from: string, rule: SenderRule["rule"] | ""): Promise<InboxView> => view(await door("sender", { from, rule })),
};
export type ReceiptInboxApi = typeof receiptInboxApi;
