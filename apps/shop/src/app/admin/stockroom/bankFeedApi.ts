// Tax & Bookkeeping › Money in and out › the bank. Lines come from files the owner downloads from any bank (free, 24 December
// 2026) or from a connected bank (the paid add-on, 13 November 2026), and each waits until it is sorted: matched to a card
// payout, a cost, a bill or an invoice, added as a new cost, or marked as not the shop's. Read-only: nothing here can move money. Everything goes
// through the shop's server (functions/bankFeed.js, action `bankFeed`), which asks the platform's bank door; the
// bank's sign-in and the key that reads the transactions never reach this page.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

/** One line from the bank. `cents` is above 0 for money in and below 0 for money out. */
export type BankLine = {
  id: string; bankId: string; date: string; cents: number; currency: string; name: string;
  /** "Chequing ••1234" */ account: string; /** The bank hasn't settled it yet: shown, but not matched. */ pending?: boolean;
  /** The account it belongs to (BankAccount.id). */ accountId?: string;
};
/** A line on its account, sorted or not: `state` is "waiting" or what it was sorted as. */
export type AccountLine = BankLine & { accountId: string; state: string; ref?: string };
export type AccountKind = "everyday" | "savings" | "card" | "other";
export type Balance = { date: string; cents: number };
/** One bank account: a connected bank's, or one made from the files the owner adds (`file`). */
export type BankAccount = {
  id: string; name: string; kind: AccountKind; currency: string; file?: boolean; bankId?: string;
  /** What was in it at the end of that day; every later line is added to it. */ start?: Balance;
  /** What the bank last said was in it. */ said?: Balance;
  /** Lines up to here were let go after a year and more. */ foldedTo?: string;
};
export type FileAnswer = { fresh: number; already: number; tooOld: number };
export type FileTarget = { id: string } | { name: string; kind: AccountKind; currency: string };
export type ConnectedBank = { id: string; name: string; accounts: string[]; connectedAt: string; /** The bank wants the owner to sign in again. */ needsSignIn?: boolean };
/**
 * What a bank line was sorted as. `ref` is the id of the payout, cost (several, joined by commas, when it was split), bill,
 * invoice or maker payment, or the owner's own words for "other"; empty for the rest.
 */
export type MatchKind = "payout" | "expense" | "added" | "skipped" | "taxReturn" | "bill" | "invoice" | "maker" | "refund" | "transfer" | "personal" | "own" | "other";
export type BankMatch = { lineId: string; kind: MatchKind; ref: string };
export type BankAddOn = {
  on: boolean; /** "CA$4" */ price: string; /** "CA$1.50" */ extraPrice: string; /** Banks the price covers. */ included: number;
  /** Set when the add-on was turned off and the banks were disconnected. */ offSince?: string;
};
export type BankView = {
  /** False until the platform has opened the bank feed: the page says "Opening soon". */ available: boolean;
  addOn: BankAddOn; banks: ConnectedBank[]; checkedAt: string; waiting: BankLine[]; matches: BankMatch[];
  /** Every account, and every line kept on them (about thirteen months). */ accounts: BankAccount[]; lines: AccountLine[];
};

export const EMPTY_BANK_VIEW: BankView = { available: false, addOn: { on: false, price: "", extraPrice: "", included: 2 }, banks: [], checkedAt: "", waiting: [], matches: [], accounts: [], lines: [] };

/** "CA$4 a month for up to two banks, then CA$1.50 for each extra bank." Pure. */
export function addOnPriceWords(addOn: Pick<BankAddOn, "price" | "extraPrice" | "included">): string {
  if (!addOn.price) return "";
  const count = ["no", "one", "two", "three", "four"][addOn.included] ?? String(addOn.included);
  return `${addOn.price} a month for up to ${count} bank${addOn.included === 1 ? "" : "s"}${addOn.extraPrice ? `, then ${addOn.extraPrice} for each extra bank` : ""}.`;
}

/** What connecting one more bank costs, or "" while it is covered. Pure. */
export function nextBankWords(view: Pick<BankView, "addOn" | "banks">): string {
  return view.banks.length >= view.addOn.included && view.addOn.extraPrice ? `One more bank adds ${view.addOn.extraPrice} a month.` : "";
}

async function door(step: string, extra: Record<string, unknown> = {}): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "bankFeed", step, ...extra }),
    });
  } catch {
    throw new Error("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || "That didn't work just now. Try again in a minute."), { code: data?.code });
  return data;
}

const view = (d: any): BankView => ({
  ...EMPTY_BANK_VIEW, ...d, addOn: { ...EMPTY_BANK_VIEW.addOn, ...(d?.addOn || {}) },
  banks: Array.isArray(d?.banks) ? d.banks : [], waiting: Array.isArray(d?.waiting) ? d.waiting : [], matches: Array.isArray(d?.matches) ? d.matches : [],
  accounts: Array.isArray(d?.accounts) ? d.accounts : [], lines: Array.isArray(d?.lines) ? d.lines : [],
});

/** The bank's own sign-in window (Plaid Link), loaded only when the owner presses Connect. */
const LINK_SCRIPT = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
let linkLoading: Promise<void> | null = null;
function loadLink(): Promise<void> {
  if ((window as any).Plaid) return Promise.resolve();
  return (linkLoading ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = LINK_SCRIPT; tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => { linkLoading = null; tag.remove(); reject(new Error("The bank sign-in window couldn't open. Check your connection and try again.")); };
    document.head.appendChild(tag);
  }));
}

export const bankFeedApi = {
  status: async (): Promise<BankView> => view(await door("status")),
  /** Collects new lines from the banks now, then answers like status. */
  check: async (): Promise<BankView> => view(await door("check")),
  /**
   * Opens the bank's own sign-in window. Resolves with the new view once a bank is connected, or null when the owner
   * closed the window. `bankId` signs in again to a bank that asked for it.
   */
  connect: async (bankId?: string): Promise<BankView | null> => {
    const { token } = await door("linkToken", bankId ? { bankId } : {});
    await loadLink();
    return new Promise<BankView | null>((resolve, reject) => {
      const handler = (window as any).Plaid.create({
        token,
        onSuccess: (publicToken: string, meta: any) => {
          door(bankId ? "signedIn" : "connect", { publicToken, bankId, bankName: String(meta?.institution?.name || "") }).then((d) => resolve(view(d)), reject).finally(() => handler.destroy?.());
        },
        onExit: () => { handler.destroy?.(); resolve(null); },
      });
      handler.open();
    });
  },
  disconnect: async (bankId: string): Promise<BankView> => view(await door("disconnect", { bankId })),
  /** Records what the owner decided for these lines; they leave the list. */
  decide: async (matches: BankMatch[]): Promise<BankView> => view(await door("decide", { matches })),
  /** Puts sorted lines back in the pile. What the books hold stays as it is. */
  undecide: async (lineIds: string[]): Promise<BankView> => view(await door("undecide", { lineIds })),
  /** What adding this file would bring, without adding it. */
  previewFile: async (account: FileTarget, lines: Array<{ date: string; cents: number; name: string }>): Promise<FileAnswer> => door("addFile", { account, lines, preview: true }),
  addFile: async (account: FileTarget, lines: Array<{ date: string; cents: number; name: string }>, said?: Balance): Promise<{ view: BankView; added: FileAnswer & { accountId: string } }> => {
    const d = await door("addFile", { account, lines, ...(said ? { said } : {}) });
    return { view: view(d), added: d.added };
  },
  /** Renames an account, or writes down what the bank says is in it. */
  account: async (accountId: string, change: { name?: string; kind?: AccountKind; said?: Balance }): Promise<BankView> => view(await door("account", { accountId, ...change })),
  removeLine: async (lineId: string): Promise<BankView> => view(await door("removeLine", { lineId })),
  removeAccount: async (accountId: string): Promise<BankView> => view(await door("removeAccount", { accountId })),
};
export type BankFeedApi = typeof bankFeedApi;
