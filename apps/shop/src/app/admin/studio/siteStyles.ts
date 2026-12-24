// Style › Site styles (round three, phase 5): ready-made palettes and font pairings, one click each, like Squarespace's
// site styles. Pure rules; StudioSiteStyles.tsx shows them. Nothing here is new: a palette writes the same keys Apply
// writes for a look's palette (`paletteKeys`, `readableExtras`, the look's colour schemes), and a pairing writes the
// same three type keys Make it yours writes. The owner's own colour schemes are never replaced.
import { applyThemeKeysToSurfaces } from "../themeScope";
import { paletteKeys, readableExtras, withContrast } from "./brandKit";
import { contrastRatio, mixColors, readableOn } from "../../features/site/colorSchemes";
import { lookSchemes } from "./themeLook";
import { PALETTES } from "./themeLibrary";
import { FONT_PAIRINGS, applyFonts, currentFonts, type FontPairing } from "./makeItYours";

export type SitePalette = { id: string; label: string; bg: string; text: string; accent: string; band: string; dark?: boolean };

/** Eight palettes, light ones first: each a page, words, an accent, and a band colour that fills the bright sections
 *  (the third starting scheme; lookSchemes picks readable words on it). */
const PICKS: { id: string; band: string; dark?: boolean }[] = [
  { id: "light", band: "#e9e4da" }, { id: "cotton", band: "#e8d9c4" }, { id: "newsprint", band: "#f1d36b" },
  { id: "bookcloth", band: "#d9c7a7" }, { id: "sage", band: "#c9d8c5" }, { id: "cobalt", band: "#ffd84d" },
  { id: "lantern", band: "#f2b45a", dark: true }, { id: "ink", band: "#e74c3c", dark: true },
];
export const SITE_PALETTES: SitePalette[] = PICKS.map(({ id, band, dark }) => {
  const p = PALETTES.find((x) => x.id === id)!;
  return { id, label: p.label, bg: p.bg, text: p.text, accent: withContrast(p.accent, p.bg, 3), band, dark };
});

export const SITE_FONTS: FontPairing[] = FONT_PAIRINGS;

/** True when the owner has made or edited a colour scheme of their own (a palette then leaves every scheme alone). */
export const hasOwnSchemes = (design: any) => Array.isArray(design?.colorSchemes) && design.colorSchemes.some((s: any) => !s?.fromLook);

/** The keys a palette writes: every colour role, the bright band, and the starting schemes when they still follow the look. */
export function paletteDesignKeys(design: any, p: SitePalette): Record<string, any> {
  const keys: Record<string, any> = { ...paletteKeys(p), ...readableExtras(design, p), secondaryColor: p.band, palettePreset: p.id };
  if (!hasOwnSchemes(design)) keys.colorSchemes = lookSchemes(keys);
  return keys;
}

/** The design with a palette on every page. Undo takes it back as one step (Studio's `change`). */
export const applyPalette = (design: any, p: SitePalette) => applyThemeKeysToSurfaces(design, paletteDesignKeys(design, p));

/** The palette the design is wearing now, if it is one of these (its page, words and accent still match). */
export function currentPalette(design: any): string | null {
  const same = (a: unknown, b: string) => typeof a === "string" && a.toLowerCase() === b.toLowerCase();
  const hit = SITE_PALETTES.find((p) => same(design?.backgroundColor, p.bg) && same(design?.textColor, p.text) && same(design?.primaryColor, p.accent));
  return hit?.id ?? null;
}

/** A pairing writes the same three type keys as Make it yours. */
export const applyPairing = (design: any, f: FontPairing) => applyFonts(design, f);
export const currentPairing = (design: any) => currentFonts(design, SITE_FONTS) || null;


/** What is drawn in the page's colour, the words' colour and the accent, unless it was given a colour of its own. */
const SAME_COLOUR: Record<string, string[]> = {
  backgroundColor: ["headerBg", "checkoutBgColor", "cartDrawerBg", "overlayColor", "activeControlText", "pdpChipActiveText"],
  textColor: ["headerColor", "logoColor", "navLinkColor", "navLinkActiveColor", "productTitleColor", "productPriceColor", "activeControlBg", "pdpChipActiveBg", "checkoutAccentColor", "cartDrawerText", "cartDrawerBorder", "risoOutlineColor"],
  primaryColor: ["linkColorHover", "buttonHoverBgColor", "favoriteColor", "focusRingColor", "badgeBgPrimary", "risoShadowColor"],
  surfaceColor: ["surfaceRaisedColor", "secondaryColor", "badgeBgSecondary"],
};

/** Where each colour sits in the starting colour schemes. */
const SCHEME_PARTS: Record<string, Record<string, string[]>> = {
  backgroundColor: { "scheme-default": ["background"], "scheme-inverse": ["text"] },
  textColor: { "scheme-default": ["text"], "scheme-inverse": ["background"] },
  primaryColor: { "scheme-default": ["accent"], "scheme-inverse": ["accent", "buttonBg"] },
  buttonColor: { "scheme-default": ["buttonBg"] },
  buttonTextColor: { "scheme-default": ["buttonText"] },
  surfaceColor: { "scheme-accent": ["background", "onAccent", "buttonText"] },
};

/** Look › Colours one by one: one colour, with everything that was drawn in the same colour following it, and the
 *  starting colour schemes while they still come from the look. A part with a colour of its own keeps it. */
export function changeLookColour(design: any, key: string, value: unknown): any {
  const was = String(design?.[key] ?? "").trim().toLowerCase();
  const keys: Record<string, any> = { [key]: value };
  if (was && typeof value === "string") for (const k of SAME_COLOUR[key] || []) if (String(design[k] ?? "").trim().toLowerCase() === was) keys[k] = value;
  const schemes = design?.colorSchemes;
  if (was && Array.isArray(schemes) && !hasOwnSchemes(design)) keys.colorSchemes = schemes.map((s: any) => {
    const next = { ...s };
    for (const part of SCHEME_PARTS[key]?.[s.id] || []) if (String(s[part] ?? "").trim().toLowerCase() === was) next[part] = value;
    if (next.background !== s.background || next.text !== s.text) next.muted = mixColors(next.text, next.background, 0.8);
    if (next.accent !== s.accent) next.onAccent = readableOn(next.accent, "#111111", "#ffffff");
    // Black words with a black accent: on the dark scheme the accent and the button take its words' colour instead, or they'd vanish.
    if (JSON.stringify(next) !== JSON.stringify(s)) {
      const lost = (c: string) => (contrastRatio(c, next.background) ?? 21) < 1.6;
      if (lost(next.accent)) Object.assign(next, { accent: next.text, onAccent: next.background });
      if (lost(next.buttonBg)) Object.assign(next, { buttonBg: next.text, buttonText: next.background });
    }
    return next;
  });
  return applyThemeKeysToSurfaces(design, keys);
}
