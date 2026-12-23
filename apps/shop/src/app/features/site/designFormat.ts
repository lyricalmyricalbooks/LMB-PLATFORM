// The version number every saved design carries (Studio, stage one of "change it from the inside", 22 December 2026).
//
// Later stages move whole pages (product page, shop page, header, footer) from fixed settings onto blocks. A design
// saved before such a move has to be recognised and converted, so each design says which shape it was written in:
// `designFormat`. Designs from before this existed carry none and count as 0; 1 is the same shape, only numbered.
//
// To change the shape: raise DESIGN_FORMAT by one and add the step that turns the old shape into the new one. A step
// takes a design and returns a new one; it never changes the design it was given, and must be safe on a half-empty one.

import { designWithProductParts, designWithShopParts } from "./pageParts";

type Step = (design: any) => any;

/** STEPS[n] turns a format-n design into format n + 1. */
const STEPS: Step[] = [
  design => design, // 0 → 1: the number itself
  designWithProductParts, // 1 → 2: the product page's built-in parts become entries in its section list
  designWithShopParts, // 2 → 3: the shop page's Products part, and one section list for the shop and its categories
];

/** The shape this version of the shop reads and writes. */
export const DESIGN_FORMAT = STEPS.length;

/** The format a design was saved in (0 = before designs were numbered). */
export function designFormatOf(design: any): number {
  const n = design?.designFormat;
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * The design in today's shape. One already there comes back as the very same object. One saved by a newer version of
 * the shop (after going back a version) is left alone, number included, so the newer version still recognises it.
 */
export function upgradeDesign(design: any): any {
  if (!design || typeof design !== "object" || Array.isArray(design)) return design;
  const from = designFormatOf(design);
  if (from >= DESIGN_FORMAT) return design;
  let next = design;
  for (const step of STEPS.slice(from)) next = step(next);
  return { ...next, designFormat: DESIGN_FORMAT };
}
