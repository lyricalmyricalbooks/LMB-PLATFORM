// The look an owner gives one piece of words with the bar above them in Studio (S / M / L, bold, italic, one of the
// site's own colours). Kept beside the words, on the section or the card that holds them:
//   settings.wordStyles = { title: { size: "L", bold: true, italic: false, color: "accent" } }
// A colour can also be the owner's own (a hex code). A button's words carry its look too: filled or outline, and its colour.
// Nothing set = nothing drawn, so a page without word styles is exactly as it was.

import { UP_TO } from "./breakpoints";
import { readableOn } from "./colorSchemes";

export type ButtonLook = "filled" | "outline" | "link";
export type WordStyle = { size?: "S" | "L"; /** On phones only; none = the same as everywhere. */ phoneSize?: "S" | "M" | "L"; bold?: boolean; italic?: boolean; color?: WordColor | string; /** Buttons only: the look picked, what it was before, and the button's own colour. */ look?: "filled" | "outline"; was?: ButtonLook; fill?: string };
export type WordColor = "text" | "soft" | "accent";
export type WordStyles = Record<string, WordStyle>;

/** The site's own colours, by the names the storefront already uses, so a section's colour scheme moves them too. */
export const WORD_COLORS: Record<WordColor, string> = { text: "rgb(var(--fg-rgb))", soft: "var(--muted)", accent: "var(--accent)" };
/** Every heading has its own size rules, so S and L scale what is there instead of naming a size. */
const SIZES = { S: "0.8", M: "1", L: "1.3" } as const;

const isHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const safeId = (id: unknown) => String(id ?? "").replace(/[^\w:.-]/g, "");

const outrank = (rules: string[]) => rules.map(rule => `${rule}!important`).join(";");

function declarations(style: WordStyle | undefined): string {
  if (!style || typeof style !== "object") return "";
  const out: string[] = [];
  if (style.size === "S" || style.size === "L") out.push(`zoom:${SIZES[style.size]}`);
  if (typeof style.bold === "boolean") out.push(`font-weight:${style.bold ? 700 : 400}`);
  if (typeof style.italic === "boolean") out.push(`font-style:${style.italic ? "italic" : "normal"}`);
  if (style.color && Object.hasOwn(WORD_COLORS, style.color)) out.push(`color:${WORD_COLORS[style.color as WordColor]}`);
  else if (isHex(style.color)) out.push(`color:${style.color}`);
  // Sections paint their words inline, so the owner's own choice for these words has to outrank that.
  return outrank(out);
}

/** The button around the words: its own look and colour. */
function buttonDeclarations(style: WordStyle | undefined): string {
  if (!style || typeof style !== "object") return "";
  const fill = isHex(style.fill) ? style.fill : "", look = style.look === "filled" || style.look === "outline" ? style.look : "";
  if (!fill && !look) return "";
  const now = look || style.was || "filled", out: string[] = [];
  if (now === "filled") out.push(`background:${fill || "var(--own-btn-bg,var(--btn-bg))"}`, `color:${fill ? readableOn(fill) : "var(--own-btn-text,var(--btn-text))"}`, `border-color:${fill || "transparent"}`, "box-shadow:none");
  else out.push(`color:${fill || "inherit"}`);
  if (now === "outline") out.push("background:transparent", "border-color:transparent", "box-shadow:inset 0 0 0 1.5px currentColor");
  // A plain link has no room around its words yet, and a line under them it no longer needs.
  if (look && style.was === "link") out.push("display:inline-flex", "align-items:center", "width:auto", "min-height:48px", "padding:0 24px", "text-decoration:none", "border-bottom-width:0", "border-radius:var(--btn-radius,0px)");
  return outrank(out);
}

function rulesFor(styles: unknown, selector: (field: string) => string, button: (field: string) => string): string {
  if (!styles || typeof styles !== "object") return "";
  return Object.entries(styles as WordStyles).map(([key, style]) => {
    if (!/^[\w-]+$/.test(key)) return "";
    const field = `[data-theme-field="${key}"]`, body = declarations(style), around = buttonDeclarations(style);
    const phone = style?.phoneSize && Object.hasOwn(SIZES, style.phoneSize) ? `@media ${UP_TO.mobile}{${selector(field)}{${outrank([`zoom:${SIZES[style.phoneSize]}`])}}}` : "";
    return (around ? `${button(field)}{${around}}` : "") + (body ? `${selector(field)}{${body}}` : "") + phone;
  }).join("");
}

/** The CSS for every styled piece of words in one section, its cards included. "" when nothing is styled. */
export function wordStyleCss(sectionId: string, settings: any): string {
  const section = `[data-fm-section="${safeId(sectionId)}"]`;
  // A card's words share key names with the section's own ("title"), so the section's rules stop at its cards.
  let css = rulesFor(settings?.wordStyles, field => `${section} ${field}:not([data-fm-block] ${field},[data-block-id] ${field})`,
    field => `${section} :is(a,button):is(${field},:has(${field})):not([data-fm-block] *,[data-block-id] *)`);
  const walk = (blocks: unknown, depth: number) => {
    if (!Array.isArray(blocks) || depth > 6) return;
    for (const block of blocks) {
      if (!block || typeof block !== "object" || !block.id) continue;
      const id = safeId(block.id), card = `:is([data-fm-block="${id}"],[data-block-id="${id}"])`;
      css += rulesFor(block.wordStyles, field => `${section} ${card} ${field}:not(${card} :is([data-fm-block],[data-block-id]) ${field})`,
        field => `${section} ${card} :is(a,button):is(${field},:has(${field}))`);
      walk(block.children, depth + 1);
    }
  };
  for (const value of Object.values(settings || {})) walk(value, 0);
  return css;
}

/** One change from the bar, merged into what is there. Medium size and an empty style leave nothing behind. */
export function mergeWordStyle(styles: unknown, key: string, patch: Record<string, unknown>): WordStyles | undefined {
  const all: WordStyles = { ...(styles && typeof styles === "object" ? styles as WordStyles : {}) };
  const next: WordStyle = { ...all[key] };
  if ("size" in patch) { if (patch.size === "S" || patch.size === "L") next.size = patch.size; else delete next.size; }
  if ("phoneSize" in patch) { if (patch.phoneSize === "S" || patch.phoneSize === "M" || patch.phoneSize === "L") next.phoneSize = patch.phoneSize; else delete next.phoneSize; }
  if (typeof patch.bold === "boolean") next.bold = patch.bold; else if (patch.bold === null) delete next.bold;
  if (typeof patch.italic === "boolean") next.italic = patch.italic; else if (patch.italic === null) delete next.italic;
  if ("color" in patch) { if (typeof patch.color === "string" && (Object.hasOwn(WORD_COLORS, patch.color) || isHex(patch.color))) next.color = patch.color; else delete next.color; }
  if ("fill" in patch) { if (isHex(patch.fill)) next.fill = patch.fill; else delete next.fill; }
  if ("look" in patch) { if (patch.look === "filled" || patch.look === "outline") next.look = patch.look; else delete next.look; }
  if (patch.was === "filled" || patch.was === "outline" || patch.was === "link") next.was = patch.was;
  if (!next.look && !next.fill) delete next.was;
  if (Object.keys(next).length) all[key] = next; else delete all[key];
  return Object.keys(all).length ? all : undefined;
}

/** The setting that says where a button or link goes, from the setting that holds its words (ctaText → ctaUrl). */
export function linkKeyFor(key: string, keys: string[]): string | null {
  const base = key.replace(/(Text|Label)$/, "");
  if (base === key) return null;
  return [`${base}Url`, `${base}Link`, `${base}Href`].find(k => keys.includes(k)) || null;
}
