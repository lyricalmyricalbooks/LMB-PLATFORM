// Stockists › Mark paid › "Email a receipt": asks the shop's server to email the stockist (functions/stockistReceipt.js,
// the owner's sender). Only ever called from the owner's button press. The admin fixture swaps `send`.
import { auth } from "../../../lib/firebase";
import type { ShopMail } from "./invoiceMake";
import { functionFetch } from "../../lib/functionsBase";

export type StockistReceipt = { to: string; stockistName: string; invoiceNum: string; amount: string; paidOn: string; /** The owner's own line in it. */ note?: string };

async function post(body: Record<string, unknown> & { to: string }): Promise<{ to: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop's owner.");
  const response = await functionFetch("sendTestEmail", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The email service answered ${response.status}. Try again in a moment.`);
  return { to: String(data.to || body.to) };
}

export const stockistReceiptApi = {
  send: (receipt: StockistReceipt) => post({ action: "stockistReceipt", ...receipt }),
  /** Reorder › Order more › Email the order (functions/supplierOrder.js). */
  sendOrder: (order: { to: string; supplier: string; from: string; number: number; lines: Array<{ title: string; qty: number; amount: string }>; total: string; neededBy: string; note: string }) => post({ action: "supplierOrder", ...order }),
  /** Invoices › Remind: words already written (invoiceRemind.ts, invoiceMake.ts); with `bill`, laid out as the shop's bill with a Pay button. */
  sendNote: (note: ShopMail) => post({ action: "stockistNote", ...note }),
};
