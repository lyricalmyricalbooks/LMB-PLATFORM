// The live demo shops' rules (main.ts serves them): which starter, style and kind of shop an address asks for, and the
// design and sample products it shows. Unknown answers fall back to the first starter, its own style and a clothing shop.
import { bookshopDesign, bookshopName, demoEditions } from "./bookshop";
import { STARTER_SITES } from "../app/admin/lookGallery";
import { stylesFor, styledName, withStyle } from "../app/admin/studio/starterStyles";
import { sampleShopBooks } from "../designFirst/beforeShop";
import { defaultSettings } from "../app/admin/defaultSettings";
import { applyStarter, starterForShop, type LeadSide, type StarterKind } from "../app/admin/studio/starterDesign";
import { getSectionMeta } from "../app/admin/ThemeEditorExtensions";
import { starterPhotos } from "../app/admin/studio/starterPhotos";
import { withStarterWords } from "../app/admin/sells";
import { shopKind, wordsFor } from "../shared/shopSells";
import { libraryLook } from "../app/admin/lookGallery";
import { demoAppointments } from "./appointments";
import { sampleShipping, starterSamplePages, starterShelves } from "../app/admin/studio/starterWalkthrough";
import { starterSampleCollections } from "../app/admin/studio/presetContent";

export const DEMO_KEY = "colophon-demo-shop";
/** The name a sample shop shows: the visitor's own goes in when they start. */
export const DEMO_NAME = "Your shop";
/**
 * The kinds of shop a demo can be shown as, one per sample set (admin/starterSamples.ts), each with the sign-up answer
 * it stands for: the answer is what the shop's words, menu and sample photos follow (shared/shopSells.ts).
 */
export const DEMO_SELLS = { clothing: "clothing", home: "other", books: "books", studio: "studio", beauty: "hair" } as const;
export type DemoKind = keyof typeof DEMO_SELLS;
export type DemoChoice = { starter: string; style: string; sells: DemoKind; kind?: StarterKind; lead?: LeadSide };
const SERVICE_DEMOS = new Set<DemoKind>(["studio", "beauty"]);

/** Starters made for appointments or classes open as that kind of shop unless the address asks for another. */
const MADE_FOR: Record<string, DemoKind> = { "starter-salon": "beauty", "starter-workshop": "studio", "starter-homeware": "home", "starter-photobooks": "books" };

/**
 * `kind` shows the starter as a products, services or both shop (Preview's "Show as"); `lead` says which half of a Both
 * shop comes first. A kind that doesn't fit the asked sample set picks the set that does (services need a services set).
 */
export function demoChoice(asked: { starter?: string | null; style?: string | null; sells?: string | null; kind?: string | null; lead?: string | null }): DemoChoice {
  const starter = asked.starter && STARTER_SITES.includes(asked.starter) ? asked.starter : STARTER_SITES[0];
  const styles = stylesFor(starter);
  const style = styles.find((s) => s.id === asked.style)?.id || styles[0]?.id || "";
  let sells = Object.hasOwn(DEMO_SELLS, String(asked.sells)) ? (asked.sells as DemoKind) : MADE_FOR[starter] || "clothing";
  const kind = asked.kind === "products" || asked.kind === "services" || asked.kind === "both" ? asked.kind : undefined;
  if (kind === "services" && !SERVICE_DEMOS.has(sells)) sells = SERVICE_DEMOS.has(MADE_FOR[starter]) ? MADE_FOR[starter] : "studio";
  if (kind === "products" && SERVICE_DEMOS.has(sells)) sells = "clothing";
  const lead = kind === "both" && (asked.lead === "products" || asked.lead === "services") ? asked.lead : undefined;
  return { starter, style, sells, ...(kind ? { kind } : {}), ...(lead ? { lead } : {}) };
}

/**
 * The starter's pictures live at the site's root in a shop (`/starters/…`, `/samples/…`); in a demo they sit under the demo's own
 * folder, so every such address gets the folder in front.
 */
export function underBase<T>(value: T, base: string): T {
  const root = base.replace(/\/?$/, "/");
  if (root === "/") return value;
  return JSON.parse(JSON.stringify(value).replace(/"\/(starters|samples)\//g, `"${root}$1/`));
}

/**
 * The shop name a demo shows: the visitor's own (sign-up's live preview passes the brand name being typed), else
 * DEMO_NAME. Plain text only, one line, at most 60 characters.
 */
export function demoShopName(asked?: string | null): string {
  const name = String(asked ?? "").replace(/[<>]/g, "").replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 60).trim();
  return name || DEMO_NAME;
}

/** The starter's own pages, published (a real shop gets the same pages as drafts, chooseLook.ts). */
export const demoPages = starterSamplePages;
/** The sample shipping rule a demo's bag reads. */
export const demoShipping = sampleShipping;

/** Starters whose own sample shop is a book publisher's: shown as books they keep it, instead of the made-up bookshop below. */
const OWN_BOOKS = new Set(["starter-photobooks"]);
/** Whether the demo is the made-up bookshop (bookshop.ts) in this starter's look. */
export const asBookshop = (choice: DemoChoice): boolean => choice.sells === "books" && (!choice.kind || choice.kind === "products") && !OWN_BOOKS.has(choice.starter);

/** The design and sample products a demo shows, and its name ("Aurel Pink"). */
export function demoDesign(choice: DemoChoice, base = "/", asked = DEMO_NAME, french = false): { design: any; books: any[]; pages: any[]; name: string; sells: string; shopName: string; bookingSamples: { starterServices: any[]; starterTeam: any[] }; collections: any[] } {
  const sells = DEMO_SELLS[choice.sells];
  const theme = withStyle(libraryLook(choice.starter), choice.style);
  // With no name of the visitor's own, the starter's made-up brand fills the header, as a finished shop's name would.
  const reading = asBookshop(choice);
  const brand = reading ? bookshopName(choice.starter, french) : theme?.content?.sampleBrand;
  const shopName = asked === DEMO_NAME ? brand || DEMO_NAME : asked;
  const shop = starterForShop(theme, choice.kind === "both" ? "both" : sells, choice.lead);
  const applied = applyStarter(defaultSettings().design, shop, getSectionMeta, wordsFor(sells), starterPhotos(sells, base), { sample: true });
  const books = reading ? demoEditions(french ? 1 : 0) : demoProducts(choice, sells);
  // A finished shop has its shelves in Studio › Menus › Shop categories: the demo lists the sample products' shelves.
  const shelves = starterShelves(books, reading ? [] : theme?.content?.sampleShelves);
  // The footer's line is the sample brand's own (its shop-page sentence), as a finished shop's would be; a real shop keeps
  // the words of its kind until the owner writes them.
  // The footer's line is the shop page's intro, unless the starter brings its own footer words.
  const brandLine = typeof theme?.global?.catalogIntro === "string" && !theme?.content?.shopWords?.footerAbout ? { footerAbout: theme.global.catalogIntro } : {};
  const worded = withStarterWords({ ...applied, copy: { ...(applied.copy || {}), ...brandLine, siteName: shopName } }, sells);
  // The starting menu (Publications, Zines…) is a bookshop's: a demo always shows its own sample shelves instead, and a
  // shop with nothing to sell shows none.
  const bookshop = reading ? bookshopDesign(worded, choice.starter, french ? 1 : 0) : null;
  const design = { ...(bookshop?.design ?? worded), categories: shelves };
  const collections = reading ? shelves.map(({ name }, i) => ({
    id: "shelf-" + i, name, slug: ["fiction", "essays", "poetry"][i],
    productIds: books.filter(b => b.categories.includes(name)).map(b => b.id),
  })) : starterSampleCollections(books);
  const appointments = !reading && (choice.starter !== "starter-commission" || choice.kind === "services" || choice.kind === "both");
  const bookingSamples = appointments ? underBase(demoAppointments(theme, choice.starter, french), base) : { starterServices: [], starterTeam: [] };
  return { design: underBase(design, base), books: underBase(books, base), pages: bookshop?.pages ?? demoPages(shop), name: styledName(theme), sells, shopName, bookingSamples, collections };
}

/**
 * The sample products a demo shows: none for a services-only shop (its bag stays hidden, as a real one's does), and for a
 * Both shop the starter's own, else a set of things to buy alongside the services (a services sample set has none).
 */
function demoProducts(choice: DemoChoice, sells: string): any[] {
  // A services shop sells nothing unless it's shown as Both: Salon and Workshop's shop page and search used to list the
  // services sample set's "Example …" items as products (plan "Starters on par", step 2).
  if (choice.kind === "services" || (!choice.kind && shopKind(sells) === "services")) return [];
  const own = sampleShopBooks(sells, choice.starter);
  if (choice.kind !== "both" || own.length) return own;
  return sampleShopBooks("other");
}

/** The whole sample shop as the storefront's preview takes it: main.ts serves it, and Online store shows the same one. */
export function demoSnapshot(choice: DemoChoice, sample: ReturnType<typeof demoDesign>) {
  const { design, books, pages, sells, shopName, bookingSamples, collections } = sample;
  // A shop with services takes bookings, so its header, phone menu and footer show "Book a time" as a live one's do: a
  // booking starter, or any starter shown as Services or Both (its Book a time page shows the sample services).
  const takesBookings = choice.kind !== "products" && (bookingSamples.starterServices.length > 0 || choice.kind === "services" || choice.kind === "both");
  const kind = choice.kind === "both" ? { sellsProducts: true, shopKind: "both", shopLead: choice.lead ?? "services" } : choice.kind ? { shopKind: choice.kind } : {};
  return {
    settings: { design, sells, collections, ...kind, ...(takesBookings ? { bookingsLive: true } : {}), info: { name: shopName } },
    books, pages, ...bookingSamples, shippingProfiles: demoShipping(books, [design, pages]),
  };
}
