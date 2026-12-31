// The colours a starter wrote into its own sections (a tile's, a panel's), in a colour theme (colourThemes.ts).
import { contrastRatio, readableOn } from "../../features/site/colorSchemes";

const HEX = /^#[0-9a-f]{6}$/i;
/** Words and what they stand on, where a section keeps both. */
const PAIRS: [words: string, ground: string][] = [["tileTextColor", "tileColor"], ["textColor", "bgColor"], ["headingColor", "bgColor"], ["bodyColor", "bgColor"], ["panelTextColor", "panelColor"], ["color", "background"]];

export function recolourSections<T>(value: T, recolour: (colour: string) => string): T {
  if (Array.isArray(value)) return value.map((v) => recolourSections(v, recolour)) as T;
  if (!value || typeof value !== "object") return value;
  // Words over a photo, and a ground that carries on from one, belong to the photo: they stay as drawn.
  if ((value as any).type === "PhotoOpeningSection") return value;
  const overPhoto = "tileTextColor" in value && !(value as any).tileColor;
  const next: Record<string, any> = {};
  for (const [k, v] of Object.entries(value as Record<string, any>)) next[k] = typeof v === "string" ? (HEX.test(v) && !(overPhoto && k === "tileTextColor") && isColourKey(k) ? recolour(v) : v) : recolourSections(v, recolour);
  for (const [words, ground] of PAIRS) if (HEX.test(next[words]) && HEX.test(next[ground]) && (contrastRatio(next[words], next[ground]) || 1) < 4.5) next[words] = readableOn(next[ground]);
  return next as T;
}

const at = (value: any, path: string[]) => path.reduce((v, k) => v?.[k], value);
const isColourKey = (key: string) => /colou?r$|^background$/i.test(key);

/** Every colour written into a section's settings: where it is, its own key and the colour. */
function colours(value: any, path: string[] = []): { path: string[]; key: string; colour: string }[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => typeof v === "string" ? (isColourKey(k) && HEX.test(v) ? [{ path: [...path, k], key: k, colour: v.toLowerCase() }] : []) : colours(v, [...path, k]));
}
const put = (value: any, [k, ...rest]: string[], next: string): any => {
  const out = Array.isArray(value) ? [...value] : { ...value };
  (out as any)[k] = rest.length ? put((out as any)[k], rest, next) : next;
  return out;
};

/** Words and their ground move together: where the owner changed one of them and the theme's other half would be hard to
 * read beside it, both stay as the owner left them. */
function keepPairs(was: any, now: any): any {
  if (was === now || !now || typeof now !== "object") return now;
  const next: any = Array.isArray(now) ? [...now] : { ...now };
  for (const k of Object.keys(now)) next[k] = keepPairs(was[k], now[k]);
  for (const [words, ground] of PAIRS) {
    const ratio = (pair: any) => (HEX.test(pair[words]) && HEX.test(pair[ground]) && contrastRatio(pair[words], pair[ground])) || null;
    const before = ratio(was), after = ratio(now);
    if (before && after && after < 4.5 && after < before) { next[words] = was[words]; next[ground] = was[ground]; }
  }
  return next;
}

type Specs = { type: string; settings?: Record<string, any> }[];

/**
 * A page made from a starter, going from one of its colour versions to another: each colour the starter wrote into a
 * section becomes the new version's. `was` and `now` are the starter's own list for the page in the two versions. A colour
 * the owner picked themselves is in neither, so it stays. A section or tile that was moved is matched by its colour.
 */
export function carrySectionColours(sections: any[], was: Specs, now: Specs): any[] {
  const seen: Record<string, number> = {};
  const next = sections.map((section) => {
    const type = section?.type, n = (seen[type] = (seen[type] ?? -1) + 1);
    const before = was.filter((s) => s.type === type), after = now.filter((s) => s.type === type);
    if (!before.length || before.length !== after.length) return section;
    let settings = section.settings;
    for (const { path, key, colour } of colours(section.settings)) {
      let to = String(at(before[n]?.settings, path) ?? "").toLowerCase() === colour ? at(after[n]?.settings, path) : undefined;
      for (let i = 0; !to && i < before.length; i++) {
        const twin = colours(before[i].settings).find((c) => c.key === key && c.colour === colour);
        if (twin) to = at(after[i].settings, twin.path);
      }
      if (to && String(to).toLowerCase() !== colour) settings = put(settings, path, to);
    }
    return settings === section.settings ? section : { ...section, settings: keepPairs(section.settings, settings) };
  });
  return next.some((s, i) => s !== sections[i]) ? next : sections;
}
