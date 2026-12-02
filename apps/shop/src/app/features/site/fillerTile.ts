// The filler tile (plan "Starters on a real shop", part 3, 1 December 2026). A product with no photo used to show one
// stock photo (a dark blurry plant, chosen long ago for books) on every website, which read as a mistake on a bakery or a
// clothing shop. It now shows a calm drawn tile in the website's own colours: a soft tint of the page colour with a thin
// outline of the kind of product in the middle, so a new shop's grid looks finished in day and night. An owner can still
// set their own picture (Studio › Style › Product cards & grid › Image shown for products with no photo).
import { mixColors } from "./colorSchemes";
import { RISO_NOIR_TOKENS } from "./risoNoir";

type Outline = string;

// Outlines on a 24 × 24 grid, drawn with a round 1.25 stroke (no fill).
const PICTURE: Outline = '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5.5-5L7 19"/>';
const OUTLINES: Record<string, Outline> = {
  book: '<path d="M12 6.5C10.3 5.2 8 4.5 4 4.5v13c4 0 6.3.7 8 2 1.7-1.3 4-2 8-2v-13c-4 0-6.3.7-8 2z"/><path d="M12 6.5v13"/>',
  clothing: '<path d="M9 3.5L4 6l1.5 4.2L8 9.4V20.5h8V9.4l2.5.8L20 6l-5-2.5c-.4 1.4-1.6 2.3-3 2.3S9.4 4.9 9 3.5z"/>',
  shoes: '<path d="M3 17.5v-6.2l3.2-.8 2.6 2.8 4.2 1.2 5.4.9a2.4 2.4 0 0 1 2.1 2.4v.7H3z"/><path d="M3 20h18"/>',
  jewelry: '<circle cx="12" cy="14.5" r="6"/><path d="M9.6 4h4.8l1.6 2.4L12 9.2 8 6.4z"/>',
  art: PICTURE,
  music: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/>',
  other: '<path d="M3.5 7.8L12 3.5l8.5 4.3v8.4L12 20.5l-8.5-4.3z"/><path d="M3.5 7.8L12 12l8.5-4.2M12 12v8.5"/>',
};
OUTLINES.ebook = OUTLINES.book;

/** The outline drawn for `kind` (a product's own `kind`); a product without one gets the plain picture outline. */
export function fillerOutline(kind?: string | null): Outline {
  return (kind && OUTLINES[kind]) || PICTURE;
}

/** The tile's two colours, from the website's page and text colours: a soft tint, and a quiet outline. */
export function fillerColors(design: any): { tile: string; line: string } {
  const page = design?.backgroundColor || RISO_NOIR_TOKENS.backgroundColor;
  const text = design?.textColor || RISO_NOIR_TOKENS.textColor;
  return { tile: mixColors(text, page, 0.06), line: mixColors(text, page, 0.36) };
}

/** The filler tile as a picture address (an inline drawing, so it needs no file and no request). */
export function fillerTile(design: any, kind?: string | null): string {
  const { tile, line } = fillerColors(design);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="${tile}"/>`
    + `<g transform="translate(252 252) scale(4)" fill="none" stroke="${line}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${fillerOutline(kind)}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** True for a picture address that is a filler tile (never sent to search engines or feeds as a product photo). */
export const isFillerTile = (url: unknown): boolean => typeof url === "string" && url.startsWith("data:image/svg+xml");
