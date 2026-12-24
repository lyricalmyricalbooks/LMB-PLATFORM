// Colour groups for the shop's filters (24 December 2026): a shop with thirty shades shows a shopper ten dots, not thirty.
// Every shade sorts itself into a group from its name ("Kiln charcoal" → Grey), else from the dot the owner gave it, else
// it keeps its own name. The owner moves the ones it got wrong on Products › Filters. The groups' names shoppers read are
// in Text & labels (filterColour_<group>). Pure.
import { GROUP_DOTS, swatchColorFor } from "../../../shared/productSwatches";

export const COLOUR_GROUPS = ["black", "white", "grey", "beige", "brown", "red", "pink", "orange", "yellow", "green", "blue", "purple", "gold", "silver", "multi"] as const;
export type ColourGroup = (typeof COLOUR_GROUPS)[number];
/** The owner's choice "keep its own name": the shade stands on its own in the filter. */
export const OWN_NAME = "own";
export type ColourChoices = Record<string, string>;

export const isColourGroup = (v: unknown): v is ColourGroup => (COLOUR_GROUPS as readonly unknown[]).includes(v);

const MULTI_DOT = `conic-gradient(${[GROUP_DOTS.red, GROUP_DOTS.yellow, GROUP_DOTS.green, GROUP_DOTS.blue, GROUP_DOTS.purple, GROUP_DOTS.red].join(",")})`;
/** The CSS background of a group's dot. */
export const groupDot = (group: ColourGroup): string => (group === "multi" ? MULTI_DOT : GROUP_DOTS[group]);

const WORDS: Record<ColourGroup, string> = {
  black: "black noir jet onyx obsidian ink raven ebony",
  white: "white blanc ivory cream ecru snow chalk pearl alabaster undyed natural offwhite",
  grey: "grey gray gris charcoal slate stone ash graphite steel smoke pewter marl concrete fog",
  beige: "beige sand oat oatmeal linen tan camel khaki taupe nude biscuit champagne wheat fawn",
  brown: "brown brun chocolate espresso walnut oak chestnut coffee mocha cognac tobacco bark hazel cocoa umber",
  red: "red rouge crimson burgundy scarlet cherry ruby wine maroon bordeaux cranberry brick",
  pink: "pink rose blush fuchsia magenta salmon peony raspberry",
  orange: "orange rust terracotta clay amber apricot peach coral copper tangerine",
  yellow: "yellow jaune butter mustard lemon ochre sunny saffron honey citron",
  green: "green vert olive sage moss forest mint emerald pine fern lime jade pistachio",
  blue: "blue bleu navy cobalt indigo sky denim teal turquoise aqua azure cyan marine",
  purple: "purple violet plum lavender lilac mauve aubergine eggplant",
  gold: "gold golden brass",
  silver: "silver chrome platinum",
  multi: "multi multicolour multicolor multicoloured multicolored rainbow assorted mixed tie-dye",
};
const GROUP_OF = new Map<string, ColourGroup>(COLOUR_GROUPS.flatMap((g) => WORDS[g].split(" ").map((word) => [word, g] as const)));

/** The group a dot's colour belongs to. */
export function groupOfHex(hex: string): ColourGroup | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const full = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), span = max - min;
  const light = (max + min) / 2;
  if (max < 0.16) return "black";
  if (min > 0.93) return "white";
  if (span < 0.075) return light > 0.9 ? "white" : light < 0.14 ? "black" : "grey";
  const hue = (max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4) * 60;
  if (hue >= 15 && hue < 65 && span < 0.3 && light > 0.8) return light > 0.9 ? "white" : "beige";
  if (hue >= 15 && hue < 60 && light > 0.55 && span < 0.36) return "beige";
  if (hue < 45 && light < 0.36 && span < 0.45 && hue >= 10) return "brown";
  if (hue < 12 || hue >= 345) return light > 0.68 ? "pink" : "red";
  if (hue < 42) return light < 0.3 ? "brown" : "orange";
  if (hue < 68) return light < 0.32 ? "green" : "yellow";
  if (hue < 165) return "green";
  if (hue < 255) return "blue";
  if (hue < 300) return "purple";
  return "pink";
}

export const shadeKey = (shade: string) => shade.trim().toLowerCase().replace(/\s+/g, " ");

/** The group a shade sorts itself into, or null when neither its name nor its dot says. `dot` is the owner's own dot. */
export function guessColourGroup(shade: string, dot?: string | null): ColourGroup | null {
  const key = shadeKey(shade);
  const words = key.replace(/[^\p{L}\p{N}-]+/gu, " ").split(" ").filter(Boolean);
  // Two different colours in one name ("Black / White") are many colours; "Navy blue" and "Olive green" are one.
  const found = [...new Set(words.map((word) => GROUP_OF.get(word)).filter((g): g is ColourGroup => !!g))];
  if (found.length > 1 && /[/&+]|\band\b|\bet\b/.test(key)) return "multi";
  if (found.length) return GROUP_OF.get([...words].reverse().find((word) => GROUP_OF.has(word))!)!;
  const hex = dot || swatchColorFor(shade);
  return hex ? groupOfHex(hex) : null;
}

/** The filter value a shade counts under: a group, or the shade itself. The owner's own choice always wins; then the
 *  ready-made colour behind a renamed one (`handle`: "navy" shown as "Ink"). */
export function colourValue(shade: string, dot: string | null | undefined, choices: ColourChoices = {}, handle = ""): string {
  const key = shadeKey(shade);
  const chosen = choices[key];
  if (chosen === OWN_NAME) return key;
  return isColourGroup(chosen) ? chosen : (handle && guessColourGroup(handle)) || guessColourGroup(shade, dot) || key;
}
