// Finding what the owner named in the stockroom's records, and saving to them, for the cards the stockroom can finish
// (finishStockroom.ts, finishStockists.ts, finishInvoices.ts). The records are read in the owner's browser only, so the
// names in them never reach the AI.
import { hasPublisherTools } from "../../../shared/shopSells";
import { adminApi } from "../api";
import { currentSells } from "../sells";
import { describeResult, stockroomWriteApi, type BookSaveResult, type SettingSaveResult } from "../stockroom/stockroomWrite";
import { stockroomApi, type StockBook, type StockroomRecords } from "../stockroom/stockroomData";
import type { FinishCheck, Finisher, Row } from "./finish";

export type Rec = Record<string, any>;
export type { Row };
export const UNDO: Row = ["You can", "Undo it"], GONE: Row = ["After", "It can't be brought back"];
export const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString()} ${count === 1 ? one : many}`;
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
export const dayText = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "No day given");

/** Something that can't be done from here, in words for the owner: a card shows it in place of its button. */
export class Stop extends Error {}
export const stop = (words: string): never => { throw new Stop(words); };
/** A finisher whose `check` may stop with words from anywhere inside it. */
export const card = (f: Finisher): Finisher => ({ ...f, check: async (args) => { try { return await f.check(args); } catch (error) { if (error instanceof Stop) return { stop: error.message }; throw error; } } });
/** A card that only shows something. */
export const showing = (check: (args: any) => Promise<Row[]>): Finisher => card({ busy: "", check: async (args) => ({ yes: "", rows: await check(args) }) as FinishCheck, run: async () => "" });

const plain = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const stem = (word: string) => (word.length > 3 ? word.replace(/(?<!s)s$/, "") : word);
/** Those the words can mean: the very name first, then every word of it (mugs finds Mug). */
export function matches<T>(list: T[], said: string, nameOf: (item: T) => string): T[] {
  const want = plain(said);
  if (!want) return [];
  const exact = list.filter((item) => plain(nameOf(item)) === want);
  if (exact.length) return exact;
  const words = want.split(" ").filter((w) => !["the", "a", "an", "my", "our"].includes(w)).map(stem);
  return words.length ? list.filter((item) => { const has = plain(nameOf(item)).split(" ").map(stem); return words.every((w) => has.includes(w)); }) : [];
}
const some = (names: string[]) => (names.length > 5 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0]);
export function one<T>(list: T[], said: string, nameOf: (item: T) => string, missing: string): T {
  const found = matches(list, said, nameOf);
  if (found.length > 1) stop(`Which one do you mean: ${some(found.map(nameOf))}?`);
  return found[0] ?? stop(missing);
}

export const load = async (): Promise<StockroomRecords> => stockroomApi.load();
export const bookIn = (records: StockroomRecords, said: string): StockBook => one(records.books, said, (b) => String(b.title || b.id), `${said} isn't in your stockroom yet, so there's no count to change. To put it there, say "Add ${said} to my stockroom", then ask me again.`);
export const stateOf = (records: StockroomRecords, id: string): Rec => (records.states[id] || {}) as Rec;

function kept(result: BookSaveResult | SettingSaveResult) {
  if (result.status !== "saved" && result.status !== "unchanged") throw new Error(describeResult(result).text);
}
export async function saveBook(id: string, change: (s: Rec) => Rec): Promise<Rec> {
  const result = await stockroomWriteApi.saveBookState(id, change as never);
  kept(result);
  return (result as { state: Rec }).state;
}
export async function saveSetting(key: string, change: (current: unknown) => unknown): Promise<unknown> {
  const result = await stockroomWriteApi.updateSetting(key, change);
  kept(result);
  return (result as { value?: unknown }).value;
}

export async function publishersOnly() {
  if (!hasPublisherTools(currentSells((await adminApi.getFirstWeek()) as never))) stop("Only a shop that sells books keeps copies with an author.");
}

/** A stockist move's own number, made from its card's id: the same card can never file twice, and Undo finds it again. */
export function moveId(id: string): number {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const c of id) { a = Math.imul(a ^ c.charCodeAt(0), 0x01000193); b = Math.imul(b ^ c.charCodeAt(0), 0x5bd1e995); }
  return (a >>> 0) * 0x100000 + ((b >>> 0) & 0xfffff);
}
export const eventId = (id: string) => `evt-helper-${id}`;
