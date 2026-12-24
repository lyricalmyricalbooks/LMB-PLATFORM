// One style for the whole website (big designer plan, stage 8, 24 December 2026): what the Look panel sets once and every page
// follows, and which parts were given a look of their own by hand. A part's own look always stays until the owner presses
// "Match the rest", so changing the website's style never undoes work done on one part.
import { writeDesignValue } from "../../features/site/designModel";
import { OWN_SCHEME_ID } from "../../features/site/colorSchemes";
import { sectionEntries, updateSectionsById } from "./studioWorkflow";
import type { Section } from "./studioModel";

/** The product rows that keep a photo shape of their own setting, beside the shop page's. */
const SHAPED = new Set(["ProductShowcaseGridSection", "ProductGridHeaderSection"]);

/** Product photos in one shape: the shop page and every row of products, but not a row given another shape by hand since. */
export function applyPhotoShape(design: any, shape: string): any {
  const was = design?.onePhotoShape ? design.imageAspectRatio : null;
  const ids = sectionEntries(design).flatMap(e => e.sections).filter(s => SHAPED.has(s.type) && (was === null || (s.settings?.imageAspectRatio ?? was) === was)).map(s => s.id);
  const next = writeDesignValue(design, "imageAspectRatio", shape);
  return { ...updateSectionsById(next, ids, s => ({ ...s, settings: { ...s.settings, imageAspectRatio: shape } })), onePhotoShape: true };
}

/** What every part so far agrees on: capitals or not, and how openings draw their buttons. */
const agreed = (sections: any[], key: string): unknown => {
  const all = new Set(sections.map(s => s.settings?.[key]).filter(v => v !== undefined && v !== ""));
  return all.size === 1 ? [...all][0] : undefined;
};

/** A part just added, in the website's own style. */
export const inSiteStyle = <T extends { type: string; settings: any }>(design: any, section: T): T => {
  const parts = sectionEntries(design || {}).flatMap(e => e.sections), settings = { ...section.settings };
  if (design?.onePhotoShape && SHAPED.has(section.type) && design.imageAspectRatio) settings.imageAspectRatio = design.imageAspectRatio;
  // A website whose page titles aren't in capitals doesn't get a part that shouts (older parts are capitals until told not to be).
  const capitals = agreed(parts, "textTransform") ?? (design?.pageTitleUppercase === false ? "none" : undefined), links = agreed(parts.filter(s => s.type === section.type), "linkStyle");
  if (capitals && settings.textTransform === undefined) settings.textTransform = capitals;
  if (links && settings.linkStyle === undefined) settings.linkStyle = links;
  return { ...section, settings };
};

/** Settings that make a part stop following the website. No starter sets one, so each was a choice made by hand. */
const BY_HAND: { what: string; keys: string[] }[] = [
  { what: "letters", keys: ["headingFontOverride", "bodyFontOverride", "titleFont", "accentFont"] },
  { what: "colours", keys: ["bgColor", "bgGradientFrom", "bgGradientTo", "sectionBackground", "headingColor", "bodyColor", "headingGradientFrom", "headingGradientTo"] },
  { what: "buttons", keys: ["btnBg", "btnText", "btnStyle", "btnRadius", "btnUppercase"] },
  { what: "corners", keys: ["cornerRadius"] },
];
const set = (v: unknown) => v !== undefined && v !== null && v !== "";
/** What of one word's style goes with the website: bold and italic are how it is said, so they stay. */
const FOLLOWS = ["size", "color", "look", "was", "fill"];

function wordsByHand(settings: any): boolean {
  return Object.values(settings?.wordStyles || {}).some((s: any) => FOLLOWS.some(k => set(s?.[k])))
    || Object.values(settings || {}).some(v => Array.isArray(v) && v.some(b => b && typeof b === "object" && wordsByHand(b)));
}

/** What a part does its own way, in words ("letters", "colours"); empty when it follows the website. */
export function ownLook(section: Pick<Section, "type" | "settings">, design?: any): string[] {
  const s: any = section?.settings || {};
  const own = BY_HAND.filter(g => g.keys.some(k => set(s[k]))).map(g => g.what);
  if (s.colorSchemeId === OWN_SCHEME_ID && !own.includes("colours")) own.push("colours");
  if (wordsByHand(s)) own.push("words");
  if (design?.onePhotoShape && SHAPED.has(section.type) && set(s.imageAspectRatio) && s.imageAspectRatio !== design.imageAspectRatio) own.push("photo shape");
  return own;
}

function plainWords(settings: any): any {
  let out = settings;
  for (const [k, v] of Object.entries(settings || {})) {
    let next: any = v;
    if (k === "wordStyles" && v) {
      const kept = Object.fromEntries(Object.entries(v as any).map(([w, s]: [string, any]) => [w, Object.fromEntries(Object.entries(s || {}).filter(([p]) => !FOLLOWS.includes(p)))]).filter(([, s]) => Object.keys(s as any).length));
      next = Object.keys(kept).length ? kept : undefined;
    } else if (Array.isArray(v) && v.some(b => b && typeof b === "object" && wordsByHand(b))) next = v.map(b => (b && typeof b === "object" ? plainWords(b) : b));
    if (next === v) continue;
    out = { ...out };
    if (next === undefined) delete out[k]; else out[k] = next;
  }
  return out;
}

/** The parts with these ids follow the website again. Words, photos, layout, spacing, bold and italic stay as they are. */
export function matchTheRest(design: any, ids: string[]): any {
  return updateSectionsById(design, ids, section => {
    const settings: any = { ...plainWords(section.settings) };
    for (const g of BY_HAND) for (const k of g.keys) delete settings[k];
    if (settings.colorSchemeId === OWN_SCHEME_ID) delete settings.colorSchemeId;
    if (design?.onePhotoShape && SHAPED.has(section.type) && design.imageAspectRatio) settings.imageAspectRatio = design.imageAspectRatio;
    return { ...section, settings };
  });
}

export type OwnPart = { id: string; surface: string; type: string; settings: any; own: string[] };
/** Every part of the website with a look of its own. */
export const partsOnTheirOwn = (design: any): OwnPart[] => sectionEntries(design).flatMap(e => e.sections
  .map(s => ({ id: s.id, surface: e.surface, type: s.type, settings: s.settings, own: ownLook(s, design) })).filter(p => p.own.length));

/** "colours, letters and buttons" */
export const inWords = (list: string[]) => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
