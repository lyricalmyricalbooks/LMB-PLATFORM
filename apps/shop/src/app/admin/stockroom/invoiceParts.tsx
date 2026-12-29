// What the invoice screens share: one save with its result in plain words, and the note that says it.
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import type { SaveStep } from "./invoiceSend";

type Rec = Record<string, any>;
export type InvoiceNotice = { tone: "ok" | "warn" | "error"; lines: string[] };
/** A saved book, what to say about it, and an invoice to show next (its link is there to copy, or something on it still needs the owner). */
export type BookSaved = (bookId: string, state: Rec, notice: InvoiceNotice, showNext?: string) => void;

export function Note({ notice }: { notice: InvoiceNotice }) {
  return <div className="rp-sk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

/** One book save: the result in plain words, or the refusal. Never throws. */
export async function saveBook(bookId: string, mutate: (s: Rec) => Rec, done: string): Promise<{ ok: true; state: Rec; notice: InvoiceNotice } | { ok: false; notice: InvoiceNotice }> {
  try {
    const result = await stockroomWriteApi.saveBookState(bookId, mutate);
    const said = describeResult(result);
    if (result.status === "refused" || result.status === "failed") return { ok: false, notice: { tone: "error", lines: [said.text, "Nothing was changed."] } };
    return { ok: true, state: result.state as Rec, notice: { tone: said.tone, lines: (said.tone === "ok" ? [done] : [done, said.text]).filter(Boolean) } };
  } catch (error) {
    return { ok: false, notice: { tone: "error", lines: [error instanceof Error ? error.message : "That didn't save. Try again.", "Nothing was changed."] } };
  }
}
/** The same save for invoiceSend.ts, which words the whole job itself. */
export const saveStep: SaveStep = (bookId, change) => saveBook(bookId, change, "");
