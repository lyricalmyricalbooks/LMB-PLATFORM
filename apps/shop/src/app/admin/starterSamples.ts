// Sample sets for starter websites (plan "Rethinking starter websites and Studio", step 1, 24 November 2026).
//
// A starter is a design; a sample set is the content that fills it: photos for the page bands, example products or
// example services, all in neutral words. Any starter can be shown with any sample set that suits the shop, so one new
// design serves a ceramics shop, a bookshop and a studio. A new kind of shop only needs a new set here.
//
// Rules: every picture is a drawing in public/samples/art/<set>/ (31 December 2026, instead of photos). The photos they
// replaced stay in public/samples/<set>/, listed in public/samples/LICENSE.md, because shops that started with them
// still point there (`starterSamples.test.ts` checks both). Words stay neutral: "Example …" names, no made-up makers, stories or reviews.
// Pure data, so the gallery, the sign-up preview, the example products and the tests share it.

import { shopKind, type ShopKind } from "../../shared/shopSells";

export type SampleSetId = "home" | "clothing" | "books" | "studio" | "food" | "beauty" | "made";

/** The photos a starter's page bands use: the opening banner, a story band, the about page and a wide banner. */
export type SamplePhotoRole = "opening" | "story" | "about" | "banner";

export type SampleProduct = {
  /** File name in public/samples/<set>/, without ".webp". */
  photo: string;
  title: string;
  /** Whole currency units, an example price only. */
  price: number;
  alt: string;
};

export type SampleService = {
  photo: string;
  name: string;
  minutes: number;
  /** Whole currency units, an example price only. */
  price: number;
  /** More than one place makes it a class. */
  places: number;
  alt: string;
};

export type SampleSet = {
  id: SampleSetId;
  /** What the owner sees in the gallery's "Show with" picker. */
  label: string;
  /** The kinds of shop this set suits (sign-up's Bookshop / Product shop / Services). */
  suits: ShopKind[];
  photos: Record<SamplePhotoRole, { photo: string; alt: string }>;
  products: SampleProduct[];
  services: SampleService[];
};

export const SAMPLE_SETS: Record<SampleSetId, SampleSet> = {
  home: {
    id: "home",
    label: "Home goods",
    suits: ["products"],
    photos: {
      opening: { photo: "opening", alt: "Cups, jugs and a teapot on kitchen shelves" },
      story: { photo: "story", alt: "Hands shaping a pot on a wheel" },
      about: { photo: "about", alt: "Pottery set out on three shelves" },
      banner: { photo: "banner", alt: "Bowls and a jug on a wooden table" },
    },
    products: [
      { photo: "mug", title: "Example stoneware mug", price: 28, alt: "A striped mug" },
      { photo: "cups", title: "Example cup set", price: 42, alt: "Two small cups" },
      { photo: "plates", title: "Example dinner set", price: 120, alt: "Plates and small dishes seen from above" },
      { photo: "bowls", title: "Example small bowls", price: 36, alt: "A stack of three bowls" },
      { photo: "pillar-candle", title: "Example pillar candle", price: 22, alt: "A lit candle in a jar" },
      { photo: "candle-tins", title: "Example candle", price: 26, alt: "Three candles in jars" },
      { photo: "napkins", title: "Example linen napkins", price: 32, alt: "A stack of folded napkins" },
      { photo: "towels", title: "Example cotton towels", price: 38, alt: "A stack of folded towels" },
    ],
    services: [],
  },
  clothing: {
    id: "clothing",
    label: "Clothing",
    suits: ["products"],
    photos: {
      opening: { photo: "opening", alt: "Clothes on a line above someone in denim" },
      story: { photo: "story", alt: "A stack of folded jeans" },
      about: { photo: "about", alt: "A row of trousers and shorts" },
      banner: { photo: "banner", alt: "Folded denim in shades of blue" },
    },
    products: [
      { photo: "sweater", title: "Example wool sweater", price: 120, alt: "Two people in knitted sets" },
      { photo: "ribbed-knit", title: "Example ribbed knit", price: 95, alt: "Someone in a taupe ribbed knit" },
      { photo: "crew", title: "Example crew neck", price: 85, alt: "Someone in a black crew neck" },
      { photo: "sweatshirt", title: "Example sweatshirt", price: 68, alt: "Someone in a cream hooded sweatshirt" },
      { photo: "cardigan", title: "Example crochet cardigan", price: 160, alt: "Someone in a mint jacket" },
      { photo: "green-knit", title: "Example green knit", price: 110, alt: "Someone in a soft green suit" },
      { photo: "chunky-knit", title: "Example chunky knit", price: 130, alt: "Someone in a cream knit top" },
      { photo: "striped-tee", title: "Example striped tee", price: 38, alt: "Someone in a white tee" },
    ],
    services: [],
  },
  books: {
    id: "books",
    label: "Books and prints",
    suits: ["books", "products"],
    photos: {
      opening: { photo: "opening", alt: "Three long shelves of books" },
      story: { photo: "story", alt: "A brush loaded with orange ink" },
      about: { photo: "about", alt: "Shelves of books beside a potted plant" },
      banner: { photo: "banner", alt: "Two stacks of books on a shelf" },
    },
    products: [
      { photo: "novel", title: "Example clothbound book", price: 34, alt: "A stack of four hardback books" },
      { photo: "essays", title: "Example hardcover", price: 28, alt: "Three books standing on a shelf" },
      { photo: "paperbacks", title: "Example paperback", price: 18, alt: "Tall stacks of paperbacks" },
      { photo: "poetry", title: "Example small book", price: 16, alt: "A small stack of pink books" },
      { photo: "notebook", title: "Example notebook", price: 14, alt: "A plain notebook with an elastic band" },
      { photo: "botanical-print", title: "Example art print", price: 45, alt: "A framed flower print" },
      { photo: "rose-print", title: "Example botanical print", price: 40, alt: "A framed rose print" },
      { photo: "cards", title: "Example card set", price: 18, alt: "Three flower cards fanned out" },
    ],
    services: [],
  },
  studio: {
    id: "studio",
    label: "Studio and classes",
    suits: ["services"],
    photos: {
      opening: { photo: "opening", alt: "A shelf of pots and mugs" },
      story: { photo: "story", alt: "A clay pot taking shape" },
      about: { photo: "about", alt: "Someone teaching beside a chalkboard" },
      banner: { photo: "banner", alt: "Two mugs side by side" },
    },
    products: [],
    services: [
      { photo: "wheel-lesson", name: "Example one-to-one session", minutes: 60, price: 75, places: 1, alt: "Hands centring clay on a wheel" },
      { photo: "group-class", name: "Example group class", minutes: 120, price: 55, places: 8, alt: "Two people in aprons at a class" },
      { photo: "hand-building", name: "Example workshop", minutes: 180, price: 90, places: 6, alt: "Two hand-made bowls stacked" },
      { photo: "glazing", name: "Example short visit", minutes: 30, price: 25, places: 1, alt: "A pot with fresh glaze running down it" },
    ],
  },
  // Round three (25 November 2026): sets for the food and drink, appointments and enquiries starters.
  food: {
    id: "food",
    label: "Food and drink",
    suits: ["products"],
    photos: {
      opening: { photo: "opening", alt: "A baker carrying a tray of loaves" },
      story: { photo: "story", alt: "A bag of flour" },
      about: { photo: "about", alt: "A plaited loaf" },
      banner: { photo: "banner", alt: "A croissant, a loaf and a bun" },
    },
    products: [
      { photo: "sourdough", title: "Example sourdough loaf", price: 9, alt: "A round crusty loaf" },
      { photo: "coffee", title: "Example coffee beans", price: 19, alt: "A bag of coffee beans" },
      { photo: "olive-oil", title: "Example olive oil", price: 24, alt: "A bottle of oil" },
      { photo: "jam", title: "Example strawberry jam", price: 11, alt: "A jar of strawberry jam" },
      { photo: "loose-tea", title: "Example loose tea", price: 14, alt: "A tin of loose tea" },
      { photo: "chocolate", title: "Example dark chocolate", price: 8, alt: "An opened bar of chocolate" },
      { photo: "country-loaf", title: "Example country loaf", price: 10, alt: "A loaf cut in half" },
      { photo: "baking-chocolate", title: "Example baking chocolate", price: 12, alt: "A bowl of chocolate pieces" },
    ],
    services: [],
  },
  beauty: {
    id: "beauty",
    label: "Salon and beauty",
    suits: ["services"],
    photos: {
      opening: { photo: "opening", alt: "Two armchairs and a lamp in a waiting room" },
      story: { photo: "story", alt: "Hands trimming hair with a comb and scissors" },
      about: { photo: "about", alt: "Someone smiling into an oval mirror" },
      banner: { photo: "banner", alt: "A nail being filed" },
    },
    products: [],
    services: [
      { photo: "cut-and-style", name: "Example cut and style", minutes: 60, price: 65, places: 1, alt: "A stylist cutting a seated client’s hair" },
      { photo: "colour", name: "Example colour", minutes: 120, price: 140, places: 1, alt: "A fan of colour swatches" },
      { photo: "facial", name: "Example facial", minutes: 45, price: 80, places: 1, alt: "A jar of face mask" },
      { photo: "manicure", name: "Example manicure", minutes: 40, price: 45, places: 1, alt: "A hand with painted nails beside a bottle of polish" },
    ],
  },
  made: {
    id: "made",
    label: "Made to order",
    suits: ["products", "services"],
    photos: {
      opening: { photo: "opening", alt: "A woodworker with a plank beside a chair" },
      story: { photo: "story", alt: "A woodworker carrying a plank" },
      about: { photo: "about", alt: "A woodworker holding a measuring tape" },
      banner: { photo: "banner", alt: "A woodworker marking a board" },
    },
    products: [
      { photo: "round-table", title: "Example round table", price: 1400, alt: "A round marble-topped table" },
      { photo: "chair", title: "Example oak chair", price: 420, alt: "A wooden ladder-back chair" },
      { photo: "bench", title: "Example bench", price: 380, alt: "A long bench on black legs" },
      { photo: "wall-shelf", title: "Example wall shelf", price: 160, alt: "A tall open shelf" },
      { photo: "spindle-chair", title: "Example spindle chair", price: 360, alt: "A chair with painted slats" },
      { photo: "stool", title: "Example stool", price: 220, alt: "A small wooden stool" },
      { photo: "pedestal-table", title: "Example pedestal table", price: 980, alt: "A pedestal table under three hanging lamps" },
    ],
    services: [],
  },
};

export const SAMPLE_SET_IDS = Object.keys(SAMPLE_SETS) as SampleSetId[];

/** Where a set's picture is served, under the site's base address. */
export function samplePhotoUrl(set: SampleSetId, photo: string, base = baseUrl()): string {
  return `${base.replace(/\/?$/, "/")}samples/art/${set}/${photo}.webp`;
}

function baseUrl(): string {
  try {
    return (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/";
  } catch {
    return "/";
  }
}

/**
 * The set a shop sees first, from what it sells (the sign-up answer): clothes, shoes and jewellery get Clothing, books
 * and prints get Books and prints, hair and wellness get Salon and beauty, other services Studio and classes, anything
 * else Home goods.
 */
export function sampleSetFor(sells?: string | null): SampleSetId {
  const answer = String(sells || "");
  const kind = shopKind(answer);
  if (answer === "hair" || answer === "wellness") return "beauty";
  if (kind === "services") return "studio";
  if (kind === "books" || answer === "prints" || answer === "art") return "books";
  if (answer === "clothing" || answer === "shoes" || answer === "jewelry") return "clothing";
  return "home";
}

/** The sets that suit a kind of shop, the shop's own first: what the gallery's "Show with" picker offers. */
export function sampleSetsFor(sells?: string | null): SampleSet[] {
  const kind = shopKind(sells);
  const first = sampleSetFor(sells);
  const fits = SAMPLE_SET_IDS.filter((id) => SAMPLE_SETS[id].suits.includes(kind));
  return [first, ...fits.filter((id) => id !== first)].map((id) => SAMPLE_SETS[id]);
}

/**
 * The photos a starter fills its empty picture spots with, in order: the four band photos (opening, story, about,
 * banner), then the set's product or service photos. Starter sections take them in turn (presetContent.ts).
 */
export function samplePhotosFor(sells?: string | null, base?: string): { url: string; alt: string }[] {
  const set = SAMPLE_SETS[sampleSetFor(sells)];
  const roles: SamplePhotoRole[] = ["opening", "story", "about", "banner"];
  const items = [...set.products, ...set.services];
  return [
    ...roles.map((role) => ({ url: samplePhotoUrl(set.id, set.photos[role].photo, base), alt: set.photos[role].alt })),
    ...items.map((item) => ({ url: samplePhotoUrl(set.id, item.photo, base), alt: item.alt })),
  ];
}

/** Display price for a preview card, in the shop's currency (example prices only). */
export function samplePrice(amount: number, currency = "CAD"): string {
  const prefix = currency === "USD" ? "US$" : currency === "CAD" ? "CA$" : `${currency} `;
  return `${prefix} ${amount.toFixed(2)}`;
}
