// The kinds of card on the link page as the owner reads them (LinkPageEditor.tsx), and small pure rules for the editor.
import { AlignLeft, CalendarDays, Clock, GraduationCap, Mail, Gift, Image, Link2, Package, Share2, CalendarCheck, type LucideIcon } from "lucide-react";
import { cardDays, type LinkCard, type LinkCardKind, type LinkLayout } from "../../shared/linkPage";
import { productSlugOf } from "../lib/productHref";
import type { BoardTone } from "./riso/board";
import type { PickOption } from "./studio/pickers";

export const KINDS: Record<LinkCardKind, { name: string; about: string; icon: LucideIcon; tone: BoardTone; /** Only ever one of these. */ once?: boolean }> = {
  top: { name: "Big card on top", about: "One thing you want seen first, with a large photo.", icon: Image, tone: "apricot", once: true },
  products: { name: "Products", about: "Photo and price from the shop. Sold out ones leave.", icon: Package, tone: "mint" },
  services: { name: "Things to book", about: "Each with its price and next free time.", icon: CalendarCheck, tone: "sky" },
  events: { name: "Events", about: "What's on next. Sold out and past ones leave.", icon: CalendarDays, tone: "lilac", once: true },
  classes: { name: "Classes", about: "The next dates with places left. Full ones leave.", icon: GraduationCap, tone: "sky", once: true },
  signup: { name: "Email sign-up", about: "People join your newsletter right there.", icon: Mail, tone: "apricot", once: true },
  link: { name: "A link", about: "Any page of your shop, or another website.", icon: Link2, tone: "mint" },
  social: { name: "Social accounts", about: "The accounts saved in Settings.", icon: Share2, tone: "lilac", once: true },
  gifts: { name: "Gift cards and memberships", about: "Shown only while the shop sells them.", icon: Gift, tone: "apricot", once: true },
  hours: { name: "Hours and place", about: "When you're open and where to find you.", icon: Clock, tone: "sky", once: true },
  text: { name: "Something else", about: "Your own words, with or without a photo.", icon: AlignLeft, tone: "mint" },
};
export const KIND_ORDER: LinkCardKind[] = ["top", "products", "services", "classes", "events", "link", "signup", "social", "gifts", "hours", "text"];
export const LAYOUTS: { id: LinkLayout; name: string }[] = [{ id: "list", name: "List" }, { id: "tiles", name: "Tiles" }, { id: "photo", name: "Big photo" }];

/** The card's name in the list: the owner's own words, else what it opens, else its kind. */
export const cardName = (card: LinkCard, opens = ""): string => card.title || (card.kind === "link" || card.kind === "top" ? opens : "") || KINDS[card.kind].name;

/** What is missing from a card, in words the owner can act on; "" when it is ready. `gone` = what it opens left the shop. */
export function cardProblem(card: LinkCard, gone: boolean): string {
  if (card.kind === "link" || card.kind === "top") return !card.to ? "Pick what it opens" : gone ? "What it opens is gone" : "";
  if (card.kind === "text") return card.title || card.note || card.photo ? "" : "Nothing written yet";
  return "";
}

const dayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** When a card shows, for the list: "" when it always does. `today` is the shop's own day. */
export function cardWhen(card: Pick<LinkCard, "from" | "until">, today: string): string {
  const days = cardDays(card, today);
  if (days === "over") return `Stopped showing after ${dayName(card.until)}`;
  if (days === "soon") return `Shows from ${dayName(card.from)}`;
  return card.until ? `Shows until ${dayName(card.until)}` : "";
}

/** The list with one card moved up (-1) or down (1). */
export function movedCard<T>(list: T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The place in the shop an address opens. A product is known by its own name, whichever of the shop's two product addresses it was saved with. */
export function placeOf(to: string, places: PickOption[]): PickOption | undefined {
  const slug = productSlugOf(to);
  return places.find((o) => o.value === to) ?? (slug ? places.find((o) => productSlugOf(o.value) === slug) : undefined);
}
