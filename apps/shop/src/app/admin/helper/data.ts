// What the chat reads and writes besides the helper itself, in one object so the admin fixture can swap in samples.
import { adminApi } from "../api";
import { inventoryApi } from "../inventoryApi";
import { auth } from "../../../lib/firebase";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { messagesData } from "../messagesApi";
import { hasStockroom } from "../../../lib/shopProfile";
import { SHOP_CURRENCY } from "../moneySign";
import { blankBill, saveBill } from "../stockroom/bills";
import { saveTaxCenter } from "../stockroom/saveTaxCenter";

export const helperData = {
  /** Whose conversation it is, so one kept over a reload is never shown to someone else. */
  who: () => auth.currentUser?.uid || "",
  products: () => adminApi.getAllBooks({ includePrivate: false }) as Promise<any[]>,
  upload: async (file: File) => (await uploadBookPhoto(file)).url,
  adjust: inventoryApi.adjustStock,
  messages: async () => (await messagesData.page(20, null)).messages,
  reply: (id: string, body: string) => messagesData.reply(id, body),
  /** Bills are kept in the stockroom's books, so only a shop with a stockroom has them. */
  keepsBills: () => hasStockroom(),
  async addBill(bill: { supplier: string; ref: string; amount: number; currency: string; date: string }, id: string) {
    const today = new Date().toISOString().slice(0, 10);
    const form = { ...blankBill(bill.currency || SHOP_CURRENCY, today), supplier: bill.supplier || "Supplier", desc: "Delivery", ref: bill.ref, amount: String(bill.amount), billDate: bill.date || today };
    const saved = await saveTaxCenter((tc) => saveBill(tc, form, bill.amount, id, { now: Date.now() }), "Bill added.");
    if (!saved.ok) throw new Error("The stock was added but the bill didn't save. Add it under Bills.");
  },
};
