// "Show me how": short guides that point at the real buttons while the owner does the job (Julian, 24 December 2026:
// "help should be better, tours should be better"). They replace the 21-stop tour, which only pointed at the menu. Each has
// at most five stops. A stop marked `press` moves on when the owner presses the thing itself; the others wait for Next.
// Nothing is pressed, filled in or saved for the owner. Pure: the words, and where each stop points.
import type { FeatureId } from "../../../shared/featureSwitches";
import type { TileArtName } from "../riso/tileArt";
import type { BoardTone } from "../riso/board";

export interface GuideStop {
  title: string;
  text: string;
  /** CSS selectors, `=` and the words a button shows, `~` and a heading (rings its block), or `@` and a box's name; the first on screen wins. */
  at?: string[];
  /** Ring the whole thing around it: its nearest parent that matches. */ around?: string;
  /** Finds it another way (the "?" panel's own parts). */ find?: () => HTMLElement | null;
  /** Said when there is nothing like it on the page yet, in place of starting again. */
  none?: string;
  /** The owner's own press on it moves the guide on. */
  press?: boolean;
  /** Something to finish before going on: no Next, and the guide follows when it closes. Names the button that closes it
      (scripts/guide-check.mjs presses that one). */ until?: string;
}
export interface Guide {
  id: string; name: string; tone: BoardTone; art: TileArtName;
  /** The page it starts on (a menu page id or `settings/<page>`). */ page: string;
  /** Pages whose "?" offers it first. */ pages?: string[];
  /** The help answers it shows on the real screen. */ answers: string[];
  stops: GuideStop[];
  /** Other stops while a control room switch has redrawn its page. */ redrawn?: { on: FeatureId; stops: GuideStop[] };
  side?: "products" | "services";
}

export const GUIDES: Guide[] = [
  { id: "add-product", name: "Add a product", tone: "sky", art: "bag", page: "catalog", answers: ["add-a-book"], side: "products", stops: [
    { title: "Press Add product", text: "The black button. It opens a short window.", at: [".rp-page-header .rp-page-actions .rp-btn-primary", "=Add product"], press: true },
    { title: "Say what it is", text: "Pick a type, or press Start blank if none fits.", at: [".rp-dialog"], until: "Start blank" },
    { title: "Name it", text: "What shoppers will call it. Then add a photo or two.", at: [".rp-page-body input[name='title']"] },
    { title: "Set the price", text: "It's under Pricing & stock.", at: ["=Pricing & stock"], press: true },
    { title: "Put it on sale", text: "Until you publish, only you can see it.", at: ["=Publish"] },
  ] },
  { id: "shipping", name: "Set shipping prices", tone: "mint", art: "truck", page: "settings/shipping", answers: ["shipping"], side: "products", stops: [
    { title: "Open Prices and places", text: "This tile shows where you ship today.", at: ["=Prices and places"], press: true },
    { title: "Pick where you ship", text: "Each box below is a group of places that pay the same price. Press Add zone for another.", at: ["=+ Add zone"] },
    { title: "Type your price", text: "Shoppers in this group pay this at checkout.", at: [".spw-zone", ".spw-zonename", "=Add “Everywhere else”"] },
    { title: "Check it", text: "Pick a country and see what a shopper there would pay.", at: ["#spw-try"], around: "section, .rp-card" },
  ], redrawn: { on: "newshipping", stops: [
    { title: "Try a price", text: "Pick a product and a place. You see what someone there would pay.", at: ["~What would they pay?"] },
    { title: "Change it", text: "This opens the price, ready to type over.", at: ["=Change this price", "=Send it there"], none: "Add a product first. Then you can try a price here.", press: true },
    { title: "Type your price", text: "The first one, then each one after it in the same order.", at: [".shn-zone"] },
    { title: "Send somewhere else too", text: "Add a place when it costs you more, or less, to send there.", at: ["=Add a place"] },
    { title: "Look it over, then save", text: "Every place and what people pay, as you type.", at: ["#shn-pays"], around: ".shn-tile" },
  ] } },
  { id: "send-order", name: "Send an order", tone: "apricot", art: "parcel", page: "orders", answers: ["send-order", "new-order"], side: "products", stops: [
    { title: "Open an order", text: "Pick one that says Ready to pack.", at: ["[data-to-pack]"], none: "Nothing is waiting to be packed. Come back when an order comes in.", press: true },
    { title: "Tick what you pack", text: "Tick each thing as it goes in the box.", at: ["=Tick all", ".fw-item", "~Pack and ship"] },
    { title: "Mark it packed", text: "Then buy a label or type a tracking number. Your customer gets an email when it ships.", at: ["=Mark as packed", "~Pack and ship"] },
  ] },
  { id: "discount", name: "Make a discount code", tone: "apricot", art: "tag", page: "discounts", answers: ["discounts"], stops: [
    { title: "Press New discount", text: "It opens a blank code.", at: [".rp-page-header .rp-page-actions .rp-btn-primary"], press: true },
    { title: "Name the code", text: "This is what shoppers type at checkout.", at: ["input[placeholder='AUTUMN10']"] },
    { title: "Choose what they get", text: "Money off, free shipping, or a gift with a purchase.", at: ["=Percentage"], around: ":has(> * + *)" },
    { title: "Press Create discount", text: "It works right away. Pause it whenever you like.", at: ["=Create discount"], press: true },
  ] },
  { id: "get-paid", name: "Get paid", tone: "lilac", art: "bank", page: "settings/payments", answers: ["get-paid"], stops: [
    { title: "Press Set up ways to pay", text: "This tile says whether shoppers can pay.", at: ["=Set up ways to pay"], press: true },
    { title: "Press Continue with Stripe", text: "It asks about you and your bank. The money goes straight to your own account.", at: ["=Continue with Stripe", ".rp-page-body .rp-card"] },
  ] },
  { id: "book-someone", name: "Add a booking", tone: "lilac", art: "calendar", page: "bookings", answers: ["booking-calendar"], side: "services", stops: [
    { title: "Press New booking", text: "For someone who calls, writes or walks in.", at: [".rp-page-header .rp-page-actions .rp-btn-primary"], press: true },
    { title: "Say who it's for", text: "Type a name, email or phone number. Press Someone new if they haven't been before.", at: ["~Who it's for"] },
    { title: "Pick what they want", text: "The length and price come with it.", at: ["~What they want"] },
    { title: "Pick a time", text: "Choose a day, then a free time. First free time finds the soonest one.", at: ["~When"] },
    { title: "Save it", text: "Press the black button. It goes in your calendar right away.", at: ["=Book"], press: true },
  ] },
  { id: "take-bookings", name: "Set up bookings", tone: "sky", art: "clock", page: "bookings", answers: ["take-bookings"], side: "services", stops: [
    { title: "Press Set up", text: "Your services, team and hours are in here.", at: ["[aria-label='Set up bookings']"], press: true },
    { title: "Choose Services", text: "This is the list people pick from.", at: ["=Services"], press: true },
    { title: "Press Add a service", text: "Start fresh, or copy one you already have.", at: ["=Add a service"], press: true },
    { title: "Fill it in", text: "A name, a length and a price are enough. Then press Save.", at: [".rp-dialog"], until: "Cancel" },
    { title: "Then set your hours", text: "Press Set up again and choose Hours & rules. People only see times when you're open.", at: ["[aria-label='Set up bookings']"] },
  ] },
  { id: "website", name: "Change your website", tone: "apricot", art: "store", page: "design", answers: ["look"], stops: [
    { title: "Pick a website you like", text: "Press its picture to walk around a sample shop.", at: [".rp-page-body [data-open-website]"], press: true },
    { title: "Try its colours", text: "Press one and the shop changes with it.", at: [".rp-try .rp-site-dots", ".rp-try-sheet .rp-site-dots", "~Colours"] },
    { title: "Use this website", text: "It goes in your draft with your own products. Shoppers see nothing until you publish.", at: [".rp-site-use"] },
  ] },
  { id: "refund", name: "Refund an order", tone: "apricot", art: "returns", page: "orders", answers: ["refund-order"], pages: ["sales"], stops: [
    { title: "Open the order", text: "Pick one that's been paid.", at: ["[data-can-refund]"], none: "None of the orders here can be refunded. Come back when one has been paid.", press: true },
    { title: "Press the three dots", text: "Everything else you can do with an order is in here.", at: ["[aria-label='More order actions']"], press: true },
    { title: "Choose Refund order", text: "Nothing is refunded yet.", at: ["=Refund order"], press: true },
    { title: "Say how much", text: "Everything, some of the items, or another amount. Leave the switch on if the products go back on your shelf.", at: [".rp-dialog"] },
    { title: "Send the money back", text: "The red button says exactly how much. It can't be undone.", at: [".rp-dialog .rp-btn-danger"] },
  ] },
  { id: "count", name: "Count your stock", tone: "mint", art: "shelf", page: "inventory", answers: ["count-stock"], pages: ["stockroom/dashboard", "reorder"], side: "products", stops: [
    { title: "Press Count stock", text: "Nothing changes until you finish.", at: [".rp-page-header .rp-page-actions .rp-btn-primary"], press: true },
    { title: "Type how many you have", text: "Press a product and count it. Scan to count uses your camera.", at: [".rp-count-start"] },
    { title: "Look at the differences", text: "What doesn't match your records shows here.", at: ["~Differences"] },
    { title: "Finish the count", text: "Your stock is put right. Save for later keeps your place.", at: ["=Finish count"] },
  ] },
  { id: "web-address", name: "Get your web address", tone: "sky", art: "globe", page: "settings/general", answers: ["own-address"], stops: [
    { title: "Open Web address", text: "Your free address is here, and it keeps working.", at: ["=Web address"], press: true },
    { title: "Have one, or want one?", text: "Pick the one that fits. We look after the rest.", at: ["=I have my own"], around: ":has(> * + *)", press: true },
    { title: "Follow the steps", text: "Each one says exactly what to press. We email you when your shop opens there.", at: [".rp-wa-input"] },
  ] },
  { id: "look-around", name: "Look around", tone: "mint", art: "globe", page: "overview", answers: [], stops: [
    { title: "Home shows what needs you", text: "Anything waiting for you is listed here first.", at: [".rp-sidebar [data-nav='overview']", ".rp-bottom-nav [data-nav='overview']"] },
    { title: "This is your menu", text: "Each line opens one part of your shop.", at: [".rp-sidebar [data-nav='overview']", ".rp-bottom-nav [data-nav='overview']"], around: "nav, .rp-bottom-nav" },
    { title: "Two sides", text: "Website runs your shop. Stockroom keeps stock and money.", at: [".rp-sidebar .rp-side-switch", ".rp-menu-only"] },
    { title: "Find anything", text: "Type an order, a customer or a product.", at: [".rp-topbar-search"] },
    { title: "Help is always here", text: "Press the question mark on any page.", at: [".rp-topbar [data-tour='help']", ".rp-bottom-nav [data-nav='more']"] },
  ] },
];

/** The guide as this shop's pages are drawn now. */
export const asDrawn = (g: Guide, on: readonly FeatureId[]): Guide => (g.redrawn && on.includes(g.redrawn.on) ? { ...g, stops: g.redrawn.stops } : g);
export const guideForAnswer = (id: string) => GUIDES.find((g) => g.answers.includes(id));
export const guidesForPage = (page: string | null | undefined) => GUIDES.filter((g) => g.page === page || g.pages?.includes(page || ""));

export const TOUR = GUIDES.find((g) => g.id === "look-around")!;
/** The three guides a new shop is offered on the welcome. */
export function firstGuides(kind: "products" | "services" | "both" | null): Guide[] {
  const ids = kind === "services" ? ["take-bookings", "get-paid", "website"] : kind === "both" ? ["add-product", "get-paid", "take-bookings"] : ["add-product", "website", "get-paid"];
  return ids.flatMap((id) => GUIDES.find((g) => g.id === id) ?? []);
}
