// Tax & Bookkeeping › Reports › Get the tax pack (round two, 24 December 2026): the whole year in one zip, with what still
// needs a look before it goes (receipts missing, the tax on in-person sales). The files are taxPack.ts.
import { BookOpenText, ChartColumn, FileArchive, ReceiptText } from "lucide-react";
import { useState } from "react";

import { RowPic } from "../riso/board";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { CheckLine } from "./MoneyOverview";
import { inPersonRule, inPersonTaxNow, inPersonWords } from "./inPersonTax";
import { InPersonTaxDialog } from "./InPersonTaxDialog";
import type { SaveNote } from "./saveTaxCenter";

type Row = Record<string, any>;

export function TaxPackDialog({ year, taxCenter, settings, missing, ready, running, onTaxCenter, onReceipts, onDownload, onClose }: {
  year: string; taxCenter: Row | null; settings: Row | null; /** Costs with no receipt kept. */ missing: number; /** Orders are in, so the sales tax is right. */ ready: boolean; /** The year isn't over. */ running: boolean;
  onTaxCenter?: (tc: Row) => void; onReceipts?: () => void; onDownload: (say: (text: string) => void) => Promise<SaveNote>; onClose: () => void;
}) {
  const { from } = inPersonTaxNow(settings, taxCenter), rule = inPersonRule(settings, taxCenter, "");
  const [editing, setEditing] = useState(false), [note, setNote] = useState<SaveNote | null>(null), [busy, setBusy] = useState(false);
  const say = note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>;

  async function download() {
    setBusy(true); setNote({ tone: "busy", text: "Putting your tax pack together…" });
    setNote(await onDownload((text) => setNote({ tone: "busy", text }))); setBusy(false);
  }

  if (editing && onTaxCenter) return <InPersonTaxDialog taxCenter={taxCenter} onTaxCenter={onTaxCenter} closeLabel="Back" onClose={(said) => { setEditing(false); setNote(said || null); }} />;
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title={`Your ${year} tax pack`} mark={{ icon: <FileArchive size={20} />, tone: "mint" }} description="Everything about the year in one zip, to keep or to send."
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Close</SecondaryButton><PrimaryButton busy={busy} onClick={() => void download()}>Download</PrimaryButton></>}>
      <div className="rp-rep-pack">
        <ul className="rp-rep-in">
          <li><RowPic icon={ChartColumn} tone="mint" /><div><b>The year’s reports</b><small>Profit and loss, what you own and owe, costs by category</small></div></li>
          <li><RowPic icon={BookOpenText} tone="sky" /><div><b>Every sale and cost</b><small>The full ledger, sales tax and what makers earned</small></div></li>
          <li><RowPic icon={ReceiptText} tone="apricot" /><div><b>Your receipts</b><small>Each one named by its date, cost and amount</small></div></li>
        </ul>
        <ul className="rp-ov-checks">
          {running && <CheckLine ok={false} text={`${year} isn’t over, so this is the year so far`} />}
          <CheckLine ok={!missing} text={missing ? `${missing} ${missing === 1 ? "cost has" : "costs have"} no receipt` : "No receipts missing"} action={missing && onReceipts ? <SecondaryButton size="sm" onClick={onReceipts}>Add them</SecondaryButton> : undefined} />
          {!ready && <CheckLine ok={false} text="Website orders haven’t loaded, so sales tax would be empty" />}
          <CheckLine ok text={rule ? `In-person sales: ${inPersonWords(rule)}, ${rule.included ? "in the prices" : "on top"}${!from || from.fromAnswers ? ", from your Sales tax answers" : ""}` : "In-person sales: no tax in them"}
            action={onTaxCenter ? <SecondaryButton size="sm" onClick={() => { setNote(null); setEditing(true); }}>Change</SecondaryButton> : undefined} />
        </ul>
        {say}
      </div>
    </Dialog>
  );
}
