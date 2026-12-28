import { ADDRESS_LANGUAGE } from "./languageAddress";
import type { SiteSettings } from "./types";
import { RISO_NOIR_ID, RISO_NOIR_TOKENS } from "./risoNoir";
import { STARTING_BOOK_MENUS } from "../../../shared/shopSells";
import { fillerTile } from "./fillerTile";
import { smallPhotoUrl } from "./photoSources";

// The stock photo a product with no photo showed before 1 December 2026. Since then the filler tile (fillerTile.ts) shows
// instead; a design that saved this exact address as its own picture is read as having none.
export const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1763747996545-8905244bc31a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg";

// Social links used until the owner saves their own (Studio › Style › Footer › Social links).
/** No social account is invented for a shop: the link appears once the owner adds theirs (Studio › Style › Footer & social links). */
/** The made-up account the starting design used to carry; a shop still showing it is read as having none. */
export const PLACEHOLDER_INSTAGRAM = "https://www.instagram.com/yourpress";

export const CATEGORIES = STARTING_BOOK_MENUS[0];
/** The starting menu before 14 November 2026: still recognised as untouched (admin/sells.ts). */
export const LEGACY_CATEGORIES = STARTING_BOOK_MENUS[1];

export const DEFAULT_SETTINGS: SiteSettings = {
  // First paint (before Firestore answers) already wears the Riso Noir tokens.
  design: { ...RISO_NOIR_TOKENS, themeLibraryPreset: RISO_NOIR_ID } as any,
};

/** The shop as last read, kept apart per language (languageAddress.ts). */
export const SITE_CACHE_KEY = `site-bootstrap-v1${ADDRESS_LANGUAGE ? `-${ADDRESS_LANGUAGE}` : ""}`;

/**
 * The picture shown for a product with no photo: the owner's own (Studio › Style › Product cards & grid), else the filler
 * tile in the website's colours, with an outline of the product's kind when `product` is given.
 */
export const placeholderImage = (design?: any, product?: any): string => {
  const own = design?.placeholderImageUrl;
  return own && own !== DEFAULT_IMAGE ? own : fillerTile(design, typeof product?.kind === "string" ? product.kind : null);
};

/** A suggested product's photo at about `width` px, or the picture above when it has none: never an empty box. */
export const pickPhoto = (design: any, product: any, width?: number): string =>
  product?.photos?.[0]?.url ? smallPhotoUrl(product.photos[0], width) : placeholderImage(design, product);
