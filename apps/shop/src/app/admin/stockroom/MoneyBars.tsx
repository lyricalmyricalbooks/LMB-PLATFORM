// The money pages' two charts (23 December 2026), drawn like the bars on the other boards: money in beside money out for
// each month, and the cash left at the end of each week. Pointing at a month or week says its amounts; a screen reader
// hears the same words.
import { fmt } from "@stockroom/money.js";
import type { Forecast } from "./moneyStatements";

/** "2027-01-06" reads "Jan 6". */
export const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Which colour is which. The amounts are left out where the page already says them. */
export function MoneyKey({ parts }: { parts: Array<{ look: "in" | "out" | "low"; text: string }> }) {
  return <p className="rp-money-legend">{parts.map((p) => <span key={p.look}><i data-look={p.look} aria-hidden="true" />{p.text}</span>)}</p>;
}

export function InOutBars({ buckets, cur }: { buckets: Array<{ key: string; label: string; income: number; expense: number }>; cur: string }) {
  const max = Math.max(1, ...buckets.flatMap((b) => [b.income, b.expense]));
  const size = (v: number) => ({ height: v > 0 ? `max(3px, ${(v / max) * 100}%)` : "0" });
  return (
    <ul className="rp-flow" aria-label="Money in and out for each period">
      {buckets.map((b) => {
        const tip = `${b.label}: in ${fmt(b.income, cur)}, out ${fmt(b.expense, cur)}`;
        return (
          <li key={b.key} data-tip={tip}>
            <span className="rp-sr-only">{tip}</span>
            <span className="rp-flow-plot" aria-hidden="true"><i data-look="in" style={size(b.income)} /><i data-look="out" style={size(b.expense)} /></span>
            <span className="rp-flow-axis" aria-hidden="true">{/^\d{4}$/.test(b.label) ? b.label : b.label.slice(0, 3)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Cash at the end of each week; a week below zero hangs under the line in the warning colour. */
export function BalanceBars({ forecast, money }: { forecast: Forecast; money: (n: number) => string }) {
  const values = forecast.weeks.map((w) => w.balance);
  const top = Math.max(1, ...values, forecast.startCash);
  const bottom = Math.min(0, ...values);
  const span = top - bottom;
  return (
    <ul className="rp-flow" data-balance="" data-below={bottom < 0 || undefined} aria-label="Cash at the end of each week for the next 90 days">
      {forecast.weeks.map((w, i) => {
        const tip = `Week of ${shortDay(w.start)}: ${money(w.balance)}`;
        const from = w.balance >= 0 ? top - w.balance : top;
        return (
          <li key={w.start} data-tip={tip}>
            <span className="rp-sr-only">{tip}</span>
            <span className="rp-flow-plot" aria-hidden="true">
              {bottom < 0 && <b style={{ top: `${(top / span) * 100}%` }} />}
              <i data-look={w.balance < 0 ? "low" : "in"} style={{ top: `${(from / span) * 100}%`, height: `max(3px, ${(Math.abs(w.balance) / span) * 100}%)` }} />
            </span>
            <span className="rp-flow-axis" aria-hidden="true">{i % 3 === 0 ? shortDay(w.start) : "\u00a0"}</span>
          </li>
        );
      })}
    </ul>
  );
}
