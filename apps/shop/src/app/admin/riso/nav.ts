import {
  ArrowDownToLine,
  BadgeCheck,
  BadgePercent,
  Blocks,
  BookOpen,
  Boxes,
  Calculator,
  CalendarClock,
  CalendarDays,
  ChartLine,
  CircleUserRound,
  CreditCard,
  Database,
  DoorClosed,
  FileText,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Handshake,
  HeartHandshake,
  IdCard,
  Inbox,
  KeyRound,
  Languages,
  Layers,
  LayoutDashboard,
  Link2,
  ListFilter,
  Mail,
  Megaphone,
  MessageCircleQuestion,
  Newspaper,
  Palette,
  PiggyBank,
  Plug,
  QrCode,
  Receipt,
  Repeat,
  SearchCheck,
  Send,
  Settings,
  Shapes,
  Share2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Store,
  Target,
  Ticket,
  Truck,
  UserPlus,
  UserRoundCheck,
  UserRoundPlus,
  Users,
  Wallet,
  Workflow,
} from "lucide-react";
import { HelperIcon } from "../helper/HelperIcon";
import type { NavEntry } from "./components";
import { COMBINED_PAGES, REORDER_TAB, SALES_TAB, STOCKROOM_ITEM_PREFIX, STOCKROOM_PAGES } from "../combined";

export const NAV: NavEntry[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  // The shop helper's chat: every AI feature in one place (helper/HelperPage.tsx); hidden until it is switched on.
  { id: "helper", label: "Helper", icon: HelperIcon },
  { id: "analytics", label: "Analytics", icon: ChartLine },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  // What shoppers get again and again (repeats/RepeatDeliveries.tsx): turned on in a product, sent as ordinary orders.
  { id: "repeats", label: "Repeat deliveries", icon: Repeat },
  { id: "customers", label: "Customers", icon: Users },
  // Shops that resell your products (trade/TradeAccounts.tsx): their prices, their smallest order and who they are.
  { id: "trade", label: "Trade accounts", icon: Handshake },
  // Points for buying, the reward they turn into, and the birthday treat (points/PointsPage.tsx).
  { id: "points", label: "Points", icon: Star },
  // The card customers keep on their phone, scanned at the till (shopcard/ShopCardPage.tsx).
  { id: "shopCard", label: "Shop card", icon: IdCard },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "catalog", label: "Books", icon: BookOpen },
  // Collections (products round two, step 9): extra groups beside the categories, each with its own page.
  { id: "collections", label: "Collections", icon: Layers },
  // What shoppers can narrow the shop by (24 December 2026): it fills itself from the products.
  { id: "filters", label: "Filters", icon: ListFilter },
  // What shoppers pay in US dollars, euros or pounds (countries/CountriesPage.tsx).
  { id: "countries", label: "Prices by country", icon: Globe },
  { id: "launches", label: "Launches", icon: CalendarClock },
  { id: "discounts", label: "Discounts", icon: BadgePercent },
  { id: "giftCards", label: "Gift cards", icon: Gift },
  { id: "newsletter", label: "Newsletter", icon: Newspaper },
  { id: "tellFriend", label: "Tell a friend", icon: UserRoundPlus },
  { id: "bringBack", label: "Bring people back", icon: UserRoundCheck },
  // One page for the link in an Instagram or TikTok bio (LinkPageEditor.tsx). It shares its tab with Campaign links.
  { id: "linkPage", label: "Links", icon: Link2 },
  // A short address and QR code for each poster, parcel card or post, and what it sold (CampaignLinks.tsx).
  { id: "campaignLinks", label: "Campaign links", icon: QrCode },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "messages", label: "Messages", icon: Inbox },
  // Bookings (beta): times customers book with the shop (Bookings.tsx); hidden until the platform turns it on.
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  // Take a payment at the desk (Services plan, phase 3; TakePayment.tsx): shown with Bookings.
  { id: "takePayment", label: "Take a payment", icon: HandCoins },
  // Events and tickets (beta, ways to sell): Events.tsx; hidden until the platform and the owner switch Events on.
  { id: "events", label: "Events", icon: Ticket },
  // Classes (beta, ways to sell): Classes.tsx, the timetable over the Bookings engine; hidden until both switches are on.
  { id: "classes", label: "Classes", icon: GraduationCap },
  // Donations & tips (beta, ways to sell): Giving.tsx, gifts from the Support page; hidden until both switches are on.
  { id: "giving", label: "Donations", icon: HeartHandshake },
  // Memberships & subscriptions (beta, ways to sell): Members.tsx, plans and members; hidden until both switches are on.
  { id: "memberships", label: "Members", icon: BadgeCheck },
  // Rentals (beta, ways to sell): Rentals.tsx, things rented by the hour or the day; hidden until both switches are on.
  { id: "rentals", label: "Rentals", icon: KeyRound },
  // Every place products can sell besides the website, each with its own page (channels/places.ts).
  // Ads in the owner's own ad accounts (Ads.tsx); hidden until the platform has a place that takes them (ads/adsOn.ts).
  { id: "ads", label: "Ads", icon: Target },
  { id: "channels", label: "Channels", icon: Share2 },
  // Posting a product to the connected accounts, now or later (plan 27.6), next to Discounts like Shopify's Marketing.
  { id: "socialPosts", label: "Social posts", icon: Send },
  // SEO (called Search until 29 December 2026; SearchPage.tsx): how ready the pages are for Google, filling in the
  // missing text, and whether AI tools may read the shop.
  { id: "searchCheck", label: "SEO", icon: SearchCheck },
  // Design (redesign, 11 November 2026): where the look stands and the pages, with Open Studio (DesignHome.tsx).
  { id: "design", label: "Design", icon: Palette },
  // The website in other languages (languages/LanguagesPage.tsx).
  { id: "languages", label: "Languages", icon: Languages },
  { id: "settings", label: "Settings", icon: Settings, children: [
    { id: "general", label: "Your shop", icon: SlidersHorizontal },
    { id: "shipping", label: "Shipping", icon: Truck },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "taxes", label: "Sales tax", icon: Receipt },
    // What customers can do and see in their account, and whether they can have one (CustomerAccounts.tsx).
    { id: "accounts", label: "Customer accounts", icon: CircleUserRound },
    { id: "questions", label: "Checkout questions", icon: MessageCircleQuestion },
    { id: "rules", label: "Rules", icon: Workflow },
    { id: "designer", label: "Designer", icon: Palette },
    // One email page: templates, shop alerts, Gmail sending, sender details and recent deliveries.
    { id: "notifications", label: "Emails", icon: Mail },
    // Every Google service in one place, with one sign-in (GoogleSettings.tsx); hidden on a shop not run by Colophon.
    { id: "google", label: "Google", icon: Plug },
    // What installed apps changed, and why a change was refused (AppsSettings.tsx); hidden on a shop not run by Colophon.
    { id: "apps", label: "Apps", icon: Blocks },
    { id: "data", label: "Your data", icon: Database },
    // Everything from an old shop in one place (MoveShopPage.tsx).
    { id: "move", label: "Move your shop", icon: ArrowDownToLine },
    { id: "team", label: "Team", icon: UserPlus },
    // Two-step sign-in with an authenticator app, for whoever is signed in (22.6).
    { id: "security", label: "Security", icon: ShieldCheck },
    // The shop's plan on the platform (plan 6.6), managed here since 22.3: compare and change plans, how you pay, cancel.
    // Bills, saved cards, billing details and paying a declined bill (22.3) sit on the same page since the simpler admin
    // (change 7); the old Billing address (`#settings/billing`) opens it.
    { id: "plan", label: "Plan & billing", icon: Wallet },
    // This shop invites another onto Colophon (ReferShop.tsx, 24 December 2026); hidden on a shop not run by Colophon.
    { id: "refer", label: "Refer a shop", icon: HeartHandshake },
    // Close your shop (18 November 2026, Julian: "where do i even close the shop?"): its own page, last in Settings.
    { id: "close", label: "Close shop", icon: DoorClosed },
  ] },
];

/** Sidebar id of a Settings page shown as its own top-level item: `settings/<page>`. */
export const SETTINGS_ITEM_PREFIX = "settings/";

/**
 * The admin menu (plan 1.27): five items. Each opens its first page; the item holding the page you are on lists its
 * other pages under it. NAV keeps every page (titles, admin search and routes read it); this only groups them.
 * A page's id here is its module id, or `settings/<page>` for a Settings page.
 */
export type Menu = {
  label: string; icon: NavEntry["icon"]; pages: string[];
  /** Names this menu gives its pages, where they differ from the page's own (v3: Inventory › Overview, Count). */
  labels?: Record<string, string>;
  /** Pages in headed groups: the item's pages show as a left column under these headings (phones: pills). */
  sections?: { label: string; pages: string[] }[];
  /** The same groups in the row of tabs, each under its heading, so the page keeps its full width (Marketing). */
  row?: { label: string; pages: string[] }[];
}[];
// Every Settings page, in NAV's order. Both menus' Settings read it, so a page added to Settings (Billing, say) shows
// in the combined admin too. Design has its own menu item ("Design", or "Online store" in the combined admin).
const SETTINGS_PAGES = (NAV.find((n) => n.id === "settings")?.children || []).map((c) => SETTINGS_ITEM_PREFIX + c.id).filter((id) => id !== SETTINGS_ITEM_PREFIX + "designer");
export const MENU: Menu = [
  // Analytics sits under Home here, so the shop-only menu keeps its five items (plan 1.27).
  { label: "Home", icon: LayoutDashboard, pages: ["overview", "analytics"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Orders", icon: ShoppingCart, pages: [
    "orders",
    "repeats",
    "bookings",
    "takePayment",
    "events",
    "classes",
    "giving",
    "memberships",
    "rentals",
    "customers",
    "trade",
    "points",
    "shopCard",
    "discounts",
    "giftCards",
    "newsletter",
    "tellFriend",
    "bringBack",
    "linkPage",
    "campaignLinks",
    "socialPosts",
    "searchCheck",
    "messages",
  ] },
  // Channels sit with the products: where each one is listed (Studio opens full screen, so not under Design).
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "inventory",
    "reviews",
    "channels",
    "ads",
  ] },
  { label: "Design", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: SETTINGS_PAGES },
];

const S = (id: string) => STOCKROOM_ITEM_PREFIX + id;

/**
 * The combined admin's menu (shop + stockroom plan, admin/combined.ts; design in docs/combined-admin.md), in two sides
 * (Julian, 10 November 2026): running the website, and the stockroom (stock, sales off the website, money). A switch
 * at the top of the rail picks the side; the rail shows only that side's items. Home stays on the website side and
 * shows both (stockroom to-dos, the fair today).
 */
export type AdminSide = "website" | "stockroom";
/** Marketing's pages by what the owner wants to do. A page this shop hides just drops out of its group. */
const MARKETING_SECTIONS = [
  { label: "Offers", pages: ["discounts", "giftCards", "tellFriend"] },
  { label: "Write to people", pages: ["newsletter", "bringBack", "socialPosts"] },
  { label: "Get found", pages: ["searchCheck", "linkPage", "campaignLinks", "channels", "ads"] },
];
const MARKETING = { label: "Marketing", icon: Megaphone, pages: MARKETING_SECTIONS.flatMap((g) => g.pages), row: MARKETING_SECTIONS };
export const WEBSITE_SIDE: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  // The v3 mockups (Julian, 11 November 2026): Messages is its own item; Customers is top-level. All sales moved to
  // Stockroom › Sales (calmer admin, choice B), so there is one list of every sale.
  { label: "Orders", icon: ShoppingCart, pages: ["orders", "repeats"] },
  { label: "Messages", icon: Inbox, pages: ["messages"] },
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "reviews",
  ] },
  { label: "Customers", icon: Users, pages: ["customers", "trade", "points", "shopCard"] },
  // Simpler admin, change 6 (after Books, so a phone's first four pills stay Home, Orders, Messages, Books): every way to sell beyond products sits under one item, a pill for each one switched on.
  { label: "Ways to sell", icon: Shapes, pages: [
    "bookings",
    "takePayment",
    "events",
    "classes",
    "giving",
    "memberships",
    "rentals",
  ] },
  // v4 (12 Nov 2026): Marketing sits above Analytics.
  MARKETING,
  { label: "Analytics", icon: ChartLine, pages: ["analytics"] },
  { label: "Online store", icon: Palette, pages: ["design", "languages"] },
  // QuickBooks moved to the stockroom's Bookkeeping (v3).
  // v4: the stockroom's Google Sheet is Settings › Google's "Sales spreadsheet", listed beside Google.
  { label: "Settings", icon: Settings, pages: [...SETTINGS_PAGES, S("sheets"), S("backups")],
    labels: { [S("sheets")]: "Sales spreadsheet" } },
];
/**
 * The stockroom side (v3 mockups). The Till, QR codes and the fair shortcuts live in Fair mode (FAIR_MENU), not here.
 * The stockroom's To-do lives on Home and still opens from its links, so it is kept in STOCKROOM_PAGES.
 */
/** Tax & Bookkeeping's tabs (plan, 5 December 2026). Shares hides (Dashboard's hiddenPages) unless the shop has book tools or sells other people's work. */
const TAX_AND_BOOKS_LABELS = { [S("books")]: "Overview", [S("reconcile")]: "Money in and out", [S("expenses")]: "Expenses and receipts", [S("taxcenter")]: "Tax centre", [S("artists")]: "Shares and royalties", [S("bkreports")]: "Reports" };
const TAX_AND_BOOKS = { label: "Tax & Bookkeeping", icon: PiggyBank, pages: [S("books"), S("reconcile"), S("expenses"), S("taxcenter"), S("artists"), S("bkreports")], labels: TAX_AND_BOOKS_LABELS };
export const STOCKROOM_SIDE: Menu = [
  { label: "Inventory", icon: Boxes, pages: [S("dashboard"), "inventory", REORDER_TAB], labels: { [S("dashboard")]: "Stock and sales", inventory: "Count" } },
  // Calmer admin (4 December 2026): plain tabs, like every other page (the Record / After the sale side menu is gone).
  // Buyers in person live in Customers now (calmer admin, choice C); #stockroom/customers opens Customers.
  // One All sales page (choice B): every sale, website and in person, with a Where menu. A stockroom sale opens the
  // stockroom's own record (S("history"), off the menu) to be changed or voided.
  { label: "Sales", icon: Receipt, pages: [SALES_TAB, S("manual"), S("shipping")] },
  // v4: Consignment is called Stockists.
  { label: "Stockists", icon: Store, pages: [S("consignment")], labels: { [S("consignment")]: "Stockists" } },
  { label: "Invoices", icon: FileText, pages: [S("invoices"), S("quotes"), S("recurring")],
    labels: { [S("invoices")]: "Invoices", [S("quotes")]: "Quotes", [S("recurring")]: "Repeating" } },
  // Tax centre + Bookkeeping mockup (12 November 2026): the Tax centre is one page; Bookkeeping is five tabs under one
  // title. Payments and Insights left the menu (not in the mockup); their pages still open from links.
  // Tax & Bookkeeping (Julian's plan, 5 December 2026): one item, six tabs. Receipts and Bills to pay live inside
  // Expenses and receipts now (their old addresses open it, combined.ts MOVED); every download is on Reports.
  TAX_AND_BOOKS,
];
/** Fair mode (v3): the rail an in-person sale needs, and nothing else. Not part of either side's menu. */
export const FAIR_MENU: Menu = [
  { label: "Till", icon: Store, pages: [S("pos")] },
  { label: "Record a sale", icon: Receipt, pages: [S("manual")] },
  { label: "QR codes", icon: Share2, pages: [S("qrcodes")] },
  { label: "Today's sales", icon: Calculator, pages: [S("history")] },
  { label: "Stock check", icon: Boxes, pages: [S("dashboard")] },
];
/**
 * Settings pages in groups (redesign): the Settings page lists them in a left column under these headings. A page
 * missing here (one added later) is listed under the last group, so nothing goes missing.
 */
export const SETTINGS_SECTIONS: { label: string; pages: string[] }[] = [
  { label: "Shop", pages: ["general", "team", "plan", "refer"] },
  { label: "Selling", pages: ["payments", "shipping", "taxes", "questions", "accounts"] },
  { label: "Runs by itself", pages: ["notifications", "rules"] },
  { label: "Connections", pages: ["google", "apps"] },
  { label: "Data and safety", pages: ["move", "data", "security", "close"] },
].map((g) => ({ ...g, pages: g.pages.flatMap((id) => id === "google" ? [SETTINGS_ITEM_PREFIX + id, S("sheets")] : id === "data" ? [SETTINGS_ITEM_PREFIX + id, S("backups")] : [SETTINGS_ITEM_PREFIX + id]) }));

/** Settings pages grouped by SETTINGS_SECTIONS, keeping only the given pages (and adding any unlisted ones at the end). */
/** Settings › Shipping's sections: tabs on the page on a phone, links under Shipping in the settings column on a laptop. */
export const SHIPPING_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "profiles", label: "Profiles" },
  { id: "carrier", label: "Carrier & labels" },
  { id: "local", label: "Pickup & local delivery" },
  { id: "returns", label: "Returns" },
] as const;

export function settingsSections(pages: { id: string; label: string; badge?: number }[]) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const listed = new Set(SETTINGS_SECTIONS.flatMap((g) => g.pages));
  const groups = SETTINGS_SECTIONS.map((g) => ({ label: g.label, pages: g.pages.flatMap((id) => byId.get(id) ?? []) }));
  const rest = pages.filter((p) => !listed.has(p.id));
  if (rest.length) groups[groups.length - 1].pages.push(...rest);
  return groups.filter((g) => g.pages.length);
}

/** Both sides as one list: what search, routes and "which item holds this page" read. */
export const COMBINED_MENU: Menu = [...WEBSITE_SIDE, ...STOCKROOM_SIDE];

// A services shop (a salon, a studio, a tutor; Julian, 14 November 2026) sells time, not things, so its menu is built
// around the calendar and its clients. Products, stock, shipping, stockists and the fair till are left out; the pages
// themselves stay in the admin, and Settings › What you sell › "Sell products too" brings the full menu back.
// Calendar is Bookings (its Services and Hours tabs are inside); Clients is Customers; Sales lists what was paid for
// on the website (gift cards, and products where the shop sells them).
const SERVICES_SETTINGS = SETTINGS_PAGES.filter((id) => id !== SETTINGS_ITEM_PREFIX + "shipping");
export const SERVICES_WEBSITE_SIDE: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings"] },
  { label: "Take a payment", icon: HandCoins, pages: ["takePayment"] },
  // Simpler admin, change 6: every way to sell beyond products sits under one item, a pill for each one switched on.
  { label: "Ways to sell", icon: Shapes, pages: ["events", "classes", "giving", "memberships", "rentals"] },
  { label: "Clients", icon: Users, pages: ["customers"] },
  { label: "Messages", icon: Inbox, pages: ["messages"] },
  { label: "Sales", icon: Receipt, pages: ["orders", "repeats", SALES_TAB], labels: { orders: "Website sales" } },
  { label: "Marketing", icon: Megaphone, pages: ["discounts", "giftCards", "linkPage", "socialPosts", "searchCheck"] },
  { label: "Analytics", icon: ChartLine, pages: ["analytics"] },
  { label: "Online store", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: [...SERVICES_SETTINGS, S("sheets"), S("backups")], labels: { [S("sheets")]: "Sales spreadsheet" } },
];
/** A services shop's second side is its money: invoices, tax and bookkeeping (the stockroom's money pages). */
export const SERVICES_MONEY_SIDE: Menu = [
  { label: "Invoices", icon: FileText, pages: [S("invoices"), S("quotes"), S("recurring")],
    labels: { [S("invoices")]: "Invoices", [S("quotes")]: "Quotes", [S("recurring")]: "Repeating" } },
  TAX_AND_BOOKS,
];
/** The shop-only admin (no stockroom) for a services shop: the same idea in five items. */
export const SERVICES_MENU: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview", "analytics"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings"] },
  { label: "Take a payment", icon: HandCoins, pages: ["takePayment"] },
  // Simpler admin, change 6: every way to sell beyond products sits under one item, a pill for each one switched on.
  { label: "Ways to sell", icon: Shapes, pages: ["events", "classes", "giving", "memberships", "rentals"] },
  { label: "Clients", icon: Users, pages: ["customers", "messages"] },
  { label: "Sales", icon: Receipt, pages: [
    "orders",
    "repeats",
    "discounts",
    "giftCards",
    "linkPage",
    "socialPosts",
    "searchCheck",
  ], labels: { orders: "Website sales" } },
  { label: "Design", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: SERVICES_SETTINGS },
];
/**
 * A shop that does both (shop types plan, part 2, 26 November 2026): products and bookings in one admin. Its answer to
 * "What do most customers come for?" (servicesSetup.ts `leadSideOf`) decides which leads the menu: Calendar before
 * Orders for a shop people mostly book with, Orders and Products first for one they mostly buy from. Every page of both
 * menus is there, shipping included; the stockroom side keeps stock, stockists and the money pages.
 */
const WAYS_ONLY = ["events", "classes", "giving", "memberships", "rentals"];
export const BOTH_BY_BOOKINGS_SIDE: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings", "takePayment"] },
  { label: "Clients", icon: Users, pages: ["customers", "trade", "points", "shopCard"] },
  { label: "Messages", icon: Inbox, pages: ["messages"] },
  { label: "Orders", icon: ShoppingCart, pages: ["orders", "repeats"] },
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "reviews",
  ] },
  { label: "Ways to sell", icon: Shapes, pages: WAYS_ONLY },
  MARKETING,
  { label: "Analytics", icon: ChartLine, pages: ["analytics"] },
  { label: "Online store", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: [...SETTINGS_PAGES, S("sheets"), S("backups")], labels: { [S("sheets")]: "Sales spreadsheet" } },
];
export const BOTH_BY_PRODUCTS_SIDE: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Orders", icon: ShoppingCart, pages: ["orders", "repeats"] },
  { label: "Messages", icon: Inbox, pages: ["messages"] },
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "reviews",
  ] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings", "takePayment"] },
  { label: "Customers", icon: Users, pages: ["customers", "trade", "points", "shopCard"] },
  { label: "Ways to sell", icon: Shapes, pages: WAYS_ONLY },
  MARKETING,
  { label: "Analytics", icon: ChartLine, pages: ["analytics"] },
  { label: "Online store", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: [...SETTINGS_PAGES, S("sheets"), S("backups")], labels: { [S("sheets")]: "Sales spreadsheet" } },
];
/** The shop-only admin (no stockroom) for a shop doing both: the five items with Calendar beside Orders. */
const ORDERS_WITHOUT_BOOKINGS = ["orders", "repeats", "events", "classes", "giving", "memberships", "rentals", "customers", "trade", "points", "shopCard", "discounts", "giftCards", "newsletter", "tellFriend", "bringBack", "linkPage", "campaignLinks", "socialPosts", "searchCheck", "messages"];
export const BOTH_BY_BOOKINGS_MENU: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview", "analytics"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings", "takePayment"] },
  { label: "Orders", icon: ShoppingCart, pages: ORDERS_WITHOUT_BOOKINGS },
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "inventory",
    "reviews",
    "channels",
    "ads",
  ] },
  { label: "Design", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: SETTINGS_PAGES },
];
export const BOTH_BY_PRODUCTS_MENU: Menu = [
  { label: "Home", icon: LayoutDashboard, pages: ["overview", "analytics"] },
  { label: "Helper", icon: HelperIcon, pages: ["helper"] },
  { label: "Orders", icon: ShoppingCart, pages: ORDERS_WITHOUT_BOOKINGS },
  { label: "Books", icon: BookOpen, pages: [
    "catalog",
    "collections",
    "filters",
    "countries",
    "launches",
    "inventory",
    "reviews",
    "channels",
    "ads",
  ] },
  { label: "Calendar", icon: CalendarDays, pages: ["bookings", "takePayment"] },
  { label: "Design", icon: Palette, pages: ["design", "languages"] },
  { label: "Settings", icon: Settings, pages: SETTINGS_PAGES },
];
export const BOTH_BY_BOOKINGS_COMBINED: Menu = [...BOTH_BY_BOOKINGS_SIDE, ...STOCKROOM_SIDE];
export const BOTH_BY_PRODUCTS_COMBINED: Menu = [...BOTH_BY_PRODUCTS_SIDE, ...STOCKROOM_SIDE];

/**
 * Which menu a shop gets (servicesSetup.ts `shopKindOf`, with the lead side for "both"): "services" for a services shop
 * that doesn't also sell products, "both" for one that does (led by `lead`), "shop" for every product shop.
 */
export type MenuKind = "shop" | "services" | "both";
export type MenuLead = "products" | "services";
export const SERVICES_COMBINED_MENU: Menu = [...SERVICES_WEBSITE_SIDE, ...SERVICES_MONEY_SIDE];
/** The whole menu for a kind: both sides in the combined admin, the five items otherwise. */
export const adminMenu = (combined: boolean, kind: MenuKind = "shop", lead: MenuLead = "services"): Menu =>
  kind === "services" ? (combined ? SERVICES_COMBINED_MENU : SERVICES_MENU)
    : kind === "both" ? (lead === "products" ? (combined ? BOTH_BY_PRODUCTS_COMBINED : BOTH_BY_PRODUCTS_MENU) : (combined ? BOTH_BY_BOOKINGS_COMBINED : BOTH_BY_BOOKINGS_MENU))
      : combined ? COMBINED_MENU : MENU;

/** The side a page belongs to. */
export function sideOf(page: string, kind: MenuKind = "shop", lead: MenuLead = "services"): AdminSide {
  // A stockroom page off the menu (To-do) still opens on the Stockroom side.
  // A stockroom page on a website menu item (the Sales spreadsheet in Settings, v4) opens on the website side.
  // The kind matters for All sales: a services shop keeps it on the website side (Sales), the others in the stockroom.
  if (WEBSITE_SIDE.some((g) => g.pages.includes(page)) || sideMenu("website", kind, lead).some((g) => g.pages.includes(page))) return "website";
  return page.startsWith(STOCKROOM_ITEM_PREFIX) || sideMenu("stockroom", kind, lead).some((g) => g.pages.includes(page)) ? "stockroom" : "website";
}
export const sideMenu = (side: AdminSide, kind: MenuKind = "shop", lead: MenuLead = "services"): Menu =>
  kind === "services" ? (side === "stockroom" ? SERVICES_MONEY_SIDE : SERVICES_WEBSITE_SIDE)
    : side === "stockroom" ? STOCKROOM_SIDE
      : kind === "both" ? (lead === "products" ? BOTH_BY_PRODUCTS_SIDE : BOTH_BY_BOOKINGS_SIDE) : WEBSITE_SIDE;

/** Every page with its menu id and label, in NAV order. */
export function navPages(nav: NavEntry[]): { id: string; label: string }[] {
  return nav.flatMap((entry) => entry.children
    ? entry.children.map((child) => ({ id: SETTINGS_ITEM_PREFIX + child.id, label: child.label }))
    : [{ id: entry.id, label: entry.label }]);
}

/** Pages still in beta: the menu shows a small "Beta" beside them (ways to sell, Julian, 14 November 2026). */
export const BETA_PAGES: ReadonlySet<string> = new Set(["events", "classes", "giving", "memberships", "rentals"]);
const betaTag = (id: string) => (BETA_PAGES.has(id) ? { tag: "Beta" } : {});

/** The menu items. An item's id is its first page; an item with more than one page lists them as children. */
export function sidebarItems(nav: NavEntry[], menu: Menu = MENU): NavEntry[] {
  const labels = new Map([...navPages(nav).map((p) => [p.id, p.label] as const), ...STOCKROOM_PAGES.map((p) => [S(p.id), p.label] as const), ...COMBINED_PAGES.map((p) => [p.id, p.label] as const)]);
  return menu.map((group) => ({
    id: group.pages[0], label: group.label, icon: group.icon,
    ...(group.pages.length > 1 ? { children: group.pages.map((id) => ({ id, label: group.labels?.[id] || labels.get(id) || id, ...betaTag(id) })) } : betaTag(group.pages[0])),
  }));
}

/** The menu without the pages this shop doesn't have on (an item keeps its other pages). */
export function withoutPages(items: NavEntry[], hidden: ReadonlySet<string>): NavEntry[] {
  if (!hidden.size) return items;
  return items.filter((item) => !hidden.has(item.id)).map((item) => (item.children ? { ...item, children: item.children.filter((c) => !hidden.has(c.id)) } : item));
}

/** The menu without the pages this shop doesn't have on: an item keeps its other pages, so "Ways to sell" opens on its
 * first page that is on, and an item with no page left goes (simpler admin, change 6). */
export function menuWithout(menu: Menu, hidden: ReadonlySet<string>): Menu {
  if (!hidden.size) return menu;
  return menu.map((g) => ({ ...g, pages: g.pages.filter((id) => !hidden.has(id)) })).filter((g) => g.pages.length);
}

/** An item's tabs in named groups, or null where they are one plain row. The item's id is its first page still showing. */
export function rowGroups(menu: Menu, itemId: string, pages: { id: string; label: string; badge?: number }[]) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const row = menu.find((g) => g.row && g.pages.includes(itemId))?.row;
  return row ? row.map((g) => ({ label: g.label, pages: g.pages.flatMap((id) => byId.get(id) ?? []) })).filter((g) => g.pages.length) : null;
}
/** A menu item's pages in its headed groups (Settings uses SETTINGS_SECTIONS), or null when it has none. */
export function itemSections(menu: Menu, itemId: string, pages: { id: string; label: string; badge?: number }[]) {
  if (itemId.startsWith(SETTINGS_ITEM_PREFIX)) return settingsSections(pages);
  const group = menu.find((g) => g.pages[0] === itemId);
  if (!group?.sections) return null;
  const byId = new Map(pages.map((p) => [p.id, p]));
  return group.sections.map((s) => ({ label: s.label, pages: s.pages.flatMap((id) => byId.get(id) ?? []) })).filter((s) => s.pages.length);
}

/** The menu item (its id) that holds a page. */
export function menuItemFor(page: string, menu: Menu = MENU): string {
  const holds = (id: string) => menu.find((group) => group.pages.includes(id))?.pages[0];
  return holds(page) ?? holds(OFF_MENU_HOME[page] ?? page) ?? page;
}
/** Pages that open from a link, not the menu (the Till, QR codes, a sale's own record): the item that lights up for them. */
const OFF_MENU_HOME: Record<string, string> = { [S("pos")]: SALES_TAB, [S("qrcodes")]: SALES_TAB, [S("history")]: SALES_TAB };

export const PAGE_COPY: Record<string, { title: string; description: string }> = {
  overview: { title: "Home", description: "What needs you today, and how sales are going." },
  helper: { title: "Helper", description: "Ask for anything. You say yes before it changes." },
  alerts: { title: "Alerts", description: "Things in your shop that need you, most urgent first." },
  help: { title: "Help", description: "Ask, be shown how, or write to a person." },
  analytics: { title: "Analytics", description: "What sells, who buys, and why it went up or down." },
  orders: { title: "Orders", description: "Every order: check the payment, pack it and ship it." },
  repeats: { title: "Repeat deliveries", description: "What goes out again and again, to whom, and when." },
  bookings: { title: "Bookings", description: "Times customers reserved with you, the services on offer, and your hours." },
  takePayment: { title: "Take a payment", description: "Take payment at the desk, on a card reader or with a code the client scans." },
  events: { title: "Events", description: "Readings, launches and workshops, their tickets, and who is coming." },
  classes: { title: "Classes", description: "Your weekly timetable, who is in each class, and the classes you run." },
  giving: { title: "Donations", description: "Gifts and tips from your Support page, who gave, and what you suggest." },
  memberships: { title: "Members", description: "Your membership plans, who is a member, and their next payment." },
  rentals: { title: "Rentals", description: "What you rent out, each unit's week, and who is picking up or bringing back." },
  customers: { title: "Customers", description: "Who buys from you, what they have spent, and who to win back." },
  trade: { title: "Trade accounts", description: "Shops that resell your products, what they pay, and what they owe." },
  shopCard: { title: "Shop card", description: "Your shop on their phone, ready at the counter." },
  points: { title: "Points", description: "Money off for customers who come back, and who is close to it." },
  countries: { title: "Prices by country", description: "What people pay in US dollars, euros or pounds." },
  languages: { title: "Languages", description: "Let people read your shop in Spanish, French or German." },
  inventory: { title: "Inventory", description: "What you have on the shelf, what is running low, and quick count fixes." },
  catalog: { title: "Books", description: "Add and edit your books, their prices and their stock." },
  discounts: { title: "Discounts", description: "Codes and offers that take money off, now or on dates you pick." },
  newsletter: { title: "Newsletter", description: "Write to people who asked for your news, now or later, and see what it sold." },
  tellFriend: { title: "Tell a friend", description: "Customers share a link, a friend saves, and the sharer earns a gift card." },
  bringBack: { title: "Bring people back", description: "Emails that go by themselves: about a cart left behind, and after an order." },
  linkPage: { title: "Link page", description: "One page for the link in your Instagram or TikTok bio." },
  campaignLinks: { title: "Campaign links", description: "One link or QR code for each poster, parcel or post, and what each one sold." },
  giftCards: { title: "Gift cards", description: "Every card people bought or you gave, and what's left on it." },
  launches: { title: "Launches", description: "People sign up for something new, and your best customers buy first." },
  filters: { title: "Filters", description: "What shoppers can narrow your shop by." },
  collections: { title: "Collections", description: "Extra groups of products, each with its own page on your website." },
  reviews: { title: "Reviews", description: "Check customer reviews before they show on your website." },
  ads: { title: "Ads", description: "Put your products in front of new people, and see what came back." },
  channels: { title: "Channels", description: "Every place your products can sell, in one list." },
  design: { title: "Online store", description: "How your website looks, and its pages." },
  socialPosts: { title: "Social posts", description: "Post your products to your connected accounts, now or at a time you pick." },
  searchCheck: { title: "SEO", description: "How people find you on Google, and what helps you rank higher." },
  messages: { title: "Messages", description: "Messages people send you from the contact form on your website." },
  settings: { title: "Settings", description: "Your shop's details, shipping, payments and emails." },
  shipping: { title: "Shipping", description: "Where you ship to and what it costs." },
  payments: { title: "Payments", description: "How customers pay you, and in which currency." },
  google: { title: "Google", description: "Analytics, Search Console, Shopping listings and your sales spreadsheet." },
  apps: { title: "Apps", description: "Apps that work with your shop, and what each can see." },
  data: { title: "Your data", description: "Backups, downloads, privacy requests and problems shoppers hit." },
  notifications: { title: "Emails", description: "The emails your shop sends, and who they come from." },
  security: { title: "Security", description: "Two-step sign-in, and who can get into your shop." },
  general: { title: "Your shop", description: "Your name, address, web address, policies and whether the shop is open." },
  rules: { title: "Rules", description: "When this happens, do that. Turn on the ones you want." },
  questions: { title: "Checkout questions", description: "What you ask while someone pays, like a delivery day." },
  accounts: { title: "Customer accounts", description: "What customers can do and see once they sign in." },
  taxes: { title: "Sales tax", description: "Turn tax on and get the right rates." },
  team: { title: "Team", description: "People who help run your shop, and what each can do." },
  plan: { title: "Plan & billing", description: "Your plan, your card, your bills and the next payment." },
  refer: { title: "Refer a shop", description: "Invite another shop, and you both save." },
  close: { title: "Close your shop", description: "Take everything with you, then close. You have 90 days to change your mind." },
  billing: { title: "Billing", description: "Your card, invoices and the next bill." },
};
