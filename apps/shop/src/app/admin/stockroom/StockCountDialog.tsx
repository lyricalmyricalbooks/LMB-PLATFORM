// Tax & Bookkeeping › Tax centre › Income tax › Count your stock (round two, 24 December 2026): one box per product with what
// the books say beside it, and what the count is worth. The rules are stockCount.ts; the stock itself never changes here.
import { ClipboardList } from "lucide-react";
import { useMemo, useState } from "react";

import { Dialog, GhostButton, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { FormField } from "../riso/FormKit";
import { countValue, type SheetRow, type StockCount } from "./stockCount";
import { AmountInput } from "../riso/AmountInput";

export function StockCountDialog({ year, rows, saved, lastYear, today, money, busy, onSave, onClear, onClose }: {
  year: string; rows: SheetRow[]; saved: StockCount | null; /** Last year's closing value, when it was counted here. */ lastYear: number | null; today: string; money: (n: number) => string; busy: boolean;
  onSave: (count: StockCount) => void; onClear: () => void; onClose: () => void;
}) {
  const [counts, setCounts] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(saved?.items || {}).map(([id, n]) => [id, String(n)])));
  const [opening, setOpening] = useState(saved?.opening != null ? String(saved.opening) : lastYear !== null ? String(lastYear) : "");
  const [query, setQuery] = useState("");
  const sum = useMemo(() => countValue(rows, counts), [rows, counts]);
  const q = query.trim().toLowerCase(), listed = q ? rows.filter((r) => r.title.toLowerCase().includes(q)) : rows;
  const gone = Math.round((sum.expected - sum.value) * 100) / 100, early = today < `${year}-12-31`;
  const first = parseFloat(opening);
  const save = () => onSave({ at: today, value: sum.value, expected: sum.expected, opening: Number.isFinite(first) && first >= 0 ? first : null, items: sum.items });
  return (
    <Dialog open onClose={onClose} title={`Count your stock for ${year}`} mark={{ icon: <ClipboardList size={20} />, tone: "sky" }}
      description={early ? "Count on Dec 31, or as close to it as you can. You can save part of it and come back." : `What was on your shelves at the end of ${year}.`}
      footerStart={saved ? <GhostButton onClick={onClear}>Take the count off</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} onClick={save}>Save the count</PrimaryButton></>}>
      {rows.length > 8 && <SearchField label="Search your products" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />}
      <ul className="rp-tc-costs" data-count="">
        {listed.map((r) => (
          <li key={r.id}><span><b>{r.title}</b><small>{r.away > 0 ? `${r.expected} here, ${r.away} more with stockists` : `${r.expected} in your books`}{r.noRate ? ". Its cost waits for an exchange rate" : r.unitCost ? "" : ". No making cost yet, so it adds nothing"}</small></span>
            <input className="rp-input" type="number" inputMode="numeric" min={0} step={1} placeholder={String(r.expected)} aria-label={`Counted: ${r.title}`} value={counts[r.id] ?? ""} onChange={(e) => { const v = e.target.value; setCounts((c) => ({ ...c, [r.id]: v })); }} /></li>
        ))}
        {!listed.length && <li><span><small>Nothing matches that search.</small></span></li>}
      </ul>
      <FormField label={`Worth of your stock when ${year} began`} hint={lastYear !== null ? `From your ${Number(year) - 1} count.` : `The closing stock on your ${Number(year) - 1} return. Leave it empty if you don't have it, or type 0 if you had none.`}>
        {(p) => <AmountInput {...p} className="rp-input" type="number" inputMode="decimal" min={0} step="0.01" value={opening} onChange={(e) => setOpening(e.target.value)} />}
      </FormField>
      <p className="rp-ex-answer" role="status"><b>{money(sum.value)}</b> of stock, at what it cost you to make. {gone > 0 ? `${money(gone)} is missing, and counts as a cost of the year.` : gone < 0 ? `${money(-gone)} more than your books say.` : sum.counted ? "The same as your books." : "A box left empty counts as your books say."}</p>
      {gone !== 0 && <p className="rp-money-note">This is only for your return. If you also write the missing ones off as a cost, it counts twice.</p>}
    </Dialog>
  );
}
