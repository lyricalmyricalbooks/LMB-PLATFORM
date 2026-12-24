// The pictures news to shops can wear (messages.js "card"), drawn in Colophon's own shapes, and the pages of a shop's
// admin its button can open. A picture travels inside the message, so a new one here needs no update of the shops.
import { ARTWORK, artSrc } from "./artwork.js";

export const NEWS_ART = Object.freeze(ARTWORK.map((art) => Object.freeze({ ...art, src: artSrc(art.id, art.tint) })));
/** The first set's names, still asked for by what was written before the shared set (artwork.js). */
const OLD = { shop: "store", picture: "frame", chart: "coins" };

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const MAX_PHOTO = 200_000; // letters in the address: about 150 KB
/** A drawing's id, or the owner's own photo, as { picture, tint }; null for anything else. */
export function newsPicture(asked) {
  const art = NEWS_ART.find((a) => a.id === (Object.hasOwn(OLD, String(asked)) ? OLD[asked] : asked));
  if (art) return { picture: art.src, tint: art.tint };
  return typeof asked === "string" && asked.length <= MAX_PHOTO && PHOTO.test(asked) ? { picture: asked, tint: "sky", photo: true } : null;
}

/** Pages of a shop's admin a button can open: `id` is the admin's own name for the page (its Dashboard.tsx). */
export const SHOP_PLACES = Object.freeze([
  ["catalog", "Products"], ["orders", "Orders"], ["design", "Online store"], ["customers", "Customers"], ["bookings", "Bookings"], ["giftCards", "Gift cards"], ["discounts", "Discounts"],
  ["newsletter", "Newsletter"], ["searchCheck", "Search"], ["collections", "Collections"], ["reviews", "Reviews"], ["analytics", "Analytics"], ["helper", "Helper"], ["help", "Help"],
].map(([id, words]) => Object.freeze({ id, words })));
