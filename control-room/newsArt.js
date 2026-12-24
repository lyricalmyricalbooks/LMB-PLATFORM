// The pictures news to shops can wear (messages.js "card"), drawn in Colophon's own shapes, and the pages of a shop's
// admin its button can open. A picture travels inside the message, so a new one here needs no update of the shops.
const INK = "#1f1e1b";
const PAPER = "#ffffff";
const [SKY, MINT, APRICOT, LILAC, DEEP] = ["#b0dcff", "#a9e8c6", "#ffcca2", "#f0c7f9", "#33a868"];
const rect = (x, y, w, h, r, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${more}/>`;
const line = (d, colour = INK, width = 5) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** id: [its name, the tile's colour, the drawing on a 160 by 120 sheet]. */
const DRAWINGS = {
  gift: ["A gift", "sky", rect(28, 44, 104, 66, 14, PAPER) + rect(20, 34, 120, 24, 10, INK) + rect(72, 34, 16, 76, 0, LILAC) + line("M80 32c-6-18-30-20-30-8 0 9 18 10 30 8c12 2 30 1 30-8c0-12-24-10-30 8")],
  shop: ["A shop", "mint", rect(30, 48, 100, 62, 10, PAPER) + `<path d="M34 18h92l12 30H22z" fill="${INK}"/>` + rect(66, 70, 28, 40, 6, APRICOT) + rect(40, 62, 18, 18, 5, SKY) + rect(102, 62, 18, 18, 5, SKY)],
  card: ["A card", "lilac", rect(22, 28, 104, 68, 14, INK) + rect(22, 44, 104, 14, 0, APRICOT) + rect(34, 72, 36, 10, 5, PAPER) + dot(122, 88, 22, MINT) + line("M112 88l7 7 13-14")],
  parcel: ["A parcel", "apricot", rect(30, 34, 100, 76, 12, PAPER) + rect(30, 34, 100, 22, 10, INK) + rect(72, 34, 16, 40, 0, SKY) + rect(42, 88, 34, 9, 4.5, MINT)],
  people: ["People", "sky", dot(56, 44, 20, INK) + `<path d="M22 110c0-24 14-38 34-38s34 14 34 38z" fill="${PAPER}"/>` + dot(110, 52, 16, APRICOT) + `<path d="M98 110c0-16-4-24-10-30 6-6 13-8 22-8 18 0 30 14 30 38z" fill="${INK}"/>`],
  calendar: ["A calendar", "mint", rect(28, 24, 104, 86, 14, PAPER) + rect(28, 24, 104, 24, 12, INK) + rect(42, 60, 18, 14, 5, SKY) + rect(71, 60, 18, 14, 5, APRICOT) + rect(100, 60, 18, 14, 5, SKY) + rect(42, 84, 18, 14, 5, LILAC) + rect(71, 84, 18, 14, 5, SKY)],
  picture: ["A picture", "apricot", rect(24, 22, 112, 84, 14, PAPER) + rect(34, 32, 92, 64, 8, SKY) + dot(104, 48, 9, APRICOT) + `<path d="M34 96l28-34 20 22 12-12 32 24z" fill="${DEEP}"/>`],
  chart: ["Sales going up", "lilac", rect(26, 74, 22, 36, 7, PAPER) + rect(56, 56, 22, 54, 7, PAPER) + rect(86, 38, 22, 72, 7, PAPER) + rect(116, 18, 22, 92, 7, INK)],
};
const drawn = (body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">${body}</svg>`)}`;
export const NEWS_ART = Object.freeze(Object.entries(DRAWINGS).map(([id, [name, tint, body]]) => Object.freeze({ id, name, tint, src: drawn(body) })));

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const MAX_PHOTO = 200_000; // letters in the address: about 150 KB
/** A drawing's id, or the owner's own photo, as { picture, tint }; null for anything else. */
export function newsPicture(asked) {
  const art = NEWS_ART.find((a) => a.id === asked);
  if (art) return { picture: art.src, tint: art.tint };
  return typeof asked === "string" && asked.length <= MAX_PHOTO && PHOTO.test(asked) ? { picture: asked, tint: "sky", photo: true } : null;
}

/** Pages of a shop's admin a button can open: `id` is the admin's own name for the page (its Dashboard.tsx). */
export const SHOP_PLACES = Object.freeze([
  ["catalog", "Products"], ["orders", "Orders"], ["design", "Online store"], ["customers", "Customers"], ["bookings", "Bookings"], ["giftCards", "Gift cards"], ["discounts", "Discounts"],
  ["newsletter", "Newsletter"], ["searchCheck", "Search"], ["collections", "Collections"], ["reviews", "Reviews"], ["analytics", "Analytics"], ["helper", "Helper"], ["help", "Help"],
].map(([id, words]) => Object.freeze({ id, words })));
