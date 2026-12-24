// Mark an invoice paid (24 December 2026): the day the money arrived, how it came, and a receipt if the owner wants one.
// Used by the Invoices list, one invoice, and a stockist's drawer. Saved through the stockroom write layer; the receipt
// goes out only once the payment is saved.
import { useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";
import { localDay } from "@stockroom/calendar-day.js";

import { US_SHOP } from "../moneySign";
import { Dialog, PrimaryButton, SecondaryButton, TextArea, TextField, Toggle } from "../riso/components";
import { Chips, FootSum, Pan } from "../riso/popup";
import { useShopWords } from "../shopWords";
import { DayChips } from "./SaleBasket";
import { markInvoicePaid, moneyText, type Owed } from "./stockists";
import { stockistReceiptApi } from "./stockistReceipt";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";

type Rec = Record<string, any>;
export type PaidNotice = { tone: "ok" | "warn" | "error"; lines: string[] };
export type PayableInvoice = { id: string; bookId: string; num: string; from: string; total: number; code: string; date?: string; dueDate?: string; email?: string; /** Not a stockist: nothing is held against them in the ledger. */ person?: boolean };

const HOW = [
  { value: "Bank transfer", label: "Bank transfer" }, { value: "Card", label: "Card" }, { value: "Cash", label: "Cash" },
  { value: "Cheque", label: US_SHOP ? "Check" : "Cheque" }, { value: "other", label: "Something else" },
] as const;

/** The stored moment for a chosen day: now for today, the middle of any other day. */
export const paidMoment = (day: string, now = Date.now(), today = localDay()) => (day === today ? now : Date.parse(`${day}T12:00:00`));

export function MarkPaidDialog({ invoice, others, onClose, onSaved }: {
  invoice: PayableInvoice; /** What the same customer still owes on other invoices. */ others: Owed[];
  onClose: () => void; onSaved: (bookId: string, state: Rec, notice: PaidNotice) => void;
}) {
  const w = useShopWords();
  const [day, setDay] = useState(() => localDay());
  const [how, setHow] = useState<(typeof HOW)[number]["value"] | null>(null);
  const [howText, setHowText] = useState("");
  const [receipt, setReceipt] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string[]>([]);
  const name = invoice.num || "Invoice";
  const amount = fmt(invoice.total, invoice.code);
  const badDay = !/^\d{4}-\d{2}-\d{2}$/.test(day) ? "Choose the day it arrived." : day > localDay() ? "That day hasn't come yet." : "";

  const pay = async () => {
    if (busy) return;
    if (badDay) { setProblem([badDay]); return; }
    setBusy(true); setProblem([]);
    let result;
    try {
      result = await stockroomWriteApi.saveBookState(invoice.bookId, markInvoicePaid(invoice.id, paidMoment(day), how === "other" ? howText.trim() || "Other" : how || "Other"));
    } catch (error) {
      setBusy(false); setProblem([error instanceof Error ? error.message : "Nothing was saved. Try again."]);
      return;
    }
    const said = describeResult(result);
    if (result.status === "refused" || result.status === "failed") { setBusy(false); setProblem([said.text, "Nothing was changed."]); return; }
    const lines = [`${name} is paid.${said.tone === "ok" ? "" : ` ${said.text}`}`];
    let tone: PaidNotice["tone"] = said.tone;
    if (receipt && invoice.email) {
      try {
        const sent = await stockistReceiptApi.send({ to: invoice.email, stockistName: invoice.from, invoiceNum: invoice.num, amount, paidOn: fmtD(day), ...(note.trim() ? { note: note.trim() } : {}) });
        lines.push(`Receipt emailed to ${sent.to}.`);
      } catch (error) {
        tone = "warn";
        lines.push(`The receipt wasn't sent: ${error instanceof Error ? error.message : "try again later"}. The payment is still saved.`);
      }
    }
    onSaved(invoice.bookId, result.state as Rec, { tone, lines });
  };

  return (
    <Dialog open onClose={busy ? () => undefined : onClose} title={`Mark ${name} paid`} description={`From ${invoice.from}`} unsaved={!!how || receipt}
      footerStart={<FootSum title={`${amount} arrived ${day === localDay() ? "today" : badDay ? "" : `on ${fmtD(day)}`}`}>{others.length ? `${invoice.from} still owes ${moneyText(others)} on other invoices.` : `${invoice.from} has no other unpaid invoice.`}</FootSum>}
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton onClick={() => void pay()} busy={busy} disabled={busy}>{busy ? "Saving…" : "Mark paid"}</PrimaryButton></>}>
      <div className="rp-pop">
        {problem.length > 0 && <div className="rp-error-text" role="alert">{problem.map((l) => <p key={l} style={{ margin: 0 }}>{l}</p>)}</div>}
        <Pan>
          <p className="sb-owed"><strong>{amount}</strong><span>{[invoice.date && `Sent ${fmtD(invoice.date)}`, invoice.dueDate && `${invoice.dueDate.slice(0, 10) < localDay() ? "was due" : "due"} ${fmtD(invoice.dueDate)}`].filter(Boolean).join(", ")}</span></p>
          <DayChips label="When it arrived" value={day} onChange={setDay} error={problem.length ? badDay || undefined : undefined} />
          <Chips label="How they paid" options={HOW} value={how} onChange={(v) => setHow((h) => (h === v ? null : v))} />
          {how === "other" && <TextField label="How did they pay?" value={howText} maxLength={60} onChange={(e) => setHowText(e.target.value)} />}
        </Pan>
        {invoice.email ? (
          <Pan>
            <Toggle label={`Email a receipt to ${invoice.email}`} checked={receipt} onChange={setReceipt} />
            {receipt && <TextArea label="Add a line of your own (optional)" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Pan>
        ) : <p className="rp-hint" style={{ margin: 0 }}>There is no email on this invoice, so no receipt can go out.</p>}
        <p className="rp-hint" style={{ margin: 0 }}>{!invoice.person && w("Its sales are cleared from what they owe. ")}{w("Paid in another currency? Use the stockroom, which asks for the rate.")}</p>
      </div>
    </Dialog>
  );
}
