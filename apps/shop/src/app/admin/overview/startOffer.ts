// "What do you sell?" on the new way to start a shop (Julian's approved design, 27 December 2026), for a shop that
// sign-up never asked: the same question and the same eight tiles as sign-up (signup/kinds.js), saved as the shop's own
// answers (offerStage.ts). A mix of things and times people book makes a shop doing both. Pure: StartOffer.tsx draws it.
import { sellsBooks, sellsServices } from "../../../shared/shopSells";
import { TYPE_GROUPS, type TypeGroupId } from "../../../shared/productTypes";
import { OTHER_SERVICE, goodsSellsFor, otherWords, type OfferMarker } from "../offerStage";
import { groupsFor } from "../productGroups";
import { shopKindOf, type LeadSide } from "../servicesSetup";

export type StartPick = "clothing" | "home" | "food" | "furniture" | "books" | "beauty" | "classes" | "other";
export const START_PICKS: readonly { id: StartPick; label: string; groups?: readonly TypeGroupId[]; services?: readonly string[] }[] = [
  { id: "clothing", label: "Clothing", groups: ["clothing"] },
  { id: "home", label: "Homeware", groups: ["home"] },
  { id: "food", label: "Food and drink", groups: ["food"] },
  { id: "furniture", label: "Furniture", groups: ["home"] },
  { id: "books", label: "Books and prints", groups: ["books", "art"] },
  { id: "beauty", label: "Hair and beauty", services: ["hair"] },
  { id: "classes", label: "Classes", services: ["lessons", "fitness"] },
  { id: "other", label: "Something else" },
];
const TILE = new Map(START_PICKS.flatMap((p) => [...(p.id === "furniture" ? [] : p.groups ?? []), ...(p.services ?? [])].map((x) => [x as string, p.id] as const)));
const tileFor = (x: string): StartPick => TILE.get(x) ?? "other";

export type StartOfferAnswers = {
  picks: StartPick[];
  /** Books and prints: books, zines or comics are among them, which turns the book tools on. */
  books: boolean;
  /** Something else: people book a time for it. */
  booked: boolean;
  /** Something else, in the owner's own words. */
  words: string;
};
type Doc = { sells?: string | null; publishes?: string | null; sellsProducts?: boolean; leadSide?: string | null; productGroups?: unknown; otherSells?: unknown; otherService?: unknown } | null | undefined;
const saysNow = (doc: Doc) => doc?.sells || doc?.publishes || null;
const groupsNow = (doc: Doc): TypeGroupId[] => (Array.isArray(doc?.productGroups) && doc.productGroups.length ? groupsFor(doc as any) : []);

export const isBooked = (pick: StartPick, a: Pick<StartOfferAnswers, "booked">) => pick === "beauty" || pick === "classes" || (pick === "other" && a.booked);

/** What the shop already says it sells, on the tiles. A kind without a tile of its own is Something else, by its name. */
export function startOfferFrom(doc: Doc): StartOfferAnswers {
  const says = saysNow(doc), kind = shopKindOf(doc), service = kind === "products" ? null : says!;
  const groups = kind === "services" ? [] : groupsNow(doc);
  const on = new Set<StartPick>([...groups.map(tileFor), ...(service ? [tileFor(service)] : [])]);
  const unnamed = TYPE_GROUPS.filter((g) => groups.includes(g.id) && tileFor(g.id) === "other").map((g) => g.name).join(", ");
  const booked = !!service && tileFor(service) === "other";
  return {
    picks: START_PICKS.map((p) => p.id).filter((id) => on.has(id)),
    books: kind !== "products" || !groups.includes("art") || groups.includes("books") || (!!says && sellsBooks(says)),
    booked,
    words: otherWords(booked ? doc?.otherService : doc?.otherSells) || (booked ? "" : unnamed),
  };
}

/** The one write the page makes. What the shop said before is kept where its tile is still picked. */
export function startOfferChange(a: StartOfferAnswers, doc: Doc, at: string): {
  sells: string; sellsProducts?: boolean; leadSide?: LeadSide; productGroups?: TypeGroupId[]; otherSells?: string; otherService?: string; offer: OfferMarker;
} {
  const says = saysNow(doc), picks = START_PICKS.filter((p) => a.picks.includes(p.id));
  const things = picks.filter((p) => !isBooked(p.id, a)), booked = picks.filter((p) => isBooked(p.id, a));
  const before = groupsNow(doc).filter((g) => tileFor(g) === "other");
  const groups = new Set(things.flatMap((p) => (p.id === "other" ? before : p.id === "books" && !a.books ? ["art" as const] : p.groups ?? [])));
  const productGroups = TYPE_GROUPS.map((g) => g.id).filter((id) => groups.has(id));
  const words = otherWords(a.words), thing = things.some((p) => p.id === "other") ? words : "", service = booked.some((p) => p.id === "other") ? words : "";
  const own = { ...(thing || doc?.otherSells ? { otherSells: thing } : {}), ...(service || doc?.otherService ? { otherService: service } : {}), offer: { at } };
  if (!booked.length) {
    const goods = things.some((p) => p.id === "books") && a.books ? (says && sellsBooks(says) ? says : "books") : goodsSellsFor(productGroups);
    return { sells: goods, ...(doc?.sellsProducts ? { sellsProducts: false } : {}), productGroups, ...own };
  }
  const sells = says && sellsServices(says) && booked.some((p) => p.id === tileFor(says)) ? says : booked[0].services?.[0] ?? OTHER_SERVICE;
  if (!things.length) return { sells, ...(doc?.sellsProducts ? { sellsProducts: false } : {}), ...own };
  // The side with more picks leads, bookings on a tie, as at sign-up.
  return { sells, sellsProducts: true, leadSide: things.length > booked.length ? "products" : "services", ...(productGroups.length ? { productGroups } : {}), ...own };
}

/** Skip: never asked again. A shop that has said nothing yet sells "other", as when sign-up's question is skipped. */
export const startOfferSkip = (doc: Doc, at: string) => ({ ...(saysNow(doc) ? {} : { sells: "other" }), offer: { at } });
