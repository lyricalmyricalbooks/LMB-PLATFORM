// "Show me how": short guides that point at the real buttons while the owner does the job (Julian, 24 December 2026:
// "help should be better, tours should be better"). They replace the 21-stop tour, which only pointed at the menu. Each has
// at most five stops. A stop marked `press` moves on when the owner presses the thing itself; the others wait for Next.
// Nothing is pressed, filled in or saved for the owner. Pure: the words, and where each stop points.
import type { TileArtName } from "../riso/tileArt";
import type { BoardTone } from "../riso/board";

export interface GuideStop {
  title: string;
  text: string;
  /** CSS selectors, or `=` and the words a button shows; the first one on screen wins. */
  at?: string[];
  /** Ring the whole thing around it: its nearest parent that matches. */ around?: string;
  /** Finds it another way (the "?" panel's own parts). */ find?: () => HTMLElement | null;
  /** The owner's own press on it moves the guide on. */
  press?: boolean;
}
export interface Guide {
  id: string; name: string; tone: BoardTone; art: TileArtName;
  /** The page it starts on (a menu page id or `settings/<page>`). */ page: string;
  /** Pages whose "?" offers it first. */ pages?: string[];
  /** The help answers it shows on the real screen. */ answers: string[];
  stops: GuideStop[];
  side?: "products" | "services";
}

export const GUIDES: Guide[] = [
  { id: "add-product", name: "Add a product", tone: "sky", art: "bag", page: "catalog", answers: ["add-a-book"], side: "products", stops: [
    { title: "Press Add product", text: "The black button. It opens a short window.", at: [".rp-page-header .rp-page-actions .rp-btn-primary"], press: true },
    { title: "Say what it is", text: "Pick a type, or press Start blank if none fits.", at: [".rp-dialog"] },
    { title: "Name it", text: "What shoppers will call it. Then add a photo or two.", at: [".rp-page-body input[name='title']"] },
    { title: "Set the price", text: "It's under Pricing & stock.", at: ["=Pricing & stock"], press: true },
    { title: "Put it on sale", text: "Until you publish, only you can see it.", at: ["=Publish"] },
  ] },
  { id: "shipping", name: "Set shipping prices", tone: "mint", art: "truck", page: "settings/shipping", answers: ["shipping"], side: "products", stops: [
    { title: "Open Prices and places", text: "This tile shows where you ship today.", at: ["=Prices and places"], press: true },
    { title: "Pick where you ship", text: "Each box below is a group of places that pay the same price. Press Add zone for another.", at: ["=+ Add zone"] },
    { title: "Type your price", text: "Shoppers in this group pay this at checkout.", at: [".spw-zone", ".spw-zonename"] },
    { title: "Check it", text: "Pick a country and see what a shopper there would pay.", at: ["#spw-try"], around: "section, .rp-card" },
  ] },
  { id: "send-order", name: "Send an order", tone: "apricot", art: "parcel", page: "orders", answers: ["send-order", "new-order"], side: "products", stops: [
    { title: "Open an order", text: "Pick one that says Ready to pack.", at: [".rp-page-body tbody tr:nth-child(2)", ".rp-page-body tbody tr"], press: true },
    { title: "Tick what you pack", text: "Tick each thing as it goes in the box.", at: ["=Tick all", ".fw-item"] },
    { title: "Mark it packed", text: "Then buy a label or type a tracking number. Your customer gets an email when it ships.", at: ["=Mark as packed"] },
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
  { id: "look-around", name: "Look around", tone: "mint", art: "globe", page: "overview", answers: [], stops: [
    { title: "Home shows what needs you", text: "Orders to pack, messages to answer, things running out.", at: [".rp-sidebar [data-nav='overview']", ".rp-bottom-nav [data-nav='overview']"] },
    { title: "Two sides", text: "Website runs your shop. Stockroom keeps stock and money.", at: [".rp-sidebar .rp-side-switch", ".rp-menu-only"] },
    { title: "Find anything", text: "Type an order, a customer or a product.", at: [".rp-topbar-search"] },
    { title: "Help is always here", text: "Press the question mark on any page.", at: [".rp-topbar [data-tour='help']", ".rp-bottom-nav [data-nav='more']"] },
  ] },
];

export const guideForAnswer = (id: string) => GUIDES.find((g) => g.answers.includes(id));
export const guidesForPage = (page: string | null | undefined) => GUIDES.filter((g) => g.page === page || g.pages?.includes(page || ""));
