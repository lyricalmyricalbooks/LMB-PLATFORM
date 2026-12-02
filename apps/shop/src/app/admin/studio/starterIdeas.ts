// Ideas from the starter (plan "Starters on a real shop", part 4, 2 December 2026). A real shop gets general words
// (themeLook.ts SAMPLE_SHOP_KEYS, starterDesign.ts) and never the made-up brand's own lines. Studio offers those lines
// beside the field they belong to ("Idea from Larder: “The larder”"), with the shop's own name in place of the brand's,
// so an owner who likes the starter's wording takes it with one click. Pure: StudioEditor and StudioCopyField draw it.
import { THEME_LIBRARY } from "./themeLibrary";
import { sampleShopKeys } from "./themeLook";
import { starterShopWords } from "./starterPages";
import { shopName } from "../../../shared/shopIdentity";

export type StarterIdeas = { starter: string; look: Record<string, string>; copy: Record<string, string> };

/** The starter's own lines for the design it made (its themeBase), with the shop's name in place of the brand's. */
export function starterIdeas(design: any): StarterIdeas | null {
  const id = design?.themeBase?.id;
  const theme: any = id ? (THEME_LIBRARY as any[]).find((t) => t.id === id) : null;
  if (!theme?.content?.sampleBrand) return null;
  const brand = String(theme.content.sampleBrand);
  const name = shopName(design);
  // Text & labels words take `{name}` (filled with the site name wherever it shows); look keys take the name itself.
  const own = (text: string, put: string) => (put ? text.split(brand).join(put) : text);
  const look = Object.fromEntries(Object.entries(sampleShopKeys(theme)).map(([k, v]) => [k, own(v, name)]));
  const copy = Object.fromEntries(Object.entries(starterShopWords()[theme.id] || {}).map(([k, v]) => [k, own(String(v), "{name}")]));
  if (!Object.keys(look).length && !Object.keys(copy).length) return null;
  return { starter: String(theme.name || "the starter"), look, copy };
}

/** The idea to offer beside a field showing `current`, or null when there is none or the field already says it. */
export function ideaFor(ideas: StarterIdeas | null, kind: "look" | "copy", key: string, current: unknown): string | null {
  const idea = ideas?.[kind]?.[key];
  if (!idea || !idea.trim()) return null;
  return String(current ?? "").trim() === idea.trim() ? null : idea;
}
