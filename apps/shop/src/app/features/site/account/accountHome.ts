// What a customer's account shows beside their orders (functions/customerAccount.js `accountHome`), and the plain rules for
// what is worth showing. In Studio's preview nothing is asked or saved (accountPreview.ts has the sample).
import type { SavedAddress } from "../../../../shared/customerLists";
import { customerAsk } from "../../../lib/customerAsk";
import { isLiveBook } from "../liveBook";
import { recommendedBooks } from "../merchandising";
import { orderStage, orderStep } from "../orderStatus";
import { inAccountPreview } from "./accountPreview";

export type OwnCard = { code: string; last4: string; balanceMinor: number; expiresOn: string; from: string };
export type OwnPoints = { balance: number; toNext: number; rewardMinor: number; rewards: { code: string; minor: number; until: string }[] };
export type OwnInvoice = { id: string; orderId: string; dueAt: string; total: number; expectedAmountMinor?: number | null; expectedCurrency?: string | null };
export type AccountHome = { saved: string[]; addresses: SavedAddress[]; giftCards: OwnCard[]; points: OwnPoints | null; trade: { name: string; terms: number; invoices: OwnInvoice[] } | null; reviewed: string[]; deliveries?: boolean;
  /** Only while the shop sends a birthday treat: the day they told us ("MM-DD", or ""), and what they get. */
  birthday?: { day: string; offer: string } | null;
  /** Only while the shop has a shop card (account/ShopCard.tsx): what it says beside points and gift cards. */
  card?: { name: string; visit: string; plan: string } | null };

export const loadAccountHome = async (): Promise<AccountHome | null> => {
  const home = await customerAsk({ action: "accountHome" });
  return Array.isArray(home?.addresses) && Array.isArray(home?.giftCards) ? home : null;
};

/** The addresses as the account now keeps them, or null when they couldn't be saved. */
export const saveAddresses = async (addresses: SavedAddress[]): Promise<SavedAddress[] | null> => {
  if (inAccountPreview()) return addresses;
  const answer = await customerAsk({ action: "accountAddresses", addresses });
  return Array.isArray(answer?.addresses) ? answer.addresses : null;
};

/** The birthday as the account now keeps it ("" when taken off), or null when it couldn't be saved. */
export const saveBirthday = async (birthday: string): Promise<string | null> => {
  if (inAccountPreview()) return birthday;
  const answer = await customerAsk({ action: "accountBirthday", birthday });
  return typeof answer?.birthday === "string" ? answer.birthday : null;
};

const lineId = (item: any) => item?.itemId ?? item?.id;
const bought = (orders: any[]) => orders.filter((o) => !["awaiting_payment", "cancelled", "refunded"].includes(orderStage(o)));

/** The newest thing that arrived and has no review from them yet. Only something the shop still sells: a review goes on its page. */
export function reviewAsk(orders: any[], books: any[], reviewed: string[]): any | null {
  for (const order of bought(orders)) {
    if (orderStep(order) !== 3) continue;
    for (const item of order.items || []) {
      const book = books.find((b) => b.id === lineId(item));
      if (book && !item.amount && isLiveBook(book) && !reviewed.includes(book.id)) return book;
    }
  }
  return null;
}

/** Things that go with what they bought last, never what they already have or saved. */
export function accountSuggestions(orders: any[], books: any[], saved: string[], limit = 4): any[] {
  const lines = bought(orders).flatMap((o) => o.items || []);
  const last = lines.map((item) => books.find((b) => b.id === lineId(item))).find(Boolean);
  if (!last) return [];
  const have = new Set([...lines.map(lineId), ...saved]);
  return recommendedBooks(last, books.filter((b) => b.id === last.id || (isLiveBook(b) && !have.has(b.id))), limit);
}
