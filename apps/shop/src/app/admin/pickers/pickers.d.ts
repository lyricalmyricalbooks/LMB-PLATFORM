// GENERATED from shared/pickers/pickers.d.ts by shared/pickers/sync.mjs. Edit the source, never this copy.
/** See pickers.js. */
export function startPickers(options?: {
  root?: Document; phone?: () => boolean; leave?: string;
  colours?: () => { site?: string[]; last?: string[] }; used?: (colour: string) => void; also?: (label: string) => string;
}): () => void;
export type PickerRow = { at?: number; label?: string; hint?: string; also?: string; off?: boolean; on?: boolean; head?: string; line?: boolean };
export function optionsOf(select: HTMLSelectElement): PickerRow[];
export function matching(rows: PickerRow[], query: string): PickerRow[];
export function readDay(words: string, how?: { back?: boolean; near?: boolean; today?: string }): string | null;
export function quickDays(how: { min?: string; max?: string; today: string }): [string, number][];
export function readTime(words: string, half?: boolean): string | null;
export function timesFor(how?: { step?: number; min?: string; max?: string; value?: string }): string[];
export function whereTo(box: { left: number; right: number; top: number; bottom: number }, size: { width: number; height: number }, room: { width: number; height: number }, whole?: boolean): { left: number; top: number; height: number };
export function hexToHsv(hex: string): { h: number; s: number; v: number } | null;
export function hsvToHex(hsv: { h: number; s: number; v: number }): string;
export function dayKey(day: Date): string;
export function fromKey(day: string): Date;
export function plusDays(day: string, n: number): string;
