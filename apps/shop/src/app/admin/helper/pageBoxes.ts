// The boxes on an admin page, as the helper may see and fill them (step 11 of "The Helper does everything"). It sees a
// box's name and choices, never what is in it. Everything it must never touch is left out here, in one place: passwords,
// keys, cards and bank numbers, files, and every button that saves, sends or removes.

import { settleCommas } from "../typedAmount";

export type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type BoxType = "text" | "long" | "number" | "date" | "time" | "pick" | "switch";
export type Box = { n: number; label: string; type: BoxType; options?: string[]; el: Control | HTMLElement };
export type Door = { n: number; label: string; el: HTMLElement };

const SECRET = /pass(word|code)|secret|\b(api|private|access) key\b|\bkey\b|token|\bpin\b|card number|\bcv[cv]\b|expiry|security code|verification|sign-?in code|account number|routing|transit|institution|\biban\b|\bbank\b/i;
const SEARCH = /^(search|find|filter|sort|look for)\b/i;
/** A button that only opens something. Anything that could save, send, pay or remove is never pressed. */
const OPENS = /^\+?\s*(edit$|new\s|(add|create|make|edit|write|record|issue|log(?=\s+(?!as\b))|give|block|set up|more|show)\s+\S)/i;
const NEVER = /\b(save|send|pay|refund|delete|remove|publish|archive|cancel|connect|download|import|export|print|charge|void|close|all)\b/i;
const SAVES = /^(save|create|add|make|record|send|book|issue|publish|write (it )?down|done|update)\b/i;

const words = (s: string | null | undefined) => String(s || "").replace(/\s+/g, " ").replace(/\s*[*:]\s*$/, "").trim();
const seen = (el: Element) => (typeof (el as any).checkVisibility === "function" ? (el as any).checkVisibility({ visibilityProperty: true }) : true) && !el.closest("[hidden], [inert], [aria-hidden='true'], nav, .hp-worker, .hp-float, .hp-chat");

/** The name a person reads beside the box. */
export function labelOf(el: HTMLElement): string {
  const by = el.getAttribute("aria-labelledby");
  if (by) { const text = words(by.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent || "").join(" ")); if (text) return text; }
  const own = words(el.getAttribute("aria-label"));
  if (own) return own;
  const label = (el as HTMLInputElement).labels?.[0];
  if (label) {
    const copy = label.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("input, select, textarea, button, small, .rp-hint").forEach((c) => c.remove());
    const text = words(copy.textContent);
    if (text) return text;
  }
  return words(el.getAttribute("placeholder") || el.getAttribute("title"));
}

const typeOf = (el: HTMLElement): BoxType | null => {
  if (el.getAttribute("role") === "switch" || (el as HTMLInputElement).type === "checkbox") return "switch";
  if (el instanceof HTMLSelectElement) return el.multiple ? null : "pick";
  if (el instanceof HTMLTextAreaElement) return "long";
  if (!(el instanceof HTMLInputElement)) return null;
  if (/^(number)$/.test(el.type) || /^(decimal|numeric)$/.test(el.inputMode)) return "number";
  if (el.type === "date" || el.type === "time") return el.type;
  return /^(text|email|tel|url)$/.test(el.type) ? "text" : null;
};

/** A name can't slip out on a page about people: only plain words, with no capital after the first, are passed on. */
export const plainOnly = (label: string) => !/[A-ZÀ-Þ]/.test(label.slice(1)) && !/[@\d]/.test(label);

/** The part of the page being worked on: the window on top when one is open, else the page. */
export function pageRoot(doc: Document = document): HTMLElement {
  const windows = [...doc.querySelectorAll<HTMLElement>("[role='dialog'], dialog[open]")].filter(seen);
  return windows.at(-1) || doc.querySelector<HTMLElement>("main") || doc.body;
}

export function boxesOn(root: HTMLElement, people: boolean): Box[] {
  const found: Box[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("input, textarea, select, [role='switch']")) {
    const type = typeOf(el), label = labelOf(el).slice(0, 90);
    if (!type || !label || !seen(el) || (el as HTMLInputElement).disabled || (el as HTMLInputElement).readOnly) continue;
    if (SECRET.test(label) || SECRET.test((el as HTMLInputElement).name || "") || /^(cc-|current-password|new-password|one-time-code)/.test(el.getAttribute("autocomplete") || "")) continue;
    if (SEARCH.test(label) || (el as HTMLInputElement).type === "search" || (people && !plainOnly(label))) continue;
    if (type === "switch" && people && !el.closest("form, [role='dialog']")) continue;
    const options = type === "pick" && !people ? [...(el as HTMLSelectElement).options].filter((o) => !o.disabled).map((o) => words(o.textContent)).filter(Boolean).slice(0, 40) : undefined;
    found.push({ n: found.length + 1, label, type, el, ...(options ? { options } : {}) });
    if (found.length === 80) break;
  }
  return found;
}

export function doorsOn(root: HTMLElement, people: boolean): Door[] {
  const all = [...root.querySelectorAll<HTMLElement>("button, [role='tab'], summary")].filter((el) => seen(el) && !(el as HTMLButtonElement).disabled && (el as HTMLButtonElement).form == null);
  const named = all.map((el) => ({ el, label: words(el.textContent).slice(0, 60) })).filter(({ el, label }) => {
    const opens = el.matches("[role='tab'], summary, [aria-expanded='false'], [aria-haspopup]") || OPENS.test(label);
    return label && opens && !NEVER.test(label) && el.getAttribute("aria-selected") !== "true" && !(people && !plainOnly(label));
  });
  // The same words on every row ("Edit") don't say which row.
  return named.filter((a) => named.filter((b) => b.label === a.label).length === 1).slice(0, 40).map((d, i) => ({ n: i + 1, ...d }));
}

/** The words on the button the owner presses to keep it. */
export function saveButton(root: HTMLElement): string {
  const all = [...root.querySelectorAll<HTMLElement>("button")].filter((b) => seen(b) && SAVES.test(words(b.textContent)));
  const best = all.filter((b) => /rp-btn-primary/.test(b.className) || (b as HTMLButtonElement).type === "submit" && (b as HTMLButtonElement).form).at(-1);
  return best ? words(best.textContent).slice(0, 40) : "Save";
}

const same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() === b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Which choice was meant: its exact words, or the only one that holds them. */
export function choiceFor(select: HTMLSelectElement, said: string): HTMLOptionElement | null {
  const all = [...select.options].filter((o) => !o.disabled);
  const exact = all.find((o) => same(words(o.textContent), said)) || all.find((o) => o.value && same(o.value, said));
  if (exact) return exact;
  const near = said.trim().length > 2 ? all.filter((o) => words(o.textContent).toLowerCase().includes(said.trim().toLowerCase())) : [];
  return near.length === 1 ? near[0] : null;
}

export const isOn = (el: HTMLElement) => (el instanceof HTMLInputElement ? el.checked : el.getAttribute("aria-checked") === "true");
export const readBox = (box: Box) => {
  if (box.type === "switch") return isOn(box.el) ? "On" : "Off";
  const el = box.el as Control;
  return el instanceof HTMLSelectElement ? words(el.selectedOptions[0]?.textContent) : el.value;
};

/** Types into a box the way a person does, so the page's own code hears it. */
export function typeInto(el: Control, value: string) {
  const kind = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/** A day or a time as people read it; anything else as it is. */
export function readable(type: BoxType, value: string) {
  if (type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  if (type === "time" && /^\d{2}:\d{2}/.test(value)) return new Date(`2000-01-01T${value.slice(0, 5)}:00`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return value;
}

/** What will be typed, or why it can't be. */
export function valueFor(box: Box, said: string): { value: string; shown: string } | null {
  const value = said.trim();
  if (box.type === "pick") { const o = choiceFor(box.el as HTMLSelectElement, value); return o && { value: o.value, shown: words(o.textContent) }; }
  if (box.type === "switch") return /^(on|off)$/i.test(value) ? { value: value.toLowerCase(), shown: /^on$/i.test(value) ? "On" : "Off" } : null;
  if (box.type === "number") { const n = settleCommas(value.replace(/[$€£%\s]/g, "")); return /^-?\d+(\.\d+)?$/.test(n) ? { value: n, shown: n } : null; }
  if (box.type === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? { value, shown: value } : null;
  if (box.type === "time") { const t = /^(\d{1,2}):(\d{2})/.exec(value); return t ? { value: `${t[1].padStart(2, "0")}:${t[2]}`, shown: `${t[1].padStart(2, "0")}:${t[2]}` } : null; }
  const max = (box.el as HTMLInputElement).maxLength, cut = max > 0 ? value.slice(0, max) : value;
  return cut ? { value: cut, shown: cut } : null;
}
