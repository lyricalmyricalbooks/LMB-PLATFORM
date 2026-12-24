// Cash float and End of day (24 December 2026): the cash typed as one total, or counted note by note and coin by coin,
// which adds itself up. Both windows keep only the total, as before.
import { useId, useState } from "react";
import { SHOP_CURRENCY } from "../moneySign";
import { TextField } from "../riso/components";
import { Chips } from "../riso/popup";
import { money } from "./till";

const EURO = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05];
/** What sits in a drawer, largest first. */
const PIECES: Record<string, number[]> = {
  CAD: [100, 50, 20, 10, 5, 2, 1, 0.25, 0.1, 0.05], USD: [100, 50, 20, 10, 5, 1, 0.25, 0.1, 0.05, 0.01], EUR: EURO, GBP: [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01],
  AUD: [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05], NZD: [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1],
};
export const piecesOf = (currency: string): number[] => PIECES[currency.toUpperCase()] || [];
/** The counts added up, in whole cents so ten dimes are exactly a dollar. A box left empty or half typed is none. */
export function countedCents(counts: Record<string, string>): number {
  return Object.entries(counts).reduce((n, [piece, count]) => n + Math.round(Number(piece) * 100) * (/^\d+$/.test(count.trim()) ? Number(count) : 0), 0);
}

export function CashCount({ label, value, onChange, hint, currency = SHOP_CURRENCY }: { label: string; value: string; onChange: (v: string) => void; hint?: string; currency?: string }) {
  const [how, setHow] = useState<"total" | "count">("total");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const id = useId();
  const pieces = piecesOf(currency);
  const set = (piece: number, n: string) => {
    const next: Record<string, string> = { ...counts, [piece]: n };
    setCounts(next);
    onChange(Object.values(next).some((x: string) => x.trim()) ? (countedCents(next) / 100).toFixed(2) : "");
  };
  return (
    <div className="rp-cashcount">
      {pieces.length > 0 && <Chips label="How to count" hideLabel options={[{ value: "total", label: "Type the total" }, { value: "count", label: "Count notes and coins" }]} value={how} onChange={setHow} />}
      {how === "count" && (
        <ul aria-label="Notes and coins">
          {pieces.map((p) => (
            <li key={p}><label htmlFor={`${id}-${p}`}>{money(p, currency)}</label>
              <input id={`${id}-${p}`} type="number" inputMode="numeric" min={0} step={1} placeholder="0" value={counts[p] || ""} onChange={(e) => set(p, e.target.value)} /></li>
          ))}
        </ul>
      )}
      <TextField label={label} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={value} hint={hint} onChange={(e) => { onChange(e.target.value); setCounts({}); }} />
    </div>
  );
}
