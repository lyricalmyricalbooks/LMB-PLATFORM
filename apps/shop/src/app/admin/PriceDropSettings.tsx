export type PriceDropRules = { dropPercent?: number; everyDays?: number };

export const DROPS = [10, 20, 30];
export const GAPS = [{ value: 30, label: "once a month" }, { value: 90, label: "once every 3 months" }];
export const gapLabel = (days?: number) => (GAPS.find((g) => g.value === days) || GAPS[0]).label;

/** Settings › Emails › It's cheaper now: the smallest drop that counts and how often one person hears (functions/priceDrop.js keeps these rules). */
export function PriceDropSettings({ value, onChange }: { value: PriceDropRules; onChange: (patch: PriceDropRules) => void }) {
  return (
    <>
      <p className="es-sentence">
        When you lower a price by{" "}
        <select className="es-pick" aria-label="The smallest drop that counts" value={DROPS.includes(value.dropPercent!) ? value.dropPercent : 10} onChange={(e) => onChange({ dropPercent: Number(e.target.value) })}>
          {DROPS.map((d) => <option key={d} value={d}>{d}%</option>)}
        </select>{" "}
        or more, you can tell the people who saved it. Each person hears{" "}
        <select className="es-pick" aria-label="How often one person can get it" value={value.everyDays === 90 ? 90 : 30} onChange={(e) => onChange({ everyDays: Number(e.target.value) })}>
          {GAPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </select>{" "}
        at most.
      </p>
      <p className="es-who">It never goes by itself: the product's page asks you when you save the new price. Only people who said yes to email get it, and not if they've bought it or it sold out.</p>
    </>
  );
}
