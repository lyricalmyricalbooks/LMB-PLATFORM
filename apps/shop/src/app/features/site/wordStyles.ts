// The look an owner gives one piece of words with the bar above them in Studio (S / M / L, bold, italic, one of the
// site's own colours). Kept beside the words, on the section or the card that holds them:
//   settings.wordStyles = { title: { size: "L", bold: true, italic: false, color: "accent" } }
// Nothing set = nothing drawn, so a page without word styles is exactly as it was.

export type WordStyle = { size?: "S" | "L"; bold?: boolean; italic?: boolean; color?: WordColor };
export type WordColor = "text" | "soft" | "accent";
export type WordStyles = Record<string, WordStyle>;

/** The site's own colours, by the names the storefront already uses, so a section's colour scheme moves them too. */
export const WORD_COLORS: Record<WordColor, string> = { text: "rgb(var(--fg-rgb))", soft: "var(--muted)", accent: "var(--accent)" };
/** Every heading has its own size rules, so S and L scale what is there instead of naming a size. */
const SIZES = { S: "0.8", L: "1.3" } as const;

const safeId = (id: unknown) => String(id ?? "").replace(/[^\w:.-]/g, "");

function declarations(style: WordStyle | undefined): string {
  if (!style || typeof style !== "object") return "";
  const out: string[] = [];
  if (style.size === "S" || style.size === "L") out.push(`zoom:${SIZES[style.size]}`);
  if (typeof style.bold === "boolean") out.push(`font-weight:${style.bold ? 700 : 400}`);
  if (typeof style.italic === "boolean") out.push(`font-style:${style.italic ? "italic" : "normal"}`);
  if (style.color && Object.hasOwn(WORD_COLORS, style.color)) out.push(`color:${WORD_COLORS[style.color]}`);
  // Sections paint their words inline, so the owner's own choice for these words has to outrank that.
  return out.map(rule => `${rule}!important`).join(";");
}

function rulesFor(styles: unknown, selector: (field: string) => string): string {
  if (!styles || typeof styles !== "object") return "";
  return Object.entries(styles as WordStyles).map(([key, style]) => {
    const body = /^[\w-]+$/.test(key) ? declarations(style) : "";
    return body ? `${selector(`[data-theme-field="${key}"]`)}{${body}}` : "";
  }).join("");
}

/** The CSS for every styled piece of words in one section, its cards included. "" when nothing is styled. */
export function wordStyleCss(sectionId: string, settings: any): string {
  const section = `[data-fm-section="${safeId(sectionId)}"]`;
  // A card's words share key names with the section's own ("title"), so the section's rules stop at its cards.
  let css = rulesFor(settings?.wordStyles, field => `${section} ${field}:not([data-fm-block] ${field},[data-block-id] ${field})`);
  const walk = (blocks: unknown, depth: number) => {
    if (!Array.isArray(blocks) || depth > 6) return;
    for (const block of blocks) {
      if (!block || typeof block !== "object" || !block.id) continue;
      const id = safeId(block.id), card = `:is([data-fm-block="${id}"],[data-block-id="${id}"])`;
      css += rulesFor(block.wordStyles, field => `${section} ${card} ${field}:not(${card} :is([data-fm-block],[data-block-id]) ${field})`);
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
  if (typeof patch.bold === "boolean") next.bold = patch.bold;
  if (typeof patch.italic === "boolean") next.italic = patch.italic;
  if ("color" in patch) { if (typeof patch.color === "string" && Object.hasOwn(WORD_COLORS, patch.color)) next.color = patch.color as WordColor; else delete next.color; }
  if (Object.keys(next).length) all[key] = next; else delete all[key];
  return Object.keys(all).length ? all : undefined;
}

/** The setting that says where a button or link goes, from the setting that holds its words (ctaText → ctaUrl). */
export function linkKeyFor(key: string, keys: string[]): string | null {
  const base = key.replace(/(Text|Label)$/, "");
  if (base === key) return null;
  return [`${base}Url`, `${base}Link`, `${base}Href`].find(k => keys.includes(k)) || null;
}
