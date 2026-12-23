// How the helper's answers are laid out as tiles (tiles.tsx). Pure, tested.
import type { TileArtName } from "../riso/tileArt";

type Row = [string, string];

/** The picture for what a card is about, by the words in its title. The first that fits, so the narrower ones come first. */
const ART: [RegExp, TileArtName][] = [
  [/refund|return|put .* back|undo/i, "returns"], [/gift card|gift/i, "gift"], [/on sale|discount|\bcode\b|% off|price/i, "tag"],
  [/profit|is doing/i, "coins"], [/\breview|rating/i, "star"], [/booking|booked|appointment|calendar|day off|holiday|lunch|hours/i, "calendar"], [/ticket|event|class/i, "tickets"],
  [/truck|deliver(?!ed)|shipping/i, "truck"], [/order|parcel|pack|ship/i, "parcel"], [/customer|client|team|member|author|artist/i, "people"],
  [/newsletter|email|message|reply|letter|send/i, "letter"], [/expense|bill|receipt|invoice|cost/i, "receipt"], [/\btax/i, "sheet"],
  [/payout|bank/i, "bank"], [/sold|seller|sales|profit|earned|revenue|made|month|week|takings/i, "coins"], [/remember/i, "list"],
  [/website|page|google|search|visit|banner|announcement|shop is/i, "globe"], [/stock|product|restock|count|collection/i, "shelf"], [/goal|plan|steps/i, "list"],
];
export const artFor = (title: string): TileArtName | null => ART.find(([words]) => words.test(title))?.[1] ?? null;

/** How much room a value takes: a figure stands large, a phrase in ordinary size, a text across the whole row. */
export const sizeOf = (value: string): "figure" | "text" | "wide" | "long" => {
  const shown = value.split(" → ").at(-1)!;
  return value.length > 60 || value.includes("\n") ? "long" : shown.length <= 14 ? "figure" : value.length > 26 ? "wide" : "text";
};

const FIGURE = /^(-?)([^\d\s-]*)\s?(\d[\d,]*(?:\.\d+)?)\s*(.*)$/;
/** Each figure's share of the largest, for bars; null unless they are all the same kind of figure and not all nought. */
export function barsFor(values: string[]): number[] | null {
  const read = values.map((v) => FIGURE.exec(v.trim()));
  if (values.length < 2 || read.some((m) => !m || m[1])) return null;
  const kind = (m: RegExpExecArray) => `${m[2]}|${m[4].toLowerCase().replace(/s$/, "")}`;
  if (new Set(read.map((m) => kind(m!))).size > 1) return null;
  const n = read.map((m) => Number(m![3].replace(/,/g, ""))), most = Math.max(...n);
  return most > 0 ? n.map((v) => v ? Math.max(1.5, Math.round((v / most) * 100)) : 0) : null;
}

const MAIN = /^(profit|loss|total|in all|on hand|costs|what it cost you|still owed|to pay|cash)\b/i;
/** The row a card that only shows something is really about, when it holds a short figure. */
export const leadRow = (rows: Row[]): Row | null => {
  const figures = rows.filter(([, v]) => /\d/.test(v) && v.length <= 18);
  return figures.find(([label]) => MAIN.test(label)) || (rows[0] && figures.includes(rows[0]) ? rows[0] : null);
};

const LINE = /^\s*(?:[-•*]\s+)?(?:\*\*)?([^:]{1,60}?)(?:\*\*)?:(?:\*\*)?\s+(\S.{0,80})$/;
/** An answer that lists figures line by line: what comes before, the figures, what comes after. Null when it is just words. */
export function answerParts(text: string): { lead: string; rows: Row[]; tail: string } | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean), read = lines.map((l) => LINE.exec(l));
  const first = read.findIndex((m) => m && /\d/.test(m[2]));
  if (first < 0) return null;
  let end = first;
  while (end < lines.length && read[end]) end += 1;
  const rows = read.slice(first, end).map((m): Row => [m![1].trim(), m![2].replace(/\*\*/g, "").replace(/\.$/, "")]);
  // One figure is a sentence; the same name twice can't be told apart in tiles; a clock ("10:30") is no label.
  if (rows.length < 2 || new Set(rows.map(([label]) => label)).size < rows.length) return null;
  return { lead: lines.slice(0, first).join(" ").replace(/:$/, "").replace(/\*\*/g, ""), rows, tail: lines.slice(end).join("\n") };
}
