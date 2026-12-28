// Receipt finder: adding many receipts, or attaching them to costs that miss theirs, in one go. Every file is kept first,
// three at a time; then the books are saved once; only then are the emails cleared. One that can't be kept stays in the
// list and is named. Running it twice adds nothing twice: a receipt always makes the same cost.
import type { ReceiptInboxApi } from "./receiptInboxApi";
import { receiptUploads, type uploadReceipt } from "./receiptUpload";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { addBusinessExpense, checkExpense, type ExpenseForm } from "./taxExpense";
import { attachReceipt } from "./taxLedger";
import { taxRatesApi } from "./taxRates";
import { addRule } from "./taxRules";

type Row = Record<string, any>;
export type ToSave = { /** The waiting receipt. */ id: string; name: string; form: ExpenseForm; /** The cost it goes on; without it a new one is made. */ costId?: string; /** Sort this seller there from now on. */ always?: boolean };
export type SaveResult = { saved: string[]; failed: string[]; note: SaveNote; taxCenter?: Row };

/** The cost a receipt makes, always the same number for the same receipt. */
export function costIdOf(receiptId: string): number {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of receiptId) { const c = ch.codePointAt(0)!; a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & (b >>> 0)) + (a >>> 0);
}

const few = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ").replace(/, ([^,]*)$/, " and $1"));

export async function saveReceipts(items: ToSave[], taxCenter: Row | null, { api, upload = receiptUploads.upload, onStep }: { api: Pick<ReceiptInboxApi, "file" | "doneAll">; upload?: typeof uploadReceipt; onStep?: (done: number, of: number) => void }): Promise<SaveResult> {
  const urls = new Map<string, string>(), failed: ToSave[] = [], queue = items.map((it, i) => ({ it, i })), stamp = Date.now();
  let through = 0;
  onStep?.(0, items.length);
  await Promise.all([0, 1, 2].map(async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { it, i } = next;
      // Each has its own moment, so two files with the same name never land on each other.
      try { urls.set(it.id, await upload(await api.file(it.id), stamp + i)); } catch (error) { console.error("A receipt's file couldn't be kept", error); failed.push(it); }
      onStep?.(++through, items.length);
    }
  }));
  const ready = items.filter((it) => urls.has(it.id) && (it.costId || checkExpense(it.form).ok));
  const lost = few(failed.map((f) => f.name));
  if (!ready.length) return { saved: [], failed: failed.map((f) => f.id), note: { tone: "error", text: failed.length === 1 ? `The receipt from ${lost} couldn’t be opened just now. Nothing was added. Try again in a minute.` : "Those receipts couldn’t be opened just now. Nothing was added. Try again in a minute." } };
  const rates = await taxRatesApi.expenseRatesFor(ready.filter((it) => !it.costId).map((it) => it.form), taxCenter).catch(() => ({}));
  const told = (list: ToSave[]) => { const added = list.filter((it) => !it.costId).length, attached = list.length - added; return [added ? `${added} ${added === 1 ? "cost" : "costs"} added, ${added === 1 ? "with its receipt" : "each with its receipt"}` : "", attached ? `${attached} ${attached === 1 ? "receipt" : "receipts"} attached` : ""].filter(Boolean).join(" and "); };
  const r = await saveTaxCenter((current) => ready.reduce<Row | null>((tc, it) => {
    if (it.costId) return attachReceipt(tc, it.costId, urls.get(it.id)!);
    const id = costIdOf(it.id);
    if ((Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses as Row[] : []).some((e) => e.id === id)) return tc;
    const next = attachReceipt(addBusinessExpense(tc, it.form, Number(it.form.amount), id, new Date(), undefined, rates), id, urls.get(it.id)!);
    const ruled = it.always ? addRule(next, { match: it.form.vendor || it.name, cat: it.form.cat }, `rule-${id}`, new Date().toISOString()) : null;
    return ruled && "taxCenter" in ruled ? ruled.taxCenter : next;
  }, current) || {}, `${told(ready)}.`);
  if (!r.ok) return { saved: [], failed: items.map((it) => it.id), note: r.note };
  // A cost taken out on another device meanwhile holds no receipt: that one stays in the list, and sorts afresh.
  const there = new Set((Array.isArray(r.taxCenter?.businessExpenses) ? r.taxCenter!.businessExpenses as Row[] : []).map((e) => String(e.id)));
  const gone = ready.filter((it) => it.costId && !there.has(String(it.costId))), kept = ready.filter((it) => !gone.includes(it));
  const saved = kept.map((it) => it.id);
  // If this fails the costs are safe: next time each reads "Already in your costs".
  if (saved.length) await api.doneAll(saved).catch((error) => console.error("The emails couldn't be cleared", error));
  const left = [
    failed.length ? `${lost} couldn’t be opened just now and ${failed.length === 1 ? "is" : "are"} still in the list.` : "",
    gone.length ? `The ${gone.length === 1 ? "cost" : "costs"} for ${few(gone.map((g) => g.name))} ${gone.length === 1 ? "was" : "were"} taken out meanwhile, so ${gone.length === 1 ? "its receipt is" : "their receipts are"} still in the list.` : "",
  ].filter(Boolean);
  const text = [kept.length ? `${told(kept)}.` : "", ...left].filter(Boolean).join(" ");
  return { saved, failed: [...failed, ...gone].map((f) => f.id), taxCenter: r.taxCenter, note: left.length && r.note.tone === "ok" ? { tone: "warn", text } : r.note };
}
