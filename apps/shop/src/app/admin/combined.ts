import { hasStockroom, shopProfile, type ShopProfile } from "../../lib/shopProfile";

// The combined admin (shop + stockroom plan, design: docs/combined-admin.md). A press with both apps gets one admin:
// one menu holding the website's pages and the stockroom's, and no "Website · Inventory" switcher. The stockroom's
// pages are drawn by this admin itself (stockroom/nativePages.ts), so one sign-in covers both. Shop-only presses keep
// the website admin's own menu (riso/nav.ts MENU); stockroom-only presses never open it. Pure.

/** Both apps on: the website admin becomes the one admin. */
export function combinedAdmin(profile: ShopProfile = shopProfile): boolean {
  return profile.apps.shop === true && hasStockroom(profile);
}

/** The admin route of a stockroom page: `#stockroom/<page>`, tab "stockroom" with the page as its sub tab. */
export const STOCKROOM_TAB = "stockroom";
/** Menu id of a stockroom page: `stockroom/<page>`. */
export const STOCKROOM_ITEM_PREFIX = "stockroom/";
/** Where a fair helper opens their till: this admin, which shows them the Fair till only (FairHelperDesk.tsx). */
export const FAIR_TILL_PATH = "/admin";
/** The combined admin's own page with every sale in one list (Stockroom › Sales › All sales, AllSales.tsx): `#sales`. */
export const SALES_TAB = "sales";
/** Stock › Reorder list (ReorderList.tsx): products about to run out, `#reorder`. */
export const REORDER_TAB = "reorder";
/** The combined admin's own pages (not stockroom pages, not in the website-only admin). */
export const isCombinedTab = (tab: string) => tab === SALES_TAB || tab === REORDER_TAB;
/** Pages only the combined admin has, besides the stockroom's: menu id, label and the line under the title. */
export const COMBINED_PAGES: StockroomPage[] = [
  { id: REORDER_TAB, label: "Reorder", description: "Products about to run out, most urgent first, with how many to order." },
  { id: SALES_TAB, label: "All sales", description: "Every sale in one list: the website, fairs, the till, stockists and invoices." },
];

export type StockroomPage = { id: string; label: string; description: string };

/** A shop page that the combined admin names after its tab under Inventory (calmer admin plan: page names match tabs). */
export const COMBINED_RENAMED: StockroomPage[] = [
  { id: "inventory", label: "Count", description: "What you have on the shelf, what is running low, and quick count fixes." },
];

/**
 * The stockroom pages the combined menu holds, by the stockroom's own tab name (its switchTab). Its Website orders,
 * Web Analytics and Help pages are left out: the admin's Orders, Overview and Help already do those jobs, so the press
 * sees one of each. Its Shipping page (parcels and labels outside website orders) stays, beside the website's rates.
 */
export const STOCKROOM_PAGES: StockroomPage[] = [
  { id: "todo", label: "To-do", description: "Everything waiting for you in the stockroom: sales to check, stock to count, payments due." },
  { id: "dashboard", label: "Stock and sales", description: "Each book's copies on hand, sales everywhere and where its copies are." },
  // All sales (SALES_TAB) lists every sale; this page (off the menu since choice B) is where a sale the stockroom
  // recorded is looked up, changed or voided. A sale on All sales opens it here.
  { id: "history", label: "Sales history", description: "Look up, change or void a sale the till, a fair or you recorded." },
  { id: "manual", label: "Record a sale", description: "Add a sale made somewhere else, so stock and totals stay right." },
  { id: "pos", label: "Till", description: "Sell at a fair, a market or your counter. Keeps selling when the signal drops." },
  { id: "shipping", label: "Parcels", description: "Shipping costs and labels for parcels that aren't website orders, such as copies for stockists." },
  { id: "consignment", label: "Stockists", description: "Shops holding your copies: what they have, what they sold and what they owe you." },
  { id: "invoices", label: "Invoices", description: "Invoices for stockists and buyers: make, send, chase and mark paid." },
  // Quotes and repeating invoices (13 November 2026): tabs under the Invoices title; the menu names each (riso/nav.ts).
  { id: "quotes", label: "Invoices", description: "Quotes: send a price first, then turn a yes into an invoice." },
  { id: "recurring", label: "Invoices", description: "Invoices made and emailed for you on a schedule." },
  { id: "qrcodes", label: "QR codes", description: "Codes to print for card payments, your shop and any link you choose." },
  { id: "reconcile", label: "Tax & Bookkeeping", description: "Every entry in the ledger, card payouts to your bank, and your banks." },
  { id: "payouts", label: "Payments", description: "Payouts to your bank, card sales on their way and your pay links." },
  { id: "expenses", label: "Tax & Bookkeeping", description: "Drop or email receipts here. Every cost, its receipt, your bills and what repeats." },
  { id: "bills", label: "Tax & Bookkeeping", description: "Suppliers' bills: what is due, what is late, and what went into your expenses." },
  { id: "taxcenter", label: "Tax & Bookkeeping", description: "Sales tax for the period, what to check before you file, and your past returns." },
  // Bookkeeping (mockup, 12 November 2026): one title over its tabs; the menu names each tab (riso/nav.ts). Each tab says
  // what it holds (Tax centre + Bookkeeping mockup, 5 December 2026).
  { id: "books", label: "Tax & Bookkeeping", description: "What needs you, and how the year is going." },
  { id: "receipts", label: "Tax & Bookkeeping", description: "Every receipt kept, and the ones still missing." },
  { id: "artists", label: "Tax & Bookkeeping", description: "What each artist or partner has earned, been paid, and is owed." },
  // Reports (13 November 2026): balance sheet, cash flow forecast and the year-end tax pack.
  { id: "bkreports", label: "Tax & Bookkeeping", description: "Every download in one place: for tax, your books, stock and planning." },
  { id: "intel", label: "Insights", description: "Your best seller, your best channel and what is worth knowing." },
  { id: "customers", label: "Buyers in person", description: "People who bought at fairs, from invoices or by hand." },
  { id: "sheets", label: "Sales spreadsheet", description: "Your stock, sales and costs copied to a Google Sheet in your own Drive." },
  { id: "backups", label: "Backups", description: "Nightly backups, all your data in one zip, and spreadsheets." },
];

const PAGES = new Map(STOCKROOM_PAGES.map((p) => [p.id, p]));
export const DEFAULT_STOCKROOM_PAGE = STOCKROOM_PAGES[0].id;

/** Pages that moved into another (Tax centre + Bookkeeping, 12 November 2026): old links and to-do fixes open the new one. */
const MOVED: Record<string, string> = {
  taxsales: "taxcenter", taxrates: "taxcenter", taxfilings: "taxcenter",
  taxledger: "reconcile", taxcosts: "expenses", taxyear: "books",
  // Tax & Bookkeeping (5 December 2026): Receipts and Bills to pay are parts of Expenses and receipts.
  receipts: "expenses", bills: "expenses",
};

/** A stockroom page id from an address or a message, or undefined when it isn't one of the menu's. */
export function stockroomPage(id: string | undefined | null): StockroomPage | undefined {
  return id ? PAGES.get(MOVED[id] ?? id) : undefined;
}
