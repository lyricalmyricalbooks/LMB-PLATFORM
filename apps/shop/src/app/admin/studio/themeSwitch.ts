// After a theme switch (Themes › Use this look): which of the press's own edits carried over and which the new look
// replaced, so nothing changes silently (plan 2.12). Shown in Studio › Designs with Bring back for each replaced edit.
//
// "Own edits" are style settings that differ both from the starting design and from the previous ready-made look as it
// comes out of the box (the starting design names Riso Noir without matching it exactly, so neither counts as theirs). Words, sections, menus and pages are never
// touched by a look, so they always carry over; the report counts the words so the press can see that.
import { isSurfaceKey, writeDesignValue } from "../../features/site/designModel";
import { readStyle, STYLE_GROUPS, type StyleField } from "./styleSchema";
import { THEME_LIBRARY } from "./themeLibrary";
import { styledName, withStyle } from "./starterStyles";
import { SAMPLE_SHOP_KEYS, themedDesign, themeLookKeys, withoutSampleWords } from "./themeLook";
import { releasesSince, starterVersion, type StarterRelease } from "./starterVersions";
import { applyThemeKeysToSurfaces, SHOP_SWITCHES } from "../themeScope";
import { defaultSettings } from "../defaultSettings";
import { presetSections } from "./presetContent";
import { carrySectionColours } from "./recolourSections";
import { getSections, setSections } from "./studioModel";
import { isGroupSurface } from "../../features/site/sectionGroups";

export type SwitchItem = {
  /** Style path, e.g. "headerBg" or "regions.footerLinksGap". */
  key: string;
  /** "Header › Background", in Studio's own words. */
  label: string;
  /** Page surface for a "this page only" setting, else undefined (all pages). */
  surface?: string;
  before: any;
  after: any;
};

export type ThemeSwitchReport = {
  themeId: string;
  themeName: string;
  kept: SwitchItem[];
  replaced: SwitchItem[];
  /** Labels the press rewrote in Text & labels (always kept). */
  wordsKept: number;
};

const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const blank = (v: any) => v === undefined || v === null || v === "";

let FIELDS: { field: StyleField; group: string }[] | null = null;
/** Every Style control once (a key that appears in two groups keeps its first). */
function styleFields() {
  if (FIELDS) return FIELDS;
  const seen = new Set<string>();
  FIELDS = [];
  for (const g of STYLE_GROUPS) for (const f of g.fields) {
    if (seen.has(f.key)) continue;
    seen.add(f.key);
    FIELDS.push({ field: f, group: g.title });
  }
  return FIELDS;
}

const PAGE_NAMES: Record<string, string> = {
  heroPage: "Home", storefront: "Shop page", productPage: "Book page", collectionPage: "Category pages", cartPage: "Bag",
  page: "Custom pages", page404: "Page not found", wishlistPage: "Wishlist", accountPage: "Account", trackingPage: "Order tracking", bookingsPage: "Book a time", eventsPage: "Events", classesPage: "Classes", supportPage: "Support", membershipPage: "Membership", rentalsPage: "Rentals", setsPage: "Pick a set", journalPage: "Blog",
};
const pageName = (surface: string) => PAGE_NAMES[surface] || (surface.startsWith("page:") ? `Page “${surface.slice(5)}”` : surface);

// ── The look a press started from, stored apart from their edits (plan 3.5) ────────────────────────────────
//
// Use this look stores `design.themeBase`: the theme's id and name, the exact keys it wrote (`look`) and a signature of
// the theme as it ships (`sig`). The press's own edits are then everything that differs from `look` (or from the starting
// design for a key the look doesn't set), so they can be listed, reset one by one, kept through a switch, and carried
// onto a newer version of the same theme when a release changes it. The storefront ignores `themeBase`.

/**
 * `style`: the starter style it was applied in (starterStyles), when not the starter's own. `version`: the starter's
 * version it was applied at (starterVersions.ts); a base without one started before versions were recorded (version 1).
 */
export type ThemeBase = { id: string; name: string; look: Record<string, any>; sig: string; style?: string; version?: number };

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
/** A short fingerprint of a theme as it ships (independent of the design it is applied to). */
export const lookSignature = (theme: any) =>
  hash(JSON.stringify(Object.entries(themeLookKeys(theme, {})).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));

/** What Use this look stores beside the design: `look` is exactly what it wrote. */
export function themeBaseFor(theme: any, look: Record<string, any>): ThemeBase {
  const { themeLibraryPreset: _id, ...keys } = look;
  const base: ThemeBase = { id: theme.id, name: styledName(theme), look: keys, sig: theme.baseSig || lookSignature(theme) };
  const version = starterVersion(theme.id);
  return { ...base, ...(theme.styleId ? { style: theme.styleId } : {}), ...(version ? { version } : {}), ...(theme.mix ? { mix: theme.mix } : {}) };
}

/** The look the design's own edits are measured against: its stored base, else the ready-made look out of the box. */
export function startingLook(design: any, defaults: any): any {
  const base: ThemeBase | undefined = design?.themeBase;
  if (base && base.id === design?.themeLibraryPreset && base.look && typeof base.look === "object") return base.look;
  const prev: any = THEME_LIBRARY.find((t: any) => t.id === design?.themeLibraryPreset);
  return prev ? themedDesign(prev, defaults || {}) : null;
}

const plainObject = (v: any) => v && typeof v === "object" && !Array.isArray(v);
const mergeOver = (under: any, over: any): any => {
  if (!plainObject(under) || !plainObject(over)) return over === undefined ? under : over;
  const out: any = { ...under };
  for (const [k, v] of Object.entries(over)) out[k] = mergeOver(under[k], v);
  return out;
};

/**
 * What a Style control counts as "unchanged" for this design: the starter's own value where the starter it was made
 * from sets one, else the platform default. So a Larder shop's controls show "Changed" only for the owner's own edits,
 * and resetting one puts Larder's value back, never the plain default (three layers: platform, starter, owner).
 */
export function styleDefaults(design: any, defaults: any): any {
  const base: ThemeBase | undefined = design?.themeBase;
  if (!base || base.id !== design?.themeLibraryPreset || !plainObject(base.look)) return defaults;
  return mergeOver(defaults || {}, base.look);
}

/** The starter's name when the design has one (for "Use Larder's"), else null. */
export const starterName = (design: any): string | null =>
  design?.themeBase && design.themeBase.id === design?.themeLibraryPreset ? design.themeBase.name || null : null;

/** The value the look (or else the starting design) gives a setting. */
const lookValue = (key: string, look: any, defaults: any) => {
  const own = look ? readStyle(look, key) : undefined;
  return own !== undefined ? own : readStyle(defaults, key);
};

/** True when `value` is the press's own edit (blank never counts: it means "use the default"). */
function edited(value: any, field: StyleField, defaults: any, look: any) {
  if (blank(value)) return false;
  if (same(value, readStyle(defaults, field.key) ?? field.defaultValue)) return false;
  return !(look && same(value, readStyle(look, field.key)));
}

/**
 * The press's own style edits on top of the look they started from. `before` is their value; `after` is what the
 * look gives (what Use the theme's puts back). Page-only settings count too.
 */
export function ownEdits(design: any, defaults: any): SwitchItem[] {
  const look = startingLook(design, defaults);
  const out: SwitchItem[] = [];
  for (const { field, group } of styleFields()) {
    const label = `${group} › ${field.label}`;
    const was = readStyle(design, field.key);
    if (edited(was, field, defaults, look)) out.push({ key: field.key, label, before: was, after: lookValue(field.key, look, defaults) });
    if (field.key.includes(".")) continue;
    for (const surface of Object.keys(design || {})) {
      if (!isSurfaceKey(surface)) continue;
      const pageValue = design[surface]?.[field.key];
      if (blank(pageValue)) continue;
      out.push({ key: field.key, label: `${label} (${pageName(surface)} only)`, surface, before: pageValue, after: undefined });
    }
  }
  return out;
}

/** What carried over from `before` to `after` when `theme` was applied. */
export function themeSwitchReport(before: any, after: any, defaults: any, theme: { id: string; name: string }): ThemeSwitchReport {
  const kept: SwitchItem[] = [];
  const replaced: SwitchItem[] = [];
  for (const edit of ownEdits(before, defaults)) {
    const now = edit.surface ? after?.[edit.surface]?.[edit.key] : readStyle(after, edit.key);
    (same(now, edit.before) ? kept : replaced).push({ ...edit, after: now });
  }
  const copy = before?.copy && typeof before.copy === "object" ? before.copy : {};
  const wordsKept = Object.values(copy).filter((v) => typeof v === "string").length;
  return { themeId: theme.id, themeName: theme.name, kept, replaced, wordsKept };
}

/** `design` with the given replaced edits put back as they were before the switch. */
export function bringBack(design: any, items: SwitchItem[]): any {
  let next = design;
  for (const item of items) {
    next = writeDesignValue(next, item.key, item.before, item.surface ? { surface: item.surface } : "all");
  }
  return next;
}

/** `design` with the given own edits undone: the look's value again (a page-only setting goes back to all pages). */
export function resetToLook(design: any, items: SwitchItem[]): any {
  let next = design;
  for (const item of items) {
    next = item.surface ? writeDesignValue(next, item.key, undefined, { surface: item.surface }) : writeDesignValue(next, item.key, item.after, "all");
  }
  return next;
}

/** The ready-made theme the design started from, when a release has changed it since it was applied; else null. */
export function updatedTheme(design: any): any {
  const base: ThemeBase | undefined = design?.themeBase;
  if (!base || base.id !== design?.themeLibraryPreset) return null;
  const found: any = THEME_LIBRARY.find((t: any) => t.id === base.id);
  // Measured in the style it was applied in, so a style's own colours never read as an update.
  const theme = found && withStyle(found, base.style);
  return theme && lookSignature(theme) !== base.sig ? theme : null;
}

/**
 * The update a release brought to the design's starter, for Studio's "A new version of … is ready": the newer look (in
 * the shop's style), its name, the version the shop is on and the newest, and what changed since, newest first.
 */
export type StarterUpdate = { theme: any; name: string; from: number; to: number; releases: StarterRelease[] };
export function starterUpdate(design: any): StarterUpdate | null {
  const theme = updatedTheme(design);
  if (!theme) return null;
  const from = Number(design.themeBase.version) || 1;
  return { theme, name: styledName(theme), from, to: starterVersion(theme.id) || from, releases: releasesSince(theme.id, from) };
}

/** `value` without what the last look wrote and nobody has changed since; `start` is what the setting goes back to. */
function withoutWritten(value: any, wrote: any, next: any, start: any): any {
  if (next !== undefined && !(plainObject(next) && plainObject(value))) return value;
  if (!plainObject(value) || !plainObject(wrote)) return same(value, wrote) ? start : value;
  const out: any = { ...value };
  for (const key of Object.keys(wrote)) {
    if (!(key in out)) continue;
    const left = withoutWritten(out[key], wrote[key], next?.[key], start?.[key]);
    if (left === undefined) delete out[key]; else out[key] = left;
  }
  return Object.keys(out).length ? out : start;
}

/**
 * `design` without the last look's leftovers: settings that look wrote, that still stand as it wrote them, and that the
 * new look (`next`) says nothing about go back to the starting design. Without this a shop that went from Tilbrook to
 * Denim kept Tilbrook's footer drawing, laid over Denim's links (26 December 2026). The owner's own edits stay.
 */
export function withoutLastLook(design: any, next: Record<string, any>): any {
  const base: ThemeBase | undefined = design?.themeBase;
  if (!base || base.id !== design?.themeLibraryPreset || !plainObject(base.look)) return design;
  const wrote = Object.fromEntries(Object.entries(base.look).filter(([key]) => ![...SHOP_SWITCHES, ...SAMPLE_SHOP_KEYS].includes(key)));
  return withoutWritten(design, wrote, next, defaultSettings().design);
}

/** The same starter in another of its colour versions: the colours it wrote into the shop's sections follow. */
function sectionsInVersion(design: any, theme: any): any {
  const base: ThemeBase | undefined = design?.themeBase;
  const starter: any = base?.id === theme.id && base?.id === design?.themeLibraryPreset && (base?.style || "") !== (theme.styleId || "") && THEME_LIBRARY.find((t: any) => t.id === theme.id);
  if (!starter) return design;
  const was = presetSections(withStyle(starter, base!.style)), now = presetSections(theme);
  let next = design;
  for (const id of Object.keys(was)) {
    const target = isGroupSurface(id) ? { kind: "global" as const, group: id } : { kind: "template" as const, id };
    const list = getSections(next, target), worn = carrySectionColours(list, was[id], now[id] || []);
    if (worn !== list) next = setSections(next, target, worn);
  }
  return next;
}

/** Apply `theme` and store it as the design's base (Use this look). */
export function applyLook(design: any, theme: any, surfaceIds?: string[]): any {
  // A starter's sample shop words left from an earlier pick go first, so no look brings another brand's words along.
  design = sectionsInVersion(withoutSampleWords(design), theme);
  // Colours worked out from the shop's own (stock, success) start from the owner's, never from the last look's.
  const look = themeLookKeys(theme, withoutLastLook(design, {}));
  return { ...applyThemeKeysToSurfaces(withoutLastLook(design, look), look, surfaceIds), themeBase: themeBaseFor(theme, look) };
}

/** The newer version of the design's own theme, with every one of the press's edits laid back on top. */
export function updateLookKeepingEdits(design: any, defaults: any, theme: any, surfaceIds?: string[]): any {
  const edits = ownEdits(design, defaults);
  return bringBack(applyLook(design, theme, surfaceIds), edits);
}

/** "3 of your changes carried over; 2 were replaced by Broadsheet." */
export function switchSummary(r: ThemeSwitchReport): string {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  if (!r.kept.length && !r.replaced.length) return `You hadn't changed any style settings, so “${r.themeName}” replaced nothing of yours.`;
  const kept = `${n(r.kept.length, "of your style changes", "of your style changes")} carried over`;
  if (!r.replaced.length) return `${kept}; “${r.themeName}” replaced none of them.`;
  return `${kept}; ${n(r.replaced.length, "was", "were")} replaced by “${r.themeName}”.`;
}
