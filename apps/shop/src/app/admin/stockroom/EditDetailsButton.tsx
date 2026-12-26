// Stockroom › Stock › one item › Edit details (catalogEdit.ts). Saved through updateSetting("catalog").
import { useState } from "react";

import { Dialog, PageActions, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { useShopWords } from "../shopWords";
import { detailsFormOf, type DetailsForm, withDetails, withNewItem } from "./catalogEdit";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { SHOP_CURRENCY } from "../moneySign";

/** Edit an item (`id` + `book`), or add one when `id` is left out. `inHeader` puts the button by the page title. */
export function EditDetailsButton({ id, book, onSaved, inHeader }: { id?: string; book: Record<string, any>; onSaved: () => void; inHeader?: boolean }) {
  const w = useShopWords();
  const [form, setForm] = useState<DetailsForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: string; text: string } | null>(null);
  const set = (k: keyof DetailsForm) => (e: { target: { value: string } }) => setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  async function save() {
    if (!form || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await stockroomWriteApi.updateSetting("catalog", id ? withDetails(id, form) : withNewItem(form, book.currency || SHOP_CURRENCY));
      const d = describeResult(r);
      if (r.status === "saved" || r.status === "unchanged") { setForm(null); onSaved(); } else setMsg(d);
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : "Nothing was saved. Try again." });
    }
    setBusy(false);
  }
  const open = () => { setMsg(null); setForm(detailsFormOf(book)); };
  const label = id ? "Edit details" : w("Add book");
  return (
    <>
      {inHeader
        ? <PageActions><PrimaryButton onClick={open}>{label}</PrimaryButton></PageActions>
        : <SecondaryButton size="sm" onClick={open}>{label}</SecondaryButton>}
      {form && (
        <Dialog open onClose={() => setForm(null)} title={id ? "Edit details" : w("Add book")}
          footer={<><SecondaryButton onClick={() => setForm(null)}>Cancel</SecondaryButton><PrimaryButton busy={busy} onClick={() => void save()}>{id ? "Save changes" : w("Add book")}</PrimaryButton></>}>
          <TextField label={w("book") === "book" ? "Title" : "Name"} value={form.title} onChange={set("title")} />
          <TextField label={w("Author")} value={form.author} onChange={set("author")} />
          <TextField label={w("book") === "book" ? "Print run" : "How many you had made"} hint={w("book") === "book" ? "Copies printed" : undefined} type="number" min={0} value={form.maxPrint} onChange={set("maxPrint")} />
          <TextField label={`List price (${book.currency || SHOP_CURRENCY})`} type="number" min={0} step="0.01" value={form.listPrice} onChange={set("listPrice")} />
          <TextField label="Running low at" hint={w("Copies left")} type="number" min={0} value={form.threshold} onChange={set("threshold")} />
          <TextField label={`${w("book") === "book" ? "Production cost" : "What it cost to make"} (${book.currency || SHOP_CURRENCY})`} hint={w("book") === "book" ? "The whole run" : "For all of them"} type="number" min={0} step="0.01" value={form.productionCost} onChange={set("productionCost")} />
          {msg && <p className="rp-sr-save" data-tone={msg.tone} role="alert">{msg.text}</p>}
        </Dialog>
      )}
    </>
  );
}
