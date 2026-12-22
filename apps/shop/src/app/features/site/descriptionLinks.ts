// The description editor's own tools. Reading a description lives in src/shared/descriptionText.ts, shared with the server.
import { BULLET, NUMBERED } from "../../../shared/descriptionText";
export { safeHref, descriptionParts, inlineParts, descriptionBlocks, hasFormatting, descriptionPlainText } from "../../../shared/descriptionText";
export type { DescriptionPart, InlinePart, DescriptionBlock } from "../../../shared/descriptionText";

/** Markup for one link, as the editor's Add link button inserts it. */
export function linkMarkup(label: string, href: string): string {
  const text = label.replace(/[\[\]\n]/g, " ").replace(/\s+/g, " ").trim();
  const url = href.trim();
  return text && text !== url ? `[${text}](${url})` : url;
}

export type FormatAction = "bold" | "italic" | "heading" | "subheading" | "bullets" | "numbers" | "quote" | "divider";

/**
 * Applies one toolbar button to the description: wraps the selection (bold/italic) or prefixes the
 * selected lines (headings, lists, quotes); pressing it again on formatted text removes it.
 * Returns the new text and where the selection should be.
 */
export function applyFormat(text: string, start: number, end: number, action: FormatAction): { text: string; start: number; end: number } {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  if (action === "bold" || action === "italic") {
    const mark = action === "bold" ? "**" : "*";
    const selected = text.slice(s, e);
    const before = text.slice(0, s), after = text.slice(e);
    if (before.endsWith(mark) && after.startsWith(mark) && (action === "bold" || !before.endsWith("**"))) {
      return { text: before.slice(0, -mark.length) + selected + after.slice(mark.length), start: s - mark.length, end: e - mark.length };
    }
    const word = selected || (action === "bold" ? "bold text" : "italic text");
    // Keep spaces the owner selected outside the marks, so **text** stays valid.
    const lead = word.match(/^\s*/)![0], trail = word.match(/\s*$/)![0];
    const core = word.trim() || word;
    const next = before + lead + mark + core + mark + trail + after;
    const from = s + lead.length + mark.length;
    return { text: next, start: from, end: from + core.length };
  }
  if (action === "divider") {
    const before = text.slice(0, s);
    const pre = before && !before.endsWith("\n") ? "\n" : "";
    const insert = `${pre}---\n`;
    return { text: before + insert + text.slice(e), start: s + insert.length, end: s + insert.length };
  }
  const lineStart = text.lastIndexOf("\n", s - 1) + 1;
  const nl = text.indexOf("\n", e > s && text[e - 1] === "\n" ? e - 1 : e);
  const lineEnd = nl === -1 ? text.length : nl;
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const strip = (line: string) => line.replace(/^\s*(#{1,3}\s+|[-*•]\s+|\d{1,3}[.)]\s+|>\s?)/, "");
  const prefixOf = (i: number) => ({ heading: "## ", subheading: "### ", bullets: "- ", numbers: `${i + 1}. `, quote: "> " } as Record<string, string>)[action];
  const has = (line: string, i: number) => {
    if (action === "numbers") return NUMBERED.test(line);
    if (action === "bullets") return BULLET.test(line);
    return line.startsWith(prefixOf(i)) && !(action === "heading" && line.startsWith("### "));
  };
  const nonEmpty = lines.filter((l) => l.trim());
  const remove = nonEmpty.length > 0 && lines.every((l, i) => !l.trim() || has(l, i));
  let n = 0;
  const changed = lines.map((line) => {
    if (!line.trim() && lines.length > 1) return line;
    return remove ? strip(line) : prefixOf(n++) + strip(line);
  }).join("\n");
  const next = text.slice(0, lineStart) + changed + text.slice(lineEnd);
  return { text: next, start: lineStart, end: lineStart + changed.length };
}
