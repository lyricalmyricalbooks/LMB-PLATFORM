// Which website stands beside each page of the opener before the owner picks one: the starter made for what they sell,
// when the control room offers it. Pure.
import type { OfferAnswers } from "../offerStage";
import { goodsSellsFor } from "../offerStage";
import type { StarterChoice } from "../lookGallery";
import { startersForKind } from "../websiteChoice";

const MADE_FOR: Record<string, { id: string; words: string }> = {
  books: { id: "juniper-catalogue", words: "books and prints" },
  art: { id: "juniper-catalogue", words: "books and prints" },
  clothing: { id: "aurel-editorial", words: "clothing and design" },
  bags: { id: "aurel-editorial", words: "clothing and design" },
  shoes: { id: "aurel-editorial", words: "clothing and design" },
  jewelry: { id: "aurel-editorial", words: "clothing and design" },
  food: { id: "starter-larder", words: "food and drink" },
  home: { id: "starter-gallery", words: "homeware" },
  beauty: { id: "juniper-slow-season", words: "calm, seasonal ranges" },
};
const SALON = { id: "starter-salon", words: "appointments" };
const WORKSHOP = { id: "starter-workshop", words: "classes and workshops" };

/** The website shown for these answers, and what it was made for ("" when it is only the first one offered). */
export function starterForOffer(a: OfferAnswers, choice?: StarterChoice): { id: string | null; words: string; sells: string } {
  const offered = startersForKind(a.kind, choice);
  const services = a.kind === "services" || (a.kind === "both" && a.lead === "services");
  const first = a.books || a.groups.includes("books") ? "books" : a.groups.find((g) => MADE_FOR[g]);
  const want = services ? (["lessons", "fitness", "studio"].includes(a.does) ? WORKSHOP : SALON) : first ? MADE_FOR[first] : null;
  const sells = services || a.kind === "both" ? a.does || "services" : a.books ? "books" : goodsSellsFor(a.groups);
  if (want && offered.includes(want.id)) return { ...want, sells };
  return { id: offered[0] ?? null, words: "", sells };
}
