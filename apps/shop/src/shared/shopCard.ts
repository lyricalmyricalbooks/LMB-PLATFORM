// The shop card (Customers › Shop card): one card for each customer, shown on their phone and scanned at the till. How it
// looks is the shop's choice and public (settings/website `shopCard`); whose card a code belongs to is only on the server
// (functions/customerCards.js). Pure: no Firebase, no DOM.

/** Colours an owner picks from; any other colour is theirs to choose. */
export const CARD_COLOURS = [
  { value: "#1f4a3c", label: "Fern" }, { value: "#c2532c", label: "Clay" }, { value: "#24405e", label: "Night" },
  { value: "#f3c9dc", label: "Rose" }, { value: "#f4d98b", label: "Butter" }, { value: "#1f1e1b", label: "Ink" },
] as const;
/** The drawings a card can wear (features/site/shopcard/CardPicture.tsx draws them), or the shop's own picture's address. */
export const CARD_PICTURES = ["tiles", "leaves", "waves", "shelf"] as const;
export type CardPicture = (typeof CARD_PICTURES)[number];
export type CardShows = { points: boolean; gift: boolean; visit: boolean; plan: boolean };
export type CardSpeaks = { points: boolean; reward: boolean; nearby: boolean };
export type ShopCard = {
  on: boolean; colour: string; picture: string; shows: CardShows;
  /** Offer it on the thank-you page, and in the email that says an order is confirmed. */
  afterPay: boolean; inReceipts: boolean;
  /** What a card in a phone's wallet says by itself: more points, a reward earned, and that the shop is close by. */
  speaks: CardSpeaks;
  /** Where the shop stands, looked up when "nearby" is switched on; `of` is the address it was looked up for. */
  place: { lat: number; lng: number; of: string } | null;
};

const HEX = /^#[0-9a-f]{6}$/;
const ownPicture = (value: unknown) => typeof value === "string" && value.length <= 2000 && /^https:\/\/[^\s"'()<>\\]+$/.test(value);

/** What is saved, made whole: a card nobody has set up is off, in fern green with the tiles. */
export function cleanShopCard(raw: any): ShopCard {
  const colour = String(raw?.colour || "").toLowerCase(), shows = raw?.shows || {}, speaks = raw?.speaks || {}, place = raw?.place;
  return {
    on: raw?.on === true,
    colour: HEX.test(colour) ? colour : CARD_COLOURS[0].value,
    picture: CARD_PICTURES.includes(raw?.picture) || ownPicture(raw?.picture) ? raw.picture : CARD_PICTURES[0],
    shows: { points: shows.points !== false, gift: shows.gift !== false, visit: shows.visit === true, plan: shows.plan === true },
    afterPay: raw?.afterPay !== false,
    inReceipts: raw?.inReceipts !== false,
    speaks: { points: speaks.points !== false, reward: speaks.reward !== false, nearby: speaks.nearby === true },
    place: Number.isFinite(place?.lat) && Number.isFinite(place?.lng) && place.of ? { lat: place.lat, lng: place.lng, of: String(place.of).slice(0, 300) } : null,
  };
}

/** The shop's address in one line (Settings › General › Location), or "" when it has no street to stand on. */
export function shopAddressLine(location: any): string {
  const part = (key: string) => String(location?.[key] || "").replace(/\s+/g, " ").trim();
  return part("street") && part("city") ? ["street", "city", "state", "zip", "country"].map(part).filter(Boolean).join(", ") : "";
}

/** A note to phones: this long at most, and one a week. */
export const NOTE_MAX = 120;
export const NOTE_EVERY_DAYS = 7;
/** Who a note goes to. "away": no scan at the counter for this many days. */
export const NOTE_TO = ["all", "nearly", "away"] as const;
export const NOTE_AWAY_DAYS = 60;
export type NoteTo = (typeof NOTE_TO)[number];
/** Close to a reward: three quarters of the way there. */
export const nearlyThere = (points: number, rewardPoints: number): boolean => rewardPoints > 0 && points < rewardPoints && points >= rewardPoints * 0.75;

/** How bright a colour looks, 0 to 1 (WCAG relative luminance). */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const LIGHT = "#ffffff", DARK = "#1f1e1b";
/** The words' colour on a card: whichever of white and ink reads better. */
export function cardInk(colour: string): string {
  const bg = luminance(colour), against = (hex: string) => { const l = luminance(hex); return (Math.max(l, bg) + 0.05) / (Math.min(l, bg) + 0.05); };
  return against(LIGHT) >= against(DARK) ? LIGHT : DARK;
}

/** What a card can say, for whoever draws it: the account's page and Google Wallet's card say the same things. */
export type CardFacts = {
  points: { balance: number; rewardMinor: number } | null; giftMinor: number;
  name: string; visit: string; plan: string;
};
export type CardLine = { label: string; value: string };
/** The shop's own words for each line, in the customer's language; `off` holds {amount}, and so does `ready`: a reward was earned. */
export type CardWords = Record<"name" | "points" | "reward" | "off" | "gift" | "visit" | "plan" | "ready", string>;
/** The corner's figure, and up to three lines under the picture. */
export function cardLines(shows: CardShows, facts: CardFacts, words: CardWords, money: (minor: number) => string, when: (iso: string) => string): { top: CardLine | null; lines: CardLine[] } {
  const points = shows.points ? facts.points : null;
  return {
    top: points ? { label: words.points, value: String(points.balance) } : null,
    lines: [
      { label: words.name, value: facts.name },
      { label: words.reward, value: points ? words.off.replace("{amount}", () => money(points.rewardMinor)) : "" },
      { label: words.visit, value: shows.visit && facts.visit ? when(facts.visit) : "" },
      { label: words.gift, value: shows.gift && facts.giftMinor > 0 ? money(facts.giftMinor) : "" },
      { label: words.plan, value: shows.plan ? facts.plan : "" },
    ].filter((line) => line.value).slice(0, 3),
  };
}

/** No 0, 1, I or O, so a code read aloud is never mistaken. Capitals only: a scanner types them whatever its keyboard. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const LENGTH = 20;
/** A new card's code from twenty random bytes: 100 bits, so one can't be guessed. */
export const cardCodeFrom = (bytes: ArrayLike<number>): string => `CARD-${Array.from({ length: LENGTH }, (_, i) => ALPHABET[bytes[i] % 32]).join("")}`;
/** A scanned or typed card code as it is kept, or "" when it is something else (a barcode, a product's name). */
export function cleanCardCode(raw: unknown): string {
  const text = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return new RegExp(`^CARD[${ALPHABET}]{${LENGTH}}$`).test(text) ? `CARD-${text.slice(4)}` : "";
}
