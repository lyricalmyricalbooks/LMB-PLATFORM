// Receipt finder, one receipt at a time: the receipt itself beside what was read from it, the reason it needs a look, and
// the boxes to put right before it is added.
import { ExternalLink, Mail } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { Checkbox, Dialog, GhostButton, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { usePhone } from "../usePhone";
import { dayText } from "./CostsList";
import type { Found } from "./receiptSort";
import type { ReceiptInboxApi } from "./receiptInboxApi";
import type { SaveNote } from "./saveTaxCenter";
import { checkExpense, EXPENSE_CATEGORIES, EXPENSE_CURRENCIES, type ExpenseErrors, type ExpenseForm } from "./taxExpense";

const site = (link: string) => { try { return new URL(link).hostname.replace(/^www\./, ""); } catch { return ""; } };

const LinkOut = ({ link }: { link: string }) => <a className="rp-btn rp-btn-secondary rp-btn-sm" href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> Open it on {site(link)}</a>;
/** With no amount the link is what the owner needs first, so it sits at the top of the form, not under the email. */
const linkFirst = (found: Found) => !!found.r.link && !Number(found.form.amount);

/** The receipt: its photo or PDF on a computer; on a phone the email's words, with the file one press away. */
function Paper({ found, api }: { found: Found; api: ReceiptInboxApi }) {
  const phone = usePhone(), { r } = found;
  const [file, setFile] = useState<{ url: string; image: boolean } | null>(null), [words, setWords] = useState<string | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true, url = "";
    const say = () => api.words(r.id).then((t) => { if (alive) setWords(t.trim() || r.snippet); }).catch(() => { if (alive) setWords(r.snippet); });
    if (r.hasFile) api.file(r.id).then((f) => { url = URL.createObjectURL(f); if (alive) setFile({ url, image: f.type.startsWith("image/") }); else URL.revokeObjectURL(url); }).catch(() => { if (alive) { setFailed(true); void say(); } });
    if (!r.hasFile || phone) void say();
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [api, r.id, r.hasFile, r.snippet, phone]);
  return (
    <div className="rp-rf-paper">
      <div className="rp-rf-paperhead"><b>{r.subject || found.name}</b><small>{[found.name, dayText(r.receivedAt.slice(0, 10), true)].filter(Boolean).join(", ")}</small></div>
      {file && !phone && (file.image ? <img src={file.url} alt={`The receipt from ${found.name}`} /> : <iframe src={`${file.url}#toolbar=0&navpanes=0`} title={`The receipt from ${found.name}`} />)}
      {file && phone && <a className="rp-btn rp-btn-secondary rp-btn-sm" href={file.url} target="_blank" rel="noopener noreferrer">Open the receipt</a>}
      {failed && <p>The file couldn’t be opened just now. This is what the email says.</p>}
      {words ? <pre>{words}</pre> : !file && !failed ? <p role="status">Opening it…</p> : null}
      {r.link && !linkFirst(found) && <LinkOut link={r.link} />}
    </div>
  );
}

export function ReceiptLook({ found, place, base, api, busy, note, onAdd, onAttach, onClear, onSkip, onClose }: {
  found: Found; place: { at: number; of: number }; base: string; api: ReceiptInboxApi; busy: boolean; note: SaveNote | null;
  onAdd: (form: ExpenseForm, always: boolean) => void; onAttach: () => void; /** `true`: it wasn't a receipt. */ onClear: (no: boolean) => void; onSkip: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState<ExpenseForm>(found.form), [errors, setErrors] = useState<ExpenseErrors>({}), [always, setAlways] = useState(false), [own, setOwn] = useState(false);
  const currencies = useMemo(() => [base, ...EXPENSE_CURRENCIES.filter((c) => c !== base)], [base]);
  const set = (patch: Partial<ExpenseForm>) => { setForm((f) => ({ ...f, ...patch })); setErrors({}); };
  const line = found.line, fits = !!line && line.receipt === "missing" && line.scope === "business" && found.group !== "out";
  const several = place.of > 1, attachFirst = found.group === "match" && !own;
  const add = () => { const c = checkExpense(form); if (!c.ok) { setErrors(c.errors); return; } onAdd(form, always); };
  const why = found.why || (attachFirst ? { title: "It fits a cost with no receipt", text: `“${line!.desc || line!.vendor}”, ${fmt(line!.amount, line!.currency)}, ${dayText(line!.date, true)}.` } : null);
  return (
    <Dialog open onClose={onClose} size="wide" title={found.name} description={several ? `${place.at} of ${place.of} to look at` : undefined} mark={{ node: <Mail size={22} /> }}
      footerStart={<GhostButton disabled={busy} onClick={() => onClear(!line || found.group === "new")}>{line && found.group !== "match" ? "It’s the same one" : "Not a receipt"}</GhostButton>}
      footer={<>{several && <SecondaryButton disabled={busy} onClick={onSkip}>Skip</SecondaryButton>}
        {attachFirst ? <><SecondaryButton disabled={busy} onClick={() => setOwn(true)}>It’s another cost</SecondaryButton><PrimaryButton busy={busy} onClick={onAttach}>Attach it</PrimaryButton></>
          : <>{fits && found.group === "check" && <SecondaryButton disabled={busy} onClick={onAttach}>Attach it to that cost</SecondaryButton>}<PrimaryButton busy={busy} onClick={add}>Add it</PrimaryButton></>}</>}>
      <div className="rp-rf-look">
        <Paper found={found} api={api} />
        <div className="rp-rf-form">
          {why && <div className="rp-rf-why"><b>{why.title}</b><p>{why.text}</p>{linkFirst(found) && <LinkOut link={found.r.link!} />}</div>}
          {note?.tone === "error" && <p className="rp-sr-save" data-tone="error" role="alert">{note.text}</p>}
          {!attachFirst && <form onSubmit={(e) => { e.preventDefault(); add(); }}>
            <TextField label="What was it for?" value={form.desc} error={errors.desc} maxLength={200} onChange={(e) => set({ desc: e.target.value })} />
            <TextField label="Who was paid" value={form.vendor || ""} maxLength={120} onChange={(e) => set({ vendor: e.target.value })} />
            <div className="rp-rf-pair" data-three=""><TextField label="Total" type="number" inputMode="decimal" step="any" min={0} value={form.amount} error={errors.amount} onChange={(e) => set({ amount: e.target.value })} />
              <SelectField label="Currency" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</SelectField>
              <TextField label="Tax in it" type="number" inputMode="decimal" step="any" min={0} value={form.taxPaid || ""} error={errors.taxPaid} onChange={(e) => set({ taxPaid: e.target.value })} /></div>
            <div className="rp-rf-pair"><TextField label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => set({ date: e.target.value })} />
              <SelectField label="Category" value={form.cat} error={errors.cat} onChange={(e) => { set({ cat: e.target.value }); setAlways(true); }}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</SelectField></div>
            <Checkbox label={`Always use this category for ${form.vendor || found.name}`} checked={always} onChange={(e) => setAlways(e.target.checked)} />
            <button type="submit" hidden />
          </form>}
        </div>
      </div>
    </Dialog>
  );
}
