// What a move remembers, in this browser (moveStore.ts): what was found, what the owner chose, how far it got, and
// exactly what it made, so it can carry on after the page closed and be taken back in one go.
import type { OldCollection, OldDetails, OldGroup, OldPost } from "../oldShopApi";
import type { OldPage } from "../oldLinks";
import type { OldShopId } from "./oldShops";
import type { MoveFile } from "./sortFiles";

/** The parts of a move, in the order they come over. Links go last, when there is something to lead to. */
export const PARTS = ["details", "products", "collections", "services", "pages", "posts", "customers", "orders", "giftCards", "discounts", "links"] as const;
export type PartId = (typeof PARTS)[number];

/** Everything the old shop's address told us. */
export interface Found {
  address: string;
  host: string;
  name: string;
  /** A marketplace's own page: nothing can be read from it, so its files are the way. */
  marketplace: boolean;
  details: OldDetails | null;
  /** The products, one file for each part of a big catalog. */
  csvs: string[];
  groups: OldGroup[];
  collections: OldCollection[];
  /** Pages that were really shelves of products: collections of their own, or the page of a collection already here. */
  shelves?: OldCollection[];
  /** The currency its prices are in, when it says. */
  currency?: string;
  pages: OldPage[];
  posts: OldPost[];
  links: string[];
  /** What couldn't be read, for the owner. */
  notes: string[];
}

export interface PartProgress {
  state: "waiting" | "doing" | "done" | "failed";
  done: number;
  of: number;
  /** Why it stopped, in the owner's words. */
  error?: string;
}

export interface MadeProduct {
  id: string;
  title: string;
  photo: string;
  price?: number;
  noPhoto: boolean;
  noPrice: boolean;
  hidden: boolean;
  old: string[];
  /** It couldn't be saved. */
  failed?: boolean;
}

type Note = { email: string; note: string; tags: string[]; name?: string; place?: string; phone?: string };

export interface Made {
  products: MadeProduct[];
  /** Products already in the shop, only linked to. */
  here: { bookId: string; oldPaths: string[] }[];
  collections: { id: string; slug: string; old: string }[];
  services: string[];
  pages: string[];
  posts: string[];
  discounts: string[];
  giftCards: string[];
  notes: { id: string; wrote: string; before: Note | null }[];
  joiners: string[];
  orders: number;
  /** Old page and post addresses and where they lead now, saved with the links at the end. */
  links: { from: string; to: string }[];
  redirects: { from: string; to: string }[];
  /** Blank settings the move filled in. */
  details: { group: "info" | "social" | "design"; field: string; value: string }[];
}

export type MoveStage = "where" | "found" | "files" | "running" | "done" | "undoing" | "undone";

export interface MoveRecord {
  v: 1;
  /** Names the whole run; also the batch past orders are saved under. */
  id: string;
  stage: MoveStage;
  address: string;
  found: Found | null;
  files: MoveFile[];
  who: OldShopId;
  /** Parts, and products by key, the owner left behind. */
  off: PartId[];
  left: string[]; // products by key; pages, posts and collections by leftKey
  /** Photo addresses the old shop no longer answers. */
  broken: string[];
  /** "The people on my mailing list said yes to my emails." */
  consent: boolean;
  /** How many to start with where nothing says. */
  each: number;
  /** The shop's own currency for one of each other currency in the order files. */
  rates: Record<string, number>;
  /** Old prices in another currency: change them ("change") at `priceRate`, or keep the same numbers. */
  prices?: "change" | "keep";
  /** What one of the old currency is worth in the shop's own; 0 until it is known. */
  priceRate?: number;
  /** What the shop sells and whether it takes bookings, as the page knew it when the move began. */
  sells: string | null;
  services: boolean;
  /** The shop was already open when the move began, so everything waits as a draft until the owner says. */
  open: boolean;
  parts: Partial<Record<PartId, PartProgress>>;
  made: Made;
  /** What taking it back left alone, in the owner's words. */
  kept: string[];
}

export const nothingMade = (): Made => ({ products: [], here: [], collections: [], services: [], pages: [], posts: [], discounts: [], giftCards: [], notes: [], joiners: [], orders: 0, links: [], redirects: [], details: [] });

export const newMove = (over: Partial<MoveRecord> = {}): MoveRecord => ({
  v: 1, id: `run-${crypto.randomUUID()}`.slice(0, 40), stage: "where", address: "", found: null, files: [], who: "shopify", off: [], left: [], broken: [], consent: false, each: 1, rates: {},
  sells: null, services: false, open: false, parts: {}, made: nothingMade(), kept: [], ...over,
});
