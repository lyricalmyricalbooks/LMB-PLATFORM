// What the chat reads and writes besides the helper itself, in one object so the admin fixture can swap in samples.
import { adminApi } from "../api";
import { inventoryApi } from "../inventoryApi";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { adminFeatures, type FeatureId } from "../../../shared/featureSwitches";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { messagesData } from "../messagesApi";
import { hasStockroom, shopProfile } from "../../../lib/shopProfile";
import { SHOP_CURRENCY } from "../moneySign";
import { blankBill, saveBill } from "../stockroom/bills";
import { saveTaxCenter } from "../stockroom/saveTaxCenter";
import { getOrdersCached } from "../ordersCache";
import { lowStockThreshold } from "../inventoryInsights";
import { buildReorder, type ReorderRow } from "../reorderList";
import { stockroomApi } from "../stockroom/stockroomData";
import { googleAnalyticsApi, type SearchConsoleAnswer, type SearchRow } from "../googleAnalytics";
import { searchedRange } from "../searchedWords";
import { REORDER_TAB } from "../combined";
import { readSearchPlaces } from "../searchPlaces";

export const helperData = {
  /** Whose conversation it is, so one kept over a reload is never shown to someone else. */
  who: () => auth.currentUser?.uid || "",
  products: () => adminApi.getAllBooks({ includePrivate: false }) as Promise<any[]>,
  /** Every order and product, for the ready-made reports. */
  orders: () => getOrdersCached() as Promise<any[]>,
  /** Everyone who bought or booked, to open one of them by name. Read here only: the AI never gets a name. */
  people: () => import("./showPeople").then((m) => m.everyone()),
  books: () => adminApi.getAllBooks() as Promise<any[]>,
  /** Which of these are in the shop now, in the same order. */
  live: async (ids: string[]): Promise<string[]> => {
    const books: any[] = ids.length > 3 ? await adminApi.getAllBooks({ includePrivate: false }) : await Promise.all(ids.map((id) => adminApi.getBook(id)));
    const shown = new Set(books.filter((b) => b?.status === "published" && b.slug).map((b) => b.id));
    return ids.filter((id) => shown.has(id));
  },
  /** What the platform has switched off for this shop. */
  off: async (): Promise<FeatureId[]> => adminFeatures((await getDoc(doc(db, "platform", "features"))).data() || {}).off,
  pages: () => adminApi.getPages() as Promise<any[]>,
  settings: () => adminApi.getSettings() as Promise<any>,
  /** What each website part can hold, for finding its photos. The designer's own list, so it loads only when asked. */
  photoSchema: () => import("../ThemeEditorExtensions").then((m) => ({ sectionFields: m.getSectionFields, blockFields: m.getBlockFields, blocksKey: m.getBlocksKey })),
  /** Collections, services and events, for the search check. */
  places: (settings: any) => readSearchPlaces(settings),
  /** The pages Google showed in the last 28 days, or null when Google isn't connected or can't answer: the rest of the check still stands. */
  searched: (): Promise<SearchRow[] | null> => googleAnalyticsApi.searchConsoleReport(searchedRange(28)).then((a) => (a.connected && a.report ? a.report.pages : null), () => null),
  /** Everything Google says about the last 28 days against the 28 before, or null when it can't be reached. */
  google: (): Promise<SearchConsoleAnswer | null> => googleAnalyticsApi.searchConsoleReport(searchedRange(28)).catch(() => null),
  /** Whether Google lists each of these pages; the answer says why when it can't tell. */
  inspect: (urls: string[]): Promise<SearchConsoleAnswer | null> => googleAnalyticsApi.searchConsoleInspect(urls).catch(() => ({ connected: false, code: "unavailable" })),
  siteUrl: () => shopProfile.siteUrl,
  /** What is running out, worked out as the Reorder list does. A stockroom that can't be read is a failure, not an empty list. */
  async reorder(): Promise<ReorderRow[]> {
    const [stockroom, shopBooks, orders, setting] = await Promise.all([hasStockroom() ? stockroomApi.load() : null, helperData.books(), helperData.orders(), inventoryApi.lowStockSetting()]);
    return buildReorder({ stockroom, shopBooks, paidOrders: orders.filter((o) => o.paymentStatus === "paid" && o.isTest !== true), shopThreshold: lowStockThreshold(setting) });
  },
  /** The shop also sells in person or by hand, which the website's orders don't hold. */
  counter: () => hasStockroom(),
  reorderTab: () => (hasStockroom() ? REORDER_TAB : ""),
  upload: async (file: File) => (await uploadBookPhoto(file)).url,
  adjust: inventoryApi.adjustStock,
  messages: async () => (await messagesData.page(20, null)).messages,
  reply: (id: string, body: string) => messagesData.reply(id, body),
  /** Bills are kept in the stockroom's books, so only a shop with a stockroom has them. */
  keepsBills: () => hasStockroom(),
  /** The costs of a file that aren't in the books yet, and the cost a receipt belongs to. */
  async newCosts(lines: string[]): Promise<string[]> {
    const [{ readExpenseLines, loggable }, records] = await Promise.all([import("../stockroom/taxExpenseLines"), stockroomApi.load()]);
    return loggable(readExpenseLines(lines.join("\n"), { taxCenter: (records.taxCenter || {}) as any, base: SHOP_CURRENCY, today: "", cat: "Other" })).map((l) => l.text);
  },
  costWaiting: async (amount: number, day: string) => (await import("./finishMoney")).costWaiting(amount, day),
  async addBill(bill: { supplier: string; ref: string; amount: number; currency: string; date: string }, id: string) {
    const today = new Date().toISOString().slice(0, 10);
    const form = { ...blankBill(bill.currency || SHOP_CURRENCY, today), supplier: bill.supplier || "Supplier", desc: "Delivery", ref: bill.ref, amount: String(bill.amount), billDate: bill.date || today };
    const saved = await saveTaxCenter((tc) => saveBill(tc, form, bill.amount, id, { now: Date.now() }), "Bill added.");
    if (!saved.ok) throw new Error("The stock was added but the bill didn't save. Add it under Bills.");
  },
  /** Active and past discount codes (customer-made codes are excluded before display). */
  discounts: () => adminApi.getDiscounts() as Promise<any[]>,
  /** Bookings between two ISO timestamps (service name and time only are shown by quick-asks). */
  bookings: (fromIso: string, toIso: string) => import("../bookingsApi").then((m) => m.readBookingsBetween(fromIso, toIso)) as Promise<any[]>,
  /** Link page visit, tap, and source counts for the last 28 days. */
  linkPageCounts: () => import("../linkPageResults").then((m) => m.linkPageData.counts()),
};
