// How the helper's answers are laid out on their card (tiles.tsx): what is the answer, what is the evidence. Pure, tested.
import type { Row } from "./finish";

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

/** "$1,284, 31 orders" is a figure and what it is made of. An address or a date that starts with a number is neither. */
export function splitFigure(value: string): [string, string] | null {
  const at = value.indexOf(", "), head = at < 0 ? value : value.slice(0, at), m = FIGURE.exec(head);
  return m && !value.includes(" → ") && !value.includes("\n") && head.length <= 18 && /^[A-Z]{0,3}[^\w\s]?$/.test(m[2]) && /^(%|[a-z]{0,12})$/.test(m[4]) ? [head, at < 0 ? "" : value.slice(at + 2)] : null;
}

/** Rows that add up to the first one ("In all, $90"): each one's part of it, in hundredths. Null when they don't. */
export function partsOf(total: string, rows: Row[]): number[] | null {
  const read = (v: string) => { const m = FIGURE.exec(splitFigure(v)?.[0] ?? v); return m && !m[1] && !m[4] && m[2] ? { sign: m[2], n: Number(m[3].replace(/,/g, "")) } : null; };
  const all = read(total), each = rows.map(([, v]) => read(v)).filter((r) => r !== null);
  if (!all || !all.n || each.length < 2 || each.length < rows.length - 1 || each.some((r) => r.sign !== all.sign)) return null;
  const sum = each.reduce((n, r) => n + r.n, 0);
  return sum > all.n * 1.005 || (each.length === rows.length && sum < all.n * 0.99) ? null : rows.map(([, v]) => ((read(v)?.n || 0) / all.n) * 100);
}

const MAIN = /^(profit|loss|total|in all|on hand|costs|what it cost you|still owed|owed to you|they owe you|you owe in all|to pay|cash)\b/i;
/** The row a card that only shows something is really about, when it holds a figure. */
export const leadRow = (rows: Row[]): Row | null => {
  const main = rows.find(([label, v]) => MAIN.test(label) && splitFigure(v));
  // Several of the same kind are a list: none of them is the answer on its own.
  return main || (rows[0] && splitFigure(rows[0][1]) && rows[0][1].length <= 18 && !(rows.length > 2 && barsFor(rows.map(([, v]) => v))) ? rows[0] : null);
};

export type Headline = { /** Small, above it: what was asked. */ kicker?: string; title: string; figure?: string; note?: string; /** What the title is the name of opens this. */ place?: string; rest: Row[] };
/** What a card says first. The answer stands large; the title of the card only says what it answers. */
export function headlineOf(title: string, rows: Row[], people = false): Headline {
  const [first, ...others] = rows;
  if (people && rows.length > 2 && !MAIN.test(first[0]) && rows.every(([, v]) => /\d/.test(v))) return { kicker: title, title: first[0], note: first[1], place: first[2], rest: others };
  const lead = leadRow(rows);
  if (lead) {
    const [figure, more] = splitFigure(lead[1])!, all = /^in all$/i.test(lead[0]);
    return { title, figure, note: more ? (all ? `${more} in all` : `${lead[0]}, ${more}`) : lead[0], rest: rows.filter((r) => r !== lead) };
  }
  if (first && (rows.length === 1 || first[0] === "Which one") && first[1].length <= 90) return { kicker: title, title: first[1], note: rows.length === 1 && !title.toLowerCase().includes(first[0].toLowerCase()) ? first[0] : undefined, place: first[2], rest: others };
  return { title, rest: rows };
}

/** How large a headline can stand. */
export const lengthOf = (title: string) => (title.length <= 44 ? "short" : title.length <= 96 ? "medium" : "long");

/** Plain words: the first sentence is the answer, what follows explains it. */
export function saidParts(text: string): { title: string; rest: string } {
  const all = text.trim(), m = /^(.{8,110}?(?<!\b(?:St|Mr|Mrs|Ms|Dr|No|vs|approx|Inc|Ltd|[A-Z]))[.!?])(?:\s+)(?=[\p{Lu}\d“"$])/u.exec(all);
  if (m && !m[1].includes("\n")) return { title: m[1], rest: all.slice(m[0].length) };
  const line = all.indexOf("\n");
  if (line > 0 && line <= 110) return { title: all.slice(0, line).replace(/:$/, ""), rest: all.slice(line + 1).trim() };
  return all.length <= 110 && line < 0 ? { title: all, rest: "" } : { title: "", rest: all };
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/\*\*/g, ""));
export type Compared = { lead: string; head: string[]; rows: string[][]; /** The row that did best, when the last column says so. */ best: number; tail: string };
/** An answer that lays things side by side. Null unless every line of the table has the same columns. */
export function comparedParts(text: string): Compared | null {
  const lines = text.split("\n"), at = lines.findIndex((l, i) => /\|/.test(l) && /^[\s|:-]*-{2,}[\s|:-]*$/.test(lines[i + 1] || "") && (lines[i + 1] || "").includes("|"));
  if (at < 0) return null;
  let end = at + 2;
  while (end < lines.length && lines[end].includes("|")) end += 1;
  const head = cells(lines[at]), rows = lines.slice(at + 2, end).map(cells);
  if (head.length < 2 || head.length > 5 || !rows.length || rows.some((r) => r.length !== head.length)) return null;
  const last = rows.map((r) => Number(r.at(-1)!.replace(/[^\d.-]/g, "") || NaN)), most = Math.max(...last);
  const best = rows.length > 1 && /kept|profit|sales|sold|took|earned|made|left over/i.test(head.at(-1)!) && last.every(Number.isFinite) && last.filter((n) => n === most).length === 1 ? last.indexOf(most) : -1;
  const words = (part: string[]) => part.join("\n").replace(/\*\*/g, "").trim();
  return { lead: words(lines.slice(0, at)), head, rows, best, tail: words(lines.slice(end)) };
}

/** An answer in numbered steps. Null unless there are two or more, one after another. */
export function stepParts(text: string): { lead: string; steps: string[]; tail: string } | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean), read = lines.map((l) => /^(\d{1,2})[.)]\s+(\S.*)$/.exec(l)), at = read.findIndex((m) => m?.[1] === "1");
  if (at < 0) return null;
  let end = at;
  while (read[end] && Number(read[end]![1]) === end - at + 1) end += 1;
  const words = (part: string[]) => part.join("\n").replace(/\*\*/g, "");
  return end - at < 2 ? null : { lead: words(lines.slice(0, at)).replace(/:$/, ""), steps: read.slice(at, end).map((m) => m![2].replace(/\*\*/g, "")), tail: words(lines.slice(end)) };
}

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
