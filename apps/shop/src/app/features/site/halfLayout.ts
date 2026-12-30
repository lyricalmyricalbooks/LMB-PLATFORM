// "Half and half" (29 December 2026): every screen is two equal halves, a picture or a colour on one side and a ruled list on the
// other. The Products part (`gridStyle: "halves"`), Columns (`cardStyle: "halves"`), the shop page (`shopPageLayout: "halves"`), a
// product's page (`pdpLayout: "halves"`), the bag and the checkout share it. CSS: styles/page-looks.css `.fm-hv*`.
import { bandInk, bandColours, categoryBand, productColour } from "./bandLayout";
import { openingPhoto } from "./headerOnPhoto";
import { photosOnTop, productPageLayout } from "./productPageStyle";
import { shopPageLayout } from "./cardTypography";
import { slugify } from "./storeMenu";

export type HalfSide = "left" | "right";
export const halfSide = (settings: any): HalfSide => (settings?.leadSide === "right" ? "right" : "left");

/** The home page's opening in halves: which side its picture is on, or null for any other opening. */
export function halfOpening(design: any): HalfSide | null {
  const first = openingPhoto(design);
  return first && [first.settings?.gridStyle, first.settings?.cardStyle].includes("halves") ? halfSide(first.settings) : null;
}

/** The colour a page's picture half opens on, so the header above it takes the same one from the first moment ("" = a plain page). */
export function halfColour(design: any, look: any, path: string, products: any[]): string {
  const [, kind, slug] = /\/(collections|books|products)\/([^/?#]+)/.exec(path) || [];
  if (!kind) return "";
  if (kind === "collections") {
    if (shopPageLayout(look) !== "halves") return "";
    const category = ((design?.categories || []) as any[]).find((c) => slugify(String((typeof c === "string" ? c : c?.name) ?? "")) === slug);
    const at = category ? categoryBand(design, category) : 0;
    return bandColours(design)[Math.max(0, at)];
  }
  if (productPageLayout(look) !== "halves" || photosOnTop(look)) return "";
  const product = (products || []).find((b) => b?.slug === slug || b?.id === slug || slugify(String(b?.title || "")) === slug);
  return product ? productColour(design, product) : "";
}

/** The two colours the header's half reads: the picture's own, and words that read on it. */
export const halfVars = (colour: string, design: any): Record<string, string> => ({ "--half": colour, "--half-ink": bandInk(colour, design) });

/** The short word at the start of a row: the product's category, or nothing while the owner leaves it out. */
export const rowLabel = (product: any): string => String(product?.categories?.[0] ?? product?.category ?? "").trim();
