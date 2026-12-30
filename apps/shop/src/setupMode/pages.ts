// What setup mode shows (code plan 18.6): the real admin's menu, with the pages that work before a shop exists and
// every other page locked until the shop opens. Pure, so the menu and the locks are tested without a browser.
import { sellsBooks } from "../shared/shopSells";
import type { NavEntry } from "../app/admin/riso/components";
import { NAV, SETTINGS_ITEM_PREFIX, sideMenu, sideOf, sidebarItems, withoutPages, type AdminSide } from "../app/admin/riso/nav";
import { COMBINED_PAGES, STOCKROOM_ITEM_PREFIX, STOCKROOM_PAGES } from "../app/admin/combined";
import type { SetupPress } from "./door";

export const PLAN_PAGE = SETTINGS_ITEM_PREFIX + "plan";
export const GENERAL_PAGE = SETTINGS_ITEM_PREFIX + "general";
/** Design (the menu's Design item): in setup, the look gallery. The older `#settings/designer` address opens it too. */
export const DESIGN_PAGE = "design";
const OLD_DESIGN_PAGE = SETTINGS_ITEM_PREFIX + "designer";
/** Settings › Payments: in setup, one line saying cards go through the shop's own Stripe account. */
export const PAYMENTS_PAGE = SETTINGS_ITEM_PREFIX + "payments";
export const HELP_PAGE = "help";
export const HOME_PAGE = "overview";
/** Books (the catalog): in setup, the place to bring a product file over and see what it holds (18.7). */
export const IMPORT_PAGE = "catalog";

/** The pages that work in setup mode. Everything else in the menu opens "Opens with your shop". */
export const SETUP_PAGES: ReadonlySet<string> = new Set([HOME_PAGE, DESIGN_PAGE, GENERAL_PAGE, PLAN_PAGE, HELP_PAGE, IMPORT_PAGE, PAYMENTS_PAGE]);

export const setupLocked = (page: string): boolean => !SETUP_PAGES.has(page);

/**
 * The menu: exactly the admin's own (v4: the Website · Stockroom switch, each side's items; Plan sits under Settings, as
 * it does once the shop opens), so the admin a press meets in setup is the one it keeps. Help is in the rail's foot.
 * Pages the platform turns on shop by shop (Bookings, Events, Classes, Giving and Members, in beta) aren't promised before the shop exists,
 * and neither is the Helper, which only the platform turns on.
 */
const NOT_IN_SETUP: ReadonlySet<string> = new Set(["helper", "bookings", "events", "classes", "giving", "memberships", "ads"]);
export function setupMenu(side: AdminSide = "website", nav: NavEntry[] = NAV): NavEntry[] {
  return withoutPages(sidebarItems(nav, sideMenu(side)), NOT_IN_SETUP);
}

/** Both sides' items, for finding any page by its address or name. */
export const allSetupItems = (): NavEntry[] => [...setupMenu("website"), ...setupMenu("stockroom")];

/** The side a page is on (Help and every setup page are on the website's). */
export const setupSide = (page: string): AdminSide => (page === HELP_PAGE ? "website" : sideOf(page));

/** Pages that are not in the menu but can be opened (Help, from the sidebar's footer). */
const EXTRA_PAGES: Record<string, string> = { [HELP_PAGE]: "Help" };

/** The menu item that holds a page (a Settings page sits under Settings' first page). */
export function setupMenuItemFor(page: string, menu: NavEntry[] = allSetupItems()): string {
  if (EXTRA_PAGES[page]) return "";
  return menu.find((item) => item.id === page || item.children?.some((c) => c.id === page))?.id ?? page;
}

/** A page's name, for the locked page and the page title. */
export function setupPageLabel(page: string, menu: NavEntry[] = allSetupItems()): string {
  if (EXTRA_PAGES[page]) return EXTRA_PAGES[page];
  for (const item of menu) {
    if (item.id === page && !item.children) return item.label;
    const child = item.children?.find((c) => c.id === page);
    if (child) return child.label;
    if (item.id === page) return item.label;
  }
  return "This page";
}

/** One step of the setup guide. */
export interface GuideStep {
  id: string; title: string; done: boolean; page: string; action: string; locked?: boolean;
  /** A step a press may leave undone (nothing to bring over): counted only once it is done. */
  optional?: boolean;
  /** Its part of the guide (SETUP_GROUPS). */
  group?: SetupGroup;
}

/**
 * The guide's parts, in order (code plan 28.6): who you are, then the shop itself, then creating it. The shop's own guide
 * on Home carries on with Your shop, Ready to sell and Launch (app/admin/firstWeek.ts), so the two read as one journey.
 */
export type SetupGroup = "press" | "shop" | "create";
export const SETUP_GROUPS: ReadonlyArray<{ id: SetupGroup; title: string }> = Object.freeze([
  { id: "press", title: "Your brand" },
  { id: "shop", title: "Your shop" },
  { id: "create", title: "Create" },
]);

/** The guide's parts with their steps and how many are done (counted as guideProgress does); empty parts left out. */
export function setupGroups(steps: GuideStep[]) {
  return SETUP_GROUPS.map((g) => {
    const list = steps.filter((s) => s.group === g.id);
    const counted = list.filter((s) => !s.locked);
    return { ...g, steps: list, done: counted.filter((s) => s.done).length, total: counted.length };
  }).filter((g) => g.steps.length > 0);
}

/** The setup guide's steps from the press's record, in order. A stockroom-only press has no website look to pick. */
export function guideSteps(press: SetupPress): GuideStep[] {
  const website = press.plan !== "stockroom";
  // Written in book words; the guide shows them in the shop's own (sells.ts).
  const books: GuideStep = { id: "books", title: "Bring your books over from your old shop", done: !!press.stagedImport, page: IMPORT_PAGE, action: "Bring a file", optional: true };
  const look: GuideStep[] = website ? [{ id: "look", title: "Choose your website's look", done: !!press.look, page: DESIGN_PAGE, action: "Choose a look" }] : [];
  // A press that may be moving brings its books before picking a look, so the look previews can show them (23.0);
  // one starting fresh has it last, as an optional step.
  const fresh = movingAnswer(press) === "fresh";
  const steps: GuideStep[] = [
    { id: "plan", title: "Pick what you want to set up", done: !!press.plan, page: PLAN_PAGE, action: "Choose" },
    { id: "details", title: "Tell us about your press", done: !!(press.pressName && press.sells && press.country), page: GENERAL_PAGE, action: "Add details" },
    ...(fresh ? [...look, books] : [books, ...look]),
    // Your web address: bring a domain, buy one, or keep the free address for now. Answered is done; a press gone to
    // buy one is done once it comes back with the domain. Optional: the free address always works.
    ...(website ? [{ id: "domain", title: "Choose your web address", done: press.domainChoice === "free" || (press.domainChoice === "own" && !!press.domain),
      page: GENERAL_PAGE, action: "Choose", optional: true }] : []),
    // "Create", not "open": the shop is made private, and the press opens it to shoppers from its own admin later.
    { id: "open", title: "Create your shop", done: press.status === "opening" || press.status === "open", page: PLAN_PAGE, action: "Create my shop" },
  ];
  return steps.map((s) => ({ ...s, group: s.id === "plan" || s.id === "details" ? "press" : s.id === "open" ? "create" : "shop" }));
}

/**
 * Home's "Selling somewhere already?" card (23.0): shown above the setup guide while the press is in setup, has kept no
 * product file and hasn't said it is starting fresh.
 */
export const showMoveIn = (press: SetupPress): boolean => press.status === "setup" && !press.stagedImport && movingAnswer(press) !== "fresh";

/**
 * Whether the press is bringing a shop over: its own answer on Home's card first, else what it said at the front door's
 * "Where do you sell today?" (another online shop or a spreadsheet: yes; nowhere yet: fresh; fairs, shops or skipped: "").
 */
export function movingAnswer(press: Pick<SetupPress, "moving" | "sellingToday">): "" | "yes" | "fresh" {
  if (press.moving) return press.moving;
  if (press.sellingToday === "online" || press.sellingToday === "spreadsheet") return "yes";
  return press.sellingToday === "starting" ? "fresh" : "";
}

/**
 * The step to do next: the first one not done that isn't optional, else the first one not done at all. A press bringing
 * its shop over (`moving: "yes"`, 23.0) is pointed at its books too, since they come before the look for it.
 */
export function nextGuideStep(steps: GuideStep[], press?: Pick<SetupPress, "moving" | "sellingToday">): GuideStep | null {
  const open = steps.filter((s) => !s.done && !s.locked);
  if (press && movingAnswer(press) === "yes") return open[0] ?? null;
  return open.find((s) => !s.optional) ?? open[0] ?? null;
}

/** Everything the shop needs is in place: only Create your shop (and any optional step) is left. */
export const readyToCreate = (steps: GuideStep[]): boolean =>
  steps.every((s) => s.done || s.optional || s.id === "open") && !steps.find((s) => s.id === "open")?.done;

/**
 * "2 of 6 done": every step the guide shows (optional ones too), so the count matches the rows a press sees. Steps
 * that only come with the shop (locked) aren't counted.
 */
export function guideProgress(steps: GuideStep[]): { done: number; total: number } {
  const counted = steps.filter((s) => !s.locked);
  return { done: counted.filter((s) => s.done).length, total: counted.length };
}

/**
 * The page in the address (`#settings/general`): Home for an empty address, and null for an address that names no
 * page (the skip link's `#rp-main`, say), so the page on screen stays put.
 */
export function pageFromHash(hash: string, menu: NavEntry[] = allSetupItems()): string | null {
  let page: string;
  try { page = decodeURIComponent(hash.replace(/^#/, "").split("?")[0]); } catch { return null; }
  if (!page) return HOME_PAGE;
  if (page === OLD_DESIGN_PAGE) return DESIGN_PAGE;
  const known = !!EXTRA_PAGES[page] || menu.some((item) => item.id === page || item.children?.some((c) => c.id === page));
  return known ? page : null;
}

/** The help centre's address for this shop: a shop that doesn't sell books gets the answers in its own words (`?sells=`). */
export function helpFor(helpUrl: string, sells?: string | null): string {
  if (!sells || sellsBooks(sells)) return helpUrl;
  return `${helpUrl}${helpUrl.includes("?") ? "&" : "?"}sells=${encodeURIComponent(sells)}`;
}

/**
 * The help answer behind each setup guide step (help/articles.js ids), opened in place from the step as "How this works".
 * The plan step has none (its prices and trial are on Settings › Plan itself), nor has Tell us about your press: the
 * help centre's Your press answer is the open shop's contact details, not setup's three questions.
 */
export const STEP_HELP: Readonly<Record<string, string>> = Object.freeze({
  books: "bring-books",
  look: "look",
  domain: "own-address",
  open: "open-shop",
});

/** The help answers a press in setup asks about most, for Home and the Help page (help/articles.js ids). */
export const SETUP_QUESTIONS: ReadonlyArray<{ id: string; question: string }> = Object.freeze([
  { id: "what-you-sell", question: "Can I change what my shop sells later?" },
  { id: "bring-books", question: "How do I bring my books over from my old shop?" },
  { id: "look", question: "How do I change how my shop looks?" },
  { id: "own-address", question: "Can my shop use my own web address?" },
  { id: "open-shop", question: "How do I open my shop to shoppers?" },
  { id: "trial-ends", question: "What happens when my free trial ends?" },
]);

/**
 * What each page that waits for the shop will do, so a locked page says why it's worth having, not only that it's
 * locked. Written in book words (the page shows the shop's own). Every locked menu page has a line (pages.test.ts).
 */
const LOCKED_LINES: Readonly<Record<string, string>> = Object.freeze({
  orders: "Every order in one list: who bought what, what's paid, and what's left to pack and send.",
  repeats: "Things people have sent every few weeks, and what to pack this week.",
  customers: "Everyone who buys from you, what they bought and who comes back.",
  trade: "Shops that resell your products, at prices you set.",
  shopCard: "A card customers keep on their phone, for you to scan at the counter.",
  points: "Money off for customers who come back, and a birthday treat.",
  countries: "What people pay in other countries: US dollars, euros, pounds and more.",
  languages: "Your shop to read in Spanish, French or German.",
  discounts: "Discount codes and sales, set to start and end when you choose.",
  giftCards: "Gift cards shoppers buy from your website, and ones you give away.",
  messages: "Messages people send you from your website's contact form.",
  inventory: "How many copies you have of each book, with a warning before one runs out.",
  collections: "Extra groups of your products, like Staff picks, each with its own page.",
  filters: "What shoppers can narrow your shop by, like size, colour or price.",
  launches: "People sign up for something new before it's out, and hear the moment it's on sale.",
  reviews: "Reviews from your readers, checked by you before they show on your website.",
  channels: "Show your products on Google, Facebook, Instagram, TikTok, Pinterest and more.",
  newsletter: "Write to people who asked for your news, now or later, and see what it sold.",
  tellFriend: "Customers share a link: their friend saves, and they earn a gift card.",
  linkPage: "One page for the link in your Instagram or TikTok bio.",
  campaignLinks: "A link or QR code for each poster, parcel card or post, and what each one sold.",
  bringBack: "Say hello after a first order, and write once to people you have not seen for a while.",
  socialPosts: "Post your books to your social accounts, now or later.",
  searchCheck: "See what Google and AI tools find on your website, and fill in what's missing.",
  analytics: "See who visits your shop, where they come from and what they look at.",
  [SETTINGS_ITEM_PREFIX + "shipping"]: "What you charge to send a parcel, by country or by weight, and pickup if you offer it.",
  [SETTINGS_ITEM_PREFIX + "taxes"]: "The sales tax your shop adds at checkout, worked out from where your shoppers are.",
  [SETTINGS_ITEM_PREFIX + "notifications"]: "The emails your shoppers get: order received, shipped, and the words in each.",
  [SETTINGS_ITEM_PREFIX + "team"]: "Invite someone to help run your shop, with only the pages they need.",
  [SETTINGS_ITEM_PREFIX + "google"]: "Show up on Google search, Shopping and Maps with one sign-in. It's a step in your shop's setup guide.",
  [SETTINGS_ITEM_PREFIX + "apps"]: "What the apps you add change in your shop, after your shop's own checks.",
  [SETTINGS_ITEM_PREFIX + "security"]: "Two-step sign-in and who has signed in to your shop.",
  [SETTINGS_ITEM_PREFIX + "data"]: "Back up and download your shop, answer privacy requests and see problems shoppers hit.",
  [SETTINGS_ITEM_PREFIX + "move"]: "Bring your products, customers, orders, codes and posts over from an old shop.",
  [SETTINGS_ITEM_PREFIX + "questions"]: "Ask for a delivery day, a name to engrave or how to wrap it while someone pays.",
  [SETTINGS_ITEM_PREFIX + "rules"]: "Let the shop do small jobs by itself, like marking a big order or hiding what sold out.",
  [SETTINGS_ITEM_PREFIX + "accounts"]: "Choose what customers can do and see once they sign in.",
  [SETTINGS_ITEM_PREFIX + "refer"]: "Invite another shop with your own link, and you both get a free month.",
  [SETTINGS_ITEM_PREFIX + "close"]: "Download everything, then close your shop. You have 90 days to change your mind.",
  [SETTINGS_ITEM_PREFIX + "bookkeeping"]: "Your sales and fees, ready for your accountant.",
  [SETTINGS_ITEM_PREFIX + "billing"]: "Your bills for your plan, and the card they're paid with.",
});

/** The line for a locked page: what it will do, or a plain line for a page without one. */
export const lockedPageLine = (page: string): string => LOCKED_LINES[page]
  ?? [...COMBINED_PAGES, ...STOCKROOM_PAGES.map((p) => ({ ...p, id: STOCKROOM_ITEM_PREFIX + p.id }))].find((p) => p.id === page)?.description ?? "";
