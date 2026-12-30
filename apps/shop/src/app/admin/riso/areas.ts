// Each part of the admin has its colour and each page its picture (admin redesign, 23 December 2026): the mark beside a
// page's title, its menu item and its tab all come from here, so a page looks the same wherever it is named.
import {
  ArrowUpDown, Bell, BookOpen, BookOpenCheck, Boxes, Calculator, ClipboardList, FileSpreadsheet, FileText, HardDriveDownload, History, Landmark, LifeBuoy, Lightbulb, ListChecks,
  NotebookPen, Palette, PenLine, QrCode, ReceiptText, Repeat, ShoppingBag, Store, Truck, UsersRound, Wallet, type LucideIcon,
} from "lucide-react";
import { REORDER_TAB, SALES_TAB, STOCKROOM_ITEM_PREFIX } from "../combined";
import type { EmptyTone } from "./components";
import { NAV, SETTINGS_ITEM_PREFIX } from "./nav";

export type AreaTone = EmptyTone;

/** Apricot: orders and what needs sending. Mint: money and ways to sell. Sky: products and stock. Lilac: people. */
const TONES: Record<string, AreaTone> = {
  overview: "mint", helper: "lilac", analytics: "sky", orders: "apricot", repeats: "mint", customers: "lilac", trade: "lilac", points: "lilac", shopCard: "lilac", messages: "lilac",
  inventory: "sky", catalog: "sky", collections: "sky", filters: "sky", countries: "sky", languages: "lilac", launches: "lilac", reviews: "lilac",
  bookings: "mint", takePayment: "mint", events: "lilac", classes: "sky", giving: "lilac", memberships: "mint", rentals: "apricot",
  discounts: "mint", giftCards: "lilac", newsletter: "sky", tellFriend: "lilac", bringBack: "apricot", linkPage: "mint", campaignLinks: "mint", socialPosts: "sky", searchCheck: "mint", ads: "sky", channels: "apricot",
  alerts: "apricot", design: "lilac", help: "sky", settings: "mint", [REORDER_TAB]: "apricot", [SALES_TAB]: "mint",
};
const SETTINGS_TONES: Record<string, AreaTone> = {
  general: "mint", shipping: "sky", payments: "mint", taxes: "apricot", designer: "lilac", notifications: "sky", google: "sky", apps: "lilac", data: "sky",
  move: "sky", team: "lilac", security: "mint", plan: "mint", refer: "lilac", accounts: "lilac", questions: "sky", rules: "lilac", billing: "mint", close: "apricot",
};
const STOCKROOM: Record<string, [LucideIcon, AreaTone]> = {
  todo: [ListChecks, "apricot"], dashboard: [ArrowUpDown, "sky"], history: [History, "mint"], manual: [PenLine, "mint"], pos: [Calculator, "mint"],
  shipping: [Truck, "apricot"], consignment: [Store, "lilac"], invoices: [FileText, "apricot"], quotes: [NotebookPen, "sky"], recurring: [Repeat, "mint"],
  qrcodes: [QrCode, "lilac"], reconcile: [Landmark, "mint"], payouts: [Wallet, "mint"], expenses: [ReceiptText, "apricot"], bills: [ReceiptText, "apricot"],
  taxcenter: [Calculator, "sky"], books: [BookOpenCheck, "mint"], receipts: [ReceiptText, "apricot"], artists: [UsersRound, "lilac"], bkreports: [FileSpreadsheet, "sky"],
  intel: [Lightbulb, "mint"], customers: [UsersRound, "lilac"], sheets: [FileSpreadsheet, "mint"], backups: [HardDriveDownload, "sky"],
};
const OWN: Record<string, LucideIcon> = { [REORDER_TAB]: ClipboardList, [SALES_TAB]: ReceiptText, inventory: Boxes, designer: Palette, alerts: Bell, help: LifeBuoy };

/** A book only where the page is called Books; every other shop's products get a shopping bag. */
export const productsIcon = <T,>(icon: T, label: string): T | LucideIcon => ((icon as unknown) === BookOpen && !/\bbooks?\b/i.test(label) ? ShoppingBag : icon);

/** The picture and colour of a page, by its id in the menu and (for Products) the name this shop gives it. */
export function pageLook(id: string, label = "Books"): { icon?: LucideIcon; tone: AreaTone } {
  if (id.startsWith(STOCKROOM_ITEM_PREFIX)) {
    const [icon, tone] = STOCKROOM[id.slice(STOCKROOM_ITEM_PREFIX.length)] ?? [Boxes, "sky" as const];
    return { icon, tone };
  }
  if (id.startsWith(SETTINGS_ITEM_PREFIX)) {
    const page = id.slice(SETTINGS_ITEM_PREFIX.length);
    return { icon: NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === page)?.icon as LucideIcon | undefined, tone: SETTINGS_TONES[page] ?? "mint" };
  }
  return { icon: OWN[id] ?? productsIcon(NAV.find((n) => n.id === id)?.icon as LucideIcon | undefined, label), tone: TONES[id] ?? "sky" };
}
