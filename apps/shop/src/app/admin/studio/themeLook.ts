// What applying a theme-library entry writes (StudioEditor › Themes › Apply, and the theme checks).
//
// A theme with a palette sets every colour role from it (page, cards, buttons, tags, header, footer, bag, checkout,
// print treatment, the scrim over pictures), the same full set the brand kit writes (`paletteKeys`), then its own
// applied keys and `global` on top. Before plan 1.25 a theme set only the page, text and accent colours, so a light
// theme applied over the dark starting look kept black cards, a black footer and white muted text under dark words.
import { applyThemeKeysToSurfaces } from "../themeScope";
import { DEFAULT_COLOR_SCHEMES, mixColors, readableOn } from "../../features/site/colorSchemes";
import { paletteKeys, readableExtras } from "./brandKit";
import { PALETTES, THEME_APPLIED_KEYS, THEME_LIBRARY } from "./themeLibrary";
import { starterShopWords } from "./starterPages";

/**
 * A starter's sample shop words that sit among its look keys: the shop page heading and line, and the announcement.
 * They belong to the made-up brand (“The larder”, “Order by 8 pm for next-day delivery”), so a real shop never gets
 * them from the look (plan “Starters on a real shop”, part 1, 1 December 2026): only the sample shop does
 * (`sampleShopKeys`, starterDesign.ts `applyStarter` with `{ sample: true }`).
 */
export const SAMPLE_SHOP_KEYS = ["catalogHeading", "catalogIntro", "announcementText"] as const;

/** The general word a real shop gets in place of a starter's sample one; a key not listed is left empty. */
export const GENERAL_LOOK_WORDS: Partial<Record<(typeof SAMPLE_SHOP_KEYS)[number], string>> = { catalogHeading: "Shop all" };

/** True for a starter with its own sample shop (a made-up brand); older looks' words are general already. */
export const hasSampleShop = (theme: any): boolean => !!theme?.content?.sampleBrand;

/** The keys Apply writes for `theme` onto `design` (sections, words and pages are never touched). */
export function themeLookKeys(theme: any, design: any = {}): Record<string, any> {
  const palette: any = PALETTES.find((p: any) => p.id === theme?.palettePreset);
  const keys: Record<string, any> = palette
    ? { ...paletteKeys(palette), ...readableExtras(design, palette), palettePreset: palette.id }
    : {};
  keys.themeStyle = "default";
  for (const k of THEME_APPLIED_KEYS) if (theme?.[k] !== undefined) keys[k] = theme[k];
  const global: Record<string, any> = { ...(theme?.global || {}) };
  if (hasSampleShop(theme)) for (const k of SAMPLE_SHOP_KEYS) {
    if (!(k in global)) continue;
    delete global[k];
    // The general word, unless the shop already has its own there.
    const general = GENERAL_LOOK_WORDS[k];
    const own = typeof design?.[k] === "string" && design[k].trim() && design[k] !== general;
    if (general && !own) global[k] = general;
  }
  const out: Record<string, any> = { ...keys, ...global, themeLibraryPreset: theme?.id };
  // A shop still on the starting colour schemes gets its three from this look, so dark and bright bands (sections set
  // to Noir / Flare) follow the look; `fromLook` marks them so the next look replaces them. Schemes the owner made or
  // edited (the scheme editor drops `fromLook`) are never replaced.
  const own = design?.colorSchemes;
  const mine = Array.isArray(own) && own.some((x: any) => !x?.fromLook);
  if (!mine && out.backgroundColor && out.textColor && out.primaryColor) out.colorSchemes = lookSchemes(out);
  return out;
}

/** The sample shop's own words among a starter's look keys (none for a look without a sample shop). */
export function sampleShopKeys(theme: any): Record<string, string> {
  if (!hasSampleShop(theme)) return {};
  const g = theme?.global || {};
  return Object.fromEntries(SAMPLE_SHOP_KEYS.filter((k) => typeof g[k] === "string").map((k) => [k, g[k]]));
}

/**
 * `design` with every starter's sample shop words taken out where they still stand exactly as the starter wrote them:
 * look keys (the shop page heading and line, the announcement) and Text & labels words. Words the owner typed stay.
 * Shops that picked a starter before 1 December 2026 got these words; the starter update and the next pick tidy them.
 */
export function withoutSampleWords(design: any): any {
  if (!design || typeof design !== "object") return design;
  const starters = (THEME_LIBRARY as any[]).map(sampleShopKeys);
  let next = design;
  for (const key of SAMPLE_SHOP_KEYS) {
    if (typeof next[key] === "string" && starters.some((words) => words[key] === next[key])) {
      next = { ...next };
      delete next[key];
    }
  }
  const copy = next.copy && typeof next.copy === "object" ? next.copy : null;
  if (copy) {
    const words = Object.values(starterShopWords());
    const kept = Object.fromEntries(Object.entries(copy).filter(([key, text]) => !words.some((set) => key in set && set[key] === text)));
    if (Object.keys(kept).length !== Object.keys(copy).length) next = { ...next, copy: kept };
  }
  return next;
}

/** The three starting colour schemes in a look's own colours (ids kept, so sections that name them follow). */
export function lookSchemes(look: Record<string, any>) {
  const bg = look.backgroundColor, text = look.textColor, accent = look.primaryColor;
  const onAccent = readableOn(accent, "#111111", "#ffffff");
  // The bright band uses the look's second colour when it has one (a fill colour, not one words are written in).
  const band = look.secondaryColor || accent, onBand = readableOn(band, "#000000", "#ffffff");
  return DEFAULT_COLOR_SCHEMES.map((s) => {
    if (s.id === "scheme-default") return { id: s.id, name: s.name, v: 2, fromLook: true, background: bg, text, muted: mixColors(text, bg, 0.8), accent, onAccent, buttonBg: look.buttonColor || accent, buttonText: look.buttonTextColor || onAccent };
    if (s.id === "scheme-inverse") return { id: s.id, name: s.name, v: 2, fromLook: true, background: text, text: bg, muted: mixColors(bg, text, 0.8), accent, onAccent, buttonBg: accent, buttonText: onAccent };
    return { id: s.id, name: s.name, v: 2, fromLook: true, background: band, text: onBand, muted: mixColors(onBand, band, 0.8), accent: onBand, onAccent: band, buttonBg: onBand, buttonText: band, link: onBand };
  });
}

/** `design` as it looks after applying `theme` (sections and words kept). */
export function themedDesign(theme: any, design: Record<string, any> = {}): Record<string, any> {
  return applyThemeKeysToSurfaces(design, themeLookKeys(theme, design));
}
