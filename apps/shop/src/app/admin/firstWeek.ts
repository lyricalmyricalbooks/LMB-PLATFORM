// The setup guide (one setup path plan, 8 December 2026, https://claude.ai/artifact/XFPCWvHbGGZhDHHkfWjf2o; laid out like
// Shopify's setup guide at Julian's ask). The one list of setup steps every screen reads: Home's Setup guide card, the top
// bar's Open button count, the trial emails (`progress`) and the help answers. Before the shop opens:
//   Get ready to sell   the needed tasks: products and/or services, get paid, delivery and/or booking hours, taxes, policies
//   Optional            make your website yours, your own web address, a practice order
//   Open your shop      once every needed task is done
// After it opens the same card becomes Grow your shop (`growSteps`): tell people, your first order sent, Google, your own
// address, more products or services. Steps tick themselves from what the shop really holds; only optional steps can be
// skipped. A shop that sells both gets both sets, in the order of the side it leads with, nothing asked twice.
// Setup writes the sign-up answers once, in `firstWeek/start`; a shop that has no such document never shows the guide.
// Pure: the card hands in what the Overview already read (books, orders, settings, launch checks).

import { ownDomain } from "./overview/publicAddress";
import type { ReadinessItem } from "./launchReadiness";
import type { BringMarker } from "./bringShop";
import type { ShippingMarker } from "./shippingStage";
import type { FinalCheckMarker } from "./finalCheckStage";
import type { GoogleMarker } from "./googleStage";
import type { PaymentsMarker } from "./paymentsStage";
import { currentSells, firstProductWords } from "./sells";
import { wordsFor } from "../../shared/shopSells";
import { bookable, hasHours, leadSideOf, shopKindOf, type BookingsFacts } from "./servicesSetup";
import { queueOf } from "./fulfillment";
import { AGREE_TERMS_TAB, TERMS_CHECK } from "./termsIds";
import { isRealPaidOrder } from "./overview/overviewInsights";

/** The sign-up answers (signup/form.js QUESTION.options). Anything else, or none, gets the general order. */
export type SellingToday = "starting" | "fairs" | "online" | "shops" | "spreadsheet" | "other";
export const SELLING_TODAY: readonly SellingToday[] = ["starting", "fairs", "online", "shops", "spreadsheet", "other"];

/** What the welcome (Choose your look, plan 6.3) recorded once it was done. */
export interface WelcomeDone {
  /** The theme applied (THEME_LIBRARY id). */
  theme: string;
  at: string;
  /** The admin look chosen beside the shop theme (riso/adminLook.ts ids); absent on older records. */
  adminLook?: string;
  /** The colour version picked with it, when it isn't the starter's first. */
  style?: string;
  /** True when the owner pressed Skip, which takes the first suggestion. */
  skipped?: boolean;
}

export interface FirstWeekDoc {
  sellingToday?: string | null;
  /** "What do you sell?" from sign-up (plans 6.2 and 10.1, sells.ts SELLS); null when skipped. */
  publishes?: string | null;
  /** What the shop sells now, chosen in Settings; reads before `publishes` (sells.ts `currentSells`). */
  sells?: string | null;
  /** A services shop that also sells a few products (Settings › What you sell): it keeps the Products and stock pages. */
  sellsProducts?: boolean;
  /** A shop with no book tools that sells other people's work for a share (Settings › What you sell): it keeps the Shares tab. */
  sellsMakers?: boolean;
  /** Which side a shop selling both leads with ("What do most customers come for?"; servicesSetup.ts `leadSideOf`). */
  leadSide?: "products" | "services";
  /** The owner's own words when what they sell or what people book isn't in the list (offerStage.ts `otherWords`). */
  otherSells?: string;
  otherService?: string;
  /** The last change of type, so Switch back can undo it for 30 days (shopTypeChange.ts). */
  typeChange?: import("./shopTypeChange").TypeChange;
  /** Get started's What you offer, answered (offerStage.ts). */
  offer?: import("./offerStage").OfferMarker;
  /** The ways to sell (beta) the owner asked for at sign-up ("Anything else you'll sell?"); never changed from the admin. */
  alsoSells?: string[];
  /** The kinds of things a product shop sells (product groups' ids): sign-up's "Pick all that fit", changed in Settings. */
  productGroups?: string[];
  /** Ways to sell (beta) the owner switched on in Settings (shared/waysToSell.ts): way id → on. */
  ways?: Partial<Record<import("../../shared/waysToSell").WayId, boolean>>;
  /** The country the press signed up from (two letters), for the shipping starter. */
  country?: string | null;
  plan?: string;
  /** Steps the owner ticked or skipped by hand, and moments the shop records (tell, firstOrder): id → when. */
  done?: Record<string, string>;
  /** Set when the owner dismisses the guide before opening (Grow your shop's own is `done.growHidden`). */
  hiddenAt?: string;
  /** Set once Get started's press details are saved (plan 17.2), before the look. */
  details?: { at: string };
  /** Set once Get started's bring-your-shop step is finished or skipped (plan 17.3), before the look. */
  bring?: BringMarker;
  /** Set once Get started's shipping and address step is finished or skipped (plan 17.11), after the look. */
  shipping?: ShippingMarker;
  /** Set once Get started's Google step is done, skipped or waiting for Google's approval (plan 17.9). */
  google?: GoogleMarker;
  /** Set once Get started's Get paid step is done or skipped (plan 17.10). Only for a press whose cards go through the platform. */
  payments?: PaymentsMarker;
  /** Set once Get started's final check is done and the shop opened from it (plan 17.13). */
  finalCheck?: FinalCheckMarker;
  /** Set once Choose your look is done (plan 6.3): it never shows again. */
  welcome?: WelcomeDone;
  /** The guide's progress as the admin last worked it out, read by the platform's trial emails (plan 6.10). */
  progress?: GuideProgress;
}

export interface GuideProgress {
  /** Every step of the guide, in order. */
  steps: StepId[];
  /** The ones done. */
  done: StepId[];
  at: string;
}

export type StepId =
  | "logo" | "look" | "add-books" | "bring-books" | "import-spreadsheet" | "shipping" | "taxes" | "payments" | "policies"
  | "address" | "practice" | "open" | "switch" | "google" | "channels" | "add-services" | "hours" | "booking-page"
  | "tell" | "first-order" | "more";

/** The guide's parts, in order: the needed tasks, the optional ones, opening, and (once open) growing. */
export type StepGroup = "ready" | "extra" | "launch" | "grow";
export const GROUPS: ReadonlyArray<{ id: StepGroup; title: string }> = Object.freeze([
  { id: "ready", title: "Get ready to sell" },
  { id: "extra", title: "Optional" },
  { id: "launch", title: "Open your shop" },
  { id: "grow", title: "Grow your shop" },
]);

export interface FirstWeekStep {
  id: StepId;
  title: string;
  why: string;
  /** Admin page the step's button opens (riso/nav.ts ids), or none. */
  tab?: string;
  /** An address the page switch can't reach (a Settings sub tab, `#settings/general/details`), opened instead of `tab`. */
  hash?: string;
  /** The card to scroll to once the page shows (a SettingsAnchor id). */
  anchor?: string;
  /** The words on the owner's tick for a step it may tick ("Mark done" when none). */
  tickLabel?: string;
  action?: string;
  /** "auto": worked out from the shop; "manual": the owner ticks it. */
  kind: "auto" | "manual";
  done: boolean;
  group: StepGroup;
  /** A step the shop opens without (the free address works): shown, never in the way, and it can be skipped. */
  optional?: boolean;
  /** The owner skipped it (an optional step only): it counts as done. */
  skipped?: boolean;
}

type StepWords = Omit<FirstWeekStep, "done" | "kind" | "id" | "group" | "optional" | "skipped">;
const DETAILS = "#settings/general/details";

// "{page}" in an action is the menu's own name for the step's page (`pageLabel`), so a button never names a page the
// menu calls something else (Online store or Design, Bookings or Calendar).
const WORDS: Record<StepId, StepWords> = {
  logo: { title: "Add your logo", why: "Your logo goes in the shop's header, on your emails and when someone shares a link to your shop.", hash: "#designer?tab=essentials", action: "Open designer" },
  look: { title: "Make your website yours", why: "Add your logo, colours and words in the designer, then press Publish so shoppers see it.", hash: "#designer?yours=1", action: "Open designer" },
  "add-books": { title: "Add your first book", why: "A title, a price and a photo are enough to start. You can fill in the rest later.", tab: "catalog", action: "Add a book" },
  "bring-books": { title: "Bring your shop with you", why: "Export your products from your old shop and choose that file in Import spreadsheet. Photos, prices and editions come over as drafts, and old links keep working.", tab: "catalog", action: "Open {page}" },
  "import-spreadsheet": { title: "Import your spreadsheet", why: "Choose your spreadsheet of books in Import spreadsheet: Excel or CSV both work. You see every book before anything is saved.", tab: "catalog", action: "Open {page}" },
  shipping: { title: "Set your shipping prices", why: "Make a shipping profile from the starter and check its prices, so shoppers see the cost of delivery before they pay.", tab: "shipping", action: "Set up shipping" },
  taxes: { title: "Set up sales tax", why: "Add the rates you're registered to collect, and checkout adds them. Not registered yet? Say so, and no tax is charged until you add a rate.", tab: "taxes", action: "Set up sales tax", tickLabel: "I don't collect tax yet" },
  payments: { title: "Get paid", why: "Tell the card company where to send your money. Their own secure page asks for your bank details, and you come straight back here.", tab: "payments", action: "Set up payments" },
  policies: { title: "Add your contact details and policies", why: "Where customers reach you, and your shipping, returns, privacy and terms. Each policy starts from our wording for you to check.", tab: "general", hash: DETAILS, anchor: "gs-policies", action: "Check your details" },
  address: { title: "Choose your web address", why: "Your shop already has a free address. Connect a name you own, or keep the free one.", tab: "general", hash: DETAILS, anchor: "gs-domain", action: "Connect a domain", tickLabel: "Keep the free address" },
  practice: { title: "Place a practice order", why: "Buy one item from your own shop with the practice card, to see what your customers will see. No money moves.", tab: "payments", action: "Try a practice order" },
  open: { title: "Open your shop", why: "Your shop is private until you open it. Then anyone with your address can browse and buy.", action: "Open your shop" },
  google: { title: "Show up on Google", why: "One Google sign-in puts your books in Google search, Shopping and Maps, and counts your visits.", hash: "#settings/google", action: "Connect Google" },
  channels: { title: "Sell on social media", why: "Connect Instagram, Facebook, Pinterest or TikTok, so people can buy from your posts.", tab: "channels", action: "Open {page}" },
  "add-services": { title: "Add your first service", why: "A name, how long it takes and a price are enough. Clients choose from your services when they book.", tab: "bookings", action: "Add a service" },
  hours: { title: "Set your booking hours", why: "Clients are only offered times inside your hours. Set them, then turn on Book a time so it shows on your website.", tab: "bookings", action: "Set your hours" },
  "booking-page": { title: "Turn Bookings on", why: "The switch at the top of the page puts Book a time on your website, so clients can book themselves in.", tab: "bookings", action: "Open {page}" },
  switch: { title: "Move over from your old shop", why: "On the day you move: take your last orders in your old shop, check your old links so none show page not found, point your web address here, then tell your mailing list where to find you.", tab: "general", action: "Check your old links", tickLabel: "I've moved" },
  tell: { title: "Tell people you're open", why: "Share your link where people already know you: a post, a note to your list, the link in your bio.", action: "Copy your link" },
  "first-order": { title: "Send your first order", why: "When an order comes in, pack it and mark it sent. Your customer gets an email to say it's on its way.", tab: "orders", action: "Open {page}" },
  more: { title: "Add more books", why: "Shops with a few more things to look at sell more. Add what you have, a few at a time.", tab: "catalog", action: "Add a book" },
};

/** The first-book step for each answer. */
const FIRST_BOOK: Record<SellingToday | "general", StepId> = {
  starting: "add-books", fairs: "add-books", online: "bring-books", shops: "add-books", spreadsheet: "import-spreadsheet", other: "add-books", general: "add-books",
};

/** The needed tasks, in order, for each kind of shop ("books" stands for the answer's first-book step). */
const READY: Record<"products" | "services" | "both-products" | "both-services", ReadonlyArray<StepId | "books">> = {
  products: ["books", "payments", "shipping", "taxes", "policies"],
  services: ["add-services", "payments", "hours", "taxes", "policies"],
  "both-products": ["books", "add-services", "payments", "shipping", "hours", "taxes", "policies"],
  "both-services": ["add-services", "books", "payments", "hours", "shipping", "taxes", "policies"],
};

/** Steps the shop can open without, which an owner may skip: never what keeps the guide on Home. */
const OPTIONAL = new Set<StepId>(["look", "address", "practice", "google", "channels", "tell", "first-order", "more", "logo"]);

/** Steps only the owner can tell are done (the free address is a fine choice; nobody else knows the move is over). */
const MANUAL = new Set<StepId>(["address", "switch"]);

/** Grow your shop never lists more than this many steps (Shopify-style: short enough to finish). */
export const GROW_MAX = 5;
/** Grow your shop puts itself away once the shop has this many real paid orders: by then it is selling. */
export const GROW_UNTIL_ORDERS = 5;

export interface FirstWeekFacts {
  books: any[] | null;
  readiness: ReadinessItem[] | null;
  /** settings/website as the admin read it (published design, domain, store status); null while loading. */
  settings?: any;
  orders?: any[] | null;
  /** The card provider the platform takes cards through (lib/shopProfile platformCardsProvider), else null. */
  platform?: "stripe" | "square" | null;
  /** A shop's services and hours (servicesSetup.ts); null or left out while loading and for a product shop. */
  bookings?: BookingsFacts | null;
  /** The menu's name for an admin page (`pageLabel`); the page id's own name when left out. */
  pageName?: (tab: string) => string;
}

/** A practice order (plan 7.6) or, on a shop with its own keys, a test-mode order that went through. */
export const practiced = (o: any): boolean => o?.isTest === true && ["paid", "refunded"].includes(o?.paymentStatus);

/** The shop is open: no under-construction wall and checkout not paused (Settings › General › Store status). */
export const shopIsOpen = (settings: any) =>
  !!settings && !settings.design?.showUnderConstruction && !settings.maintenance?.enabled && !settings.maintenanceMode;

/** Google is connected: the same signs Settings › Connections reads. */
export const googleConnected = (settings: any) =>
  !!(settings?.google?.connected || settings?.google?.email || settings?.analytics?.measurementId || settings?.analytics?.ga4MeasurementId);

/** Real paid orders (no practice or imported ones). */
const realOrders = (orders: any[] | null | undefined) => (orders || []).filter(o => isRealPaidOrder(o) && o.source !== "import" && !o.sandboxPayment);
/** An order that has left the shop: on its way, delivered or collected. */
const sent = (o: any) => ["In transit", "Completed"].includes(queueOf(o));

const skipKey = (id: StepId) => `skip-${id}`;

/** Whether a step is done from what the shop holds; null when the shop can't tell (the owner ticks it). */
function autoDone(id: StepId, { books, readiness, settings, orders, platform, bookings }: FirstWeekFacts, doc?: FirstWeekDoc): boolean | null {
  const list = books || [];
  const ok = (check: string) => readiness?.find(i => i.id === check)?.status === "ok";
  const design = settings?.design || {};
  switch (id) {
    case "logo": return !!(design.logoUrl || design.wordmarkPrimary);
    // Make your website yours: a website shoppers can see (Studio's published themeBase) with the shop's own logo or wordmark.
    case "look": return !!design.themeBase?.id && !!(design.logoUrl || design.wordmarkPrimary);
    case "bring-books": case "import-spreadsheet": case "add-books": return list.length > 0;
    case "add-services": return bookable(bookings).length > 0;
    // Booking hours: times to book, and Book a time switched on (the booking page is part of this task).
    case "hours": return hasHours(bookings) && bookings?.settings?.live === true;
    case "booking-page": return bookings?.settings?.live === true;
    case "shipping": return ok("shipping");
    // Rates set, or collection switched off (a shop not registered yet): either is a choice made.
    case "taxes": return ok("tax") ? true : null;
    // Contact details and policies: the pages shoppers read, and the postal address order emails carry.
    // Colophon's own terms (legal protection plan part 3) sit with the shop's policies: both are the rules of selling.
    case "policies": return ok("policies") && !readiness?.some(i => (i.id === "mailing-address" && i.status !== "ok") || (i.id === "colophon-terms" && i.status === "block"));
    // Platform shops: the card account takes cards and pays out (plan 7.9). Own keys: the payment checks pass.
    case "payments": return platform ? ok("card-account") : ok("payments") && !readiness?.some(i => i.id === "stripe-secret" && i.status !== "ok");
    case "address": return ownDomain(settings) ? true : null;
    case "google": return googleConnected(settings);
    case "practice": return (orders || []).some(practiced) || shopIsOpen(settings);
    case "open": return shopIsOpen(settings);
    case "tell": return !!doc?.done?.tell;
    case "first-order": return realOrders(orders).some(sent);
    case "more": return shopKindOf(doc ?? null) === "services" ? bookable(bookings).length >= 3 : list.length >= 5;
    case "channels": return null;
    default: return null;
  }
}

const answerOf = (doc: FirstWeekDoc): SellingToday | "general" =>
  SELLING_TODAY.includes(doc.sellingToday as SellingToday) ? (doc.sellingToday as SellingToday) : "general";

/** The shipping starter for the shop's country (Settings › Shipping › Create profile, shippingProfileStarters.ts). */
export function shippingStarterWords(country?: string | null): string {
  const c = String(country || "").toUpperCase();
  if (c === "CA") return "Press Create profile and pick “Canada, US & everywhere else”: its prices are filled in for you to check.";
  if (c === "US") return "Press Create profile and pick “United States, Canada & everywhere else”: its prices are filled in for you to check.";
  return "Press Create profile and start from a blank profile, then add the places you send to and your prices.";
}

/** The menu's name for an admin page in this shop's menu (riso/nav.ts), else none. */
export function pageLabel(menu: ReadonlyArray<{ label: string; pages: string[] }>, tab: string): string {
  return menu.find(g => g.pages.includes(tab))?.label ?? "";
}

/** The policies task's only open part is agreeing to Colophon's terms (termsAgreement.ts). */
function termsLeftAlone(readiness: FirstWeekFacts["readiness"]): boolean {
  const status = (id: string) => readiness?.find(i => i.id === id)?.status;
  return status(TERMS_CHECK) === "block" && status("policies") === "ok" && (status("mailing-address") ?? "ok") === "ok";
}

/** The kind of shop, with a Both shop's lead side: which needed tasks it gets. */
const readyKind = (doc: FirstWeekDoc): keyof typeof READY => {
  const kind = shopKindOf(doc);
  return kind === "both" ? (leadSideOf(doc) === "products" ? "both-products" : "both-services") : kind;
};

function makeStep(id: StepId, group: StepGroup, doc: FirstWeekDoc, facts: FirstWeekFacts): FirstWeekStep {
  const kind = shopKindOf(doc);
  const words = { ...WORDS[id] };
  if (id === "add-books") Object.assign(words, firstProductWords(currentSells(doc)));
  if (id === "more" && kind === "services") Object.assign(words, { title: "Add more services", why: "Clients book what they can see. Add the rest of what you offer, with how long each takes and its price.", tab: "bookings", action: "Add a service" });
  if (id === "shipping") words.why = `${words.why} ${shippingStarterWords(doc.country ?? facts.settings?.location?.country ?? facts.settings?.country)}`;
  if (id === "payments" && facts.platform === "square") words.why = "Connect your Square account, so card payments go straight to you. Square's own page asks for your details.";
  if (id === "first-order" && kind !== "products") words.why = "When an order or booking comes in, open it from Orders. Your customer gets an email at each step.";
  if (kind === "services") {
    if (id === "policies") words.why = "Where clients reach you, and your privacy and terms. Each policy starts from our wording for you to check.";
    if (id === "open") words.why = "Your website is private until you open it. Then clients can find you and make a booking.";
    if (id === "google") words.why = "One Google sign-in puts your business in Google search and Maps, and counts your visits.";
  }
  // Everything else on the policies task is done but Colophon's terms: the task opens the agreement itself.
  if (id === "policies" && termsLeftAlone(facts.readiness)) {
    Object.assign(words, { why: "Your details and policies are in. Last, agree to Colophon's terms: you're allowed to sell what you list, and you look after your own sales tax, refunds and shipping.", tab: AGREE_TERMS_TAB, action: "Read and agree", hash: undefined, anchor: undefined });
  }
  if (id === "google" && doc.google?.coming) words.why = "Coming soon: Google is still approving the one sign-in for shops here. We'll remind you when it's ready.";
  if (id === "look" && facts.settings?.design && !facts.settings.design.themeBase?.id && doc.welcome) words.why = "Your website is saved as a draft. Add your logo in the designer, then press Publish so shoppers see it.";
  const auto = autoDone(id, facts, doc);
  const ticked = !!doc.done?.[id];
  const skipped = OPTIONAL.has(id) && !!doc.done?.[skipKey(id)];
  // A shop that doesn't sell books reads product and maker (plan 12.1); a books shop's words are untouched.
  const w = wordsFor(currentSells(doc));
  const page = words.tab ? facts.pageName?.(words.tab) || "" : "";
  const action = words.action?.replace("{page}", page || "the page");
  const { tab, hash, anchor, tickLabel } = words;
  const manual = MANUAL.has(id) || auto === null;
  return {
    id, title: w(words.title), why: w(words.why), ...(tab ? { tab } : {}), ...(action ? { action: w(action) } : {}), ...(hash ? { hash } : {}), ...(anchor ? { anchor } : {}),
    ...(tickLabel ? { tickLabel } : {}), kind: manual ? "manual" : "auto", done: auto === true || (manual && ticked) || skipped, group,
    ...(OPTIONAL.has(id) ? { optional: true } : {}), ...(skipped && auto !== true ? { skipped: true } : {}),
  };
}

/** The guide before the shop opens: the needed tasks, the optional ones, then Open your shop. */
export function firstWeekSteps(doc: FirstWeekDoc, facts: FirstWeekFacts): FirstWeekStep[] {
  const answer = answerOf(doc);
  const kind = shopKindOf(doc);
  const ready = READY[readyKind(doc)].map((e): StepId => (e === "books" ? FIRST_BOOK[answer] : e));
  const extra: StepId[] = ["look", "address", ...(kind === "services" ? [] : ["practice" as const])];
  return [
    ...ready.map(id => makeStep(id, "ready", doc, facts)),
    ...extra.map(id => makeStep(id, "extra", doc, facts)),
    makeStep("open", "launch", doc, facts),
  ];
}

/**
 * Grow your shop, once the shop is open: a short list (at most GROW_MAX) that ticks itself from what happens. A shop that
 * moved from another online shop starts with the move itself; a services shop has no parcel to send.
 */
export function growSteps(doc: FirstWeekDoc, facts: FirstWeekFacts): FirstWeekStep[] {
  const kind = shopKindOf(doc);
  const ids: StepId[] = [
    ...(answerOf(doc) === "online" ? ["switch" as const] : []),
    "tell", ...(kind === "services" ? [] : ["first-order" as const]), "google", "address", "more",
  ];
  // Too many: the web address waits (Settings › Your shop keeps it), so the list stays short.
  const shown = ids.length > GROW_MAX ? ids.filter(id => id !== "address") : ids;
  return shown.map(id => makeStep(id, "grow", doc, facts));
}

/** Grow your shop shows while the shop is open, the owner hasn't put it away, a step is left and the shop isn't selling yet. */
export function showGrow(doc: FirstWeekDoc | null, steps: FirstWeekStep[], facts: FirstWeekFacts): boolean {
  if (!doc || !shopIsOpen(facts.settings) || doc.done?.growHidden) return false;
  if (realOrders(facts.orders).length >= GROW_UNTIL_ORDERS) return false;
  return steps.some(s => !s.done);
}

/** The done key an owner's Skip writes for an optional step. */
export const skipDoneKey = skipKey;

/** How many needed tasks are left before the shop can open (the top bar's "Open · N to go" and the card's count agree). */
export function neededLeft(steps: FirstWeekStep[]): number {
  return steps.filter(s => s.group === "ready" && !s.done).length;
}

/**
 * Steps the guide has gained since it last saved its progress, in order: a press who started before sales tax and store
 * policies were steps (plan 28) meets them as new. None for a guide that never saved (every step is new to it).
 */
export function addedSince(doc: FirstWeekDoc, steps: FirstWeekStep[]): StepId[] {
  const before = doc.progress?.steps;
  if (!before?.length) return [];
  return steps.filter(s => !before.includes(s.id)).map(s => s.id);
}

/**
 * Shown while the shop has the document, the owner hasn't hidden it, and a step it needs is left (optional ones never
 * hold it). A hidden guide comes back for a needed step added since it was hidden (`added`, from `addedSince`).
 */
export function showFirstWeek(doc: FirstWeekDoc | null, steps: FirstWeekStep[], added: readonly StepId[] = []): boolean {
  if (!doc) return false;
  const needed = steps.filter(s => !s.done && !s.optional);
  return doc.hiddenAt ? needed.some(s => added.includes(s.id)) : needed.length > 0;
}

/** The step to do next: the first open step that isn't optional, else the first open one. */
export function nextStep(steps: FirstWeekStep[]): FirstWeekStep | null {
  const open = steps.filter(s => !s.done);
  return open.find(s => !s.optional) ?? open[0] ?? null;
}

/** The guide's parts, in order, each with its steps and how many are done. Parts with no steps are left out. */
export function guideGroups(steps: FirstWeekStep[]) {
  return GROUPS.map(g => {
    const list = steps.filter(s => s.group === g.id);
    return { ...g, steps: list, done: list.filter(s => s.done).length, total: list.length };
  }).filter(g => g.steps.length > 0);
}

/** What the platform reads for the trial emails, or null when it is what the document already holds. */
export function progressToSave(doc: FirstWeekDoc, steps: FirstWeekStep[], at: string): GuideProgress | null {
  const next = { steps: steps.map(s => s.id), done: steps.filter(s => s.done).map(s => s.id) };
  const before = doc.progress;
  if (before && before.steps?.join() === next.steps.join() && before.done?.join() === next.done.join()) return null;
  return { ...next, at };
}

/** Open your shop runs Ready to sell first: the launch checks that block a sale, or none when it can open. */
export function openBlockers(readiness: ReadinessItem[] | null): ReadinessItem[] {
  return (readiness || []).filter(i => i.status === "block");
}

/** The intro line, in the owner's words. */
export function firstWeekIntro(doc: FirstWeekDoc): string {
  if (shopKindOf(doc) === "services") return "Use this guide to get ready to take bookings. Your website stays private until you open it.";
  return wordsFor(currentSells(doc))("Use this guide to get your shop ready to sell. It stays private until you open it.");
}

/** Grow your shop's line, once the shop is open. */
export function growIntro(doc: FirstWeekDoc): string {
  return shopKindOf(doc) === "services" ? "Your website is open. These steps bring your first clients in." : "Your shop is open. These steps bring your first shoppers in.";
}
