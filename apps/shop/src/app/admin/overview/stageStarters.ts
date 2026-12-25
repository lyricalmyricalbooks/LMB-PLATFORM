// Which website stands beside each page of the opener before the owner picks one: the starter made for what they sell,
// when the control room offers it. Pure.
import type { OfferAnswers } from "../offerStage";
import { goodsSellsFor } from "../offerStage";
import type { StarterChoice } from "../lookGallery";
import { startersForKind } from "../websiteChoice";

type Made = { id: string; words: string };
/** The websites that fit each kind of goods, best first: the first one the control room offers is shown. */
const CLOTHES: Made[] = [{ id: "starter-wardrobe", words: "clothing" }, { id: "aurel-editorial", words: "bags and clothing" }, { id: "starter-denim", words: "jeans and workwear" }];
const BAGS: Made[] = [{ id: "aurel-editorial", words: "bags and accessories" }];
const MADE_FOR: Record<string, Made[]> = {
  books: [{ id: "starter-photobooks", words: "books and prints" }, { id: "juniper-catalogue", words: "paper goods" }],
  art: [{ id: "starter-gallery", words: "art and prints" }, { id: "starter-riso", words: "prints and posters" }],
  clothing: CLOTHES, shoes: CLOTHES, bags: BAGS, jewelry: BAGS,
  food: [{ id: "starter-larder", words: "food and drink" }],
  home: [{ id: "starter-homeware", words: "cups, bowls and things for the home" }, { id: "starter-residence", words: "furniture and homeware" }, { id: "juniper-slow-season", words: "candles and homeware" }],
  beauty: [{ id: "starter-ritual", words: "beauty" }, { id: "juniper-slow-season", words: "candles and gifts" }],
};
const SALON = { id: "starter-salon", words: "appointments" };
const WORKSHOP = { id: "starter-workshop", words: "classes and workshops" };

/** The website shown for these answers, and what it was made for ("" when it is only the first one offered). */
export function starterForOffer(a: OfferAnswers, choice?: StarterChoice): { id: string | null; words: string; sells: string } {
  const offered = startersForKind(a.kind, choice);
  const services = a.kind === "services" || (a.kind === "both" && a.lead === "services");
  const first = a.books || a.groups.includes("books") ? "books" : a.groups.find((g) => MADE_FOR[g]);
  const wants = services ? [["lessons", "fitness", "studio"].includes(a.does) ? WORKSHOP : SALON] : first ? MADE_FOR[first] : [];
  const want = wants.find((w) => offered.includes(w.id));
  const sells = services || a.kind === "both" ? a.does || "services" : a.books ? "books" : goodsSellsFor(a.groups);
  if (want) return { ...want, sells };
  return { id: offered[0] ?? null, words: "", sells };
}
