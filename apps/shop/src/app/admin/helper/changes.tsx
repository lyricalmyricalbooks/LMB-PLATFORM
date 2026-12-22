import type { HelperChange, HelperLine } from "../shopHelper";
import { money } from "../overview/OverviewParts";
import "./changes.css";

// What a change from the helper looks like (shop helper plan, step 3): each value as it is and as it would be.
// The record of past ones is activity.tsx. Nothing in this file changes the shop: the server does, and only what it showed.

const PRICES = ["retailPrice", "price", "salePrice"];
/** "2026-12-27" as "27 Dec", read as a plain calendar day. */
export const dayText = (value: string) => {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return day ? new Date(+day[1], +day[2] - 1, +day[3]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : value;
};
function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return field.startsWith("sale") ? "None" : "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (PRICES.includes(field)) return money(Number(value));
  return /At$|Date$/.test(field) ? dayText(String(value)) : String(value);
}
const LONG = ["description", "metaDescription"];

/** What a new draft or code will hold, as label and value. */
function madeRows(make: NonNullable<HelperChange["make"]>): [string, string][] {
  const d = make.data;
  if (make.type === "product") {
    return [["Name", d.title], ["Price", money(d.retailPrice)], ["Stock", String(d.stockLevel)], ...(d.description ? [["Description", d.description] as [string, string]] : []), ["Shown in your shop", "Not until you publish it"]];
  }
  return [["Code", d.code], ["Takes off", d.type === "percentage" ? `${d.value}%` : money(d.value)], ["Starts", d.startDate ? dayText(d.startDate) : "Right away"], ["Ends", d.expiryDate ? dayText(d.expiryDate) : "No end date"], ...(d.usageLimit ? [["Uses", `${d.usageLimit} in all`] as [string, string]] : [])];
}

const byProduct = (lines: HelperLine[]) => {
  const groups = new Map<string, HelperLine[]>();
  for (const line of lines) groups.set(line.product, [...(groups.get(line.product) || []), line]);
  return [...groups];
};

export function PlanLines({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) {
    return (
      <dl className="rp-ask-made">
        {madeRows(change.make).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    );
  }
  return (
    <ul className="rp-ask-products">
      {byProduct(change.changes).map(([product, lines]) => (
        <li key={product}>
          <strong>{product}</strong>
          <ul>
            {lines.map((line) => (
              <li key={`${line.variantId}-${line.field}`} data-long={LONG.includes(line.field) || undefined}>
                <span className="rp-ask-label">{line.label}</span>
                <span className="rp-ask-from"><span className="rp-sr-only">was </span>{valueText(line.field, line.from)}</span>
                <span className="rp-ask-arrow" aria-hidden>→</span>
                <span className="rp-ask-to"><span className="rp-sr-only">becomes </span>{valueText(line.field, line.to)}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function Skipped({ change }: { change: Pick<HelperChange, "skipped"> }) {
  if (!change.skipped.length) return null;
  return (
    <ul className="rp-ask-skipped">
      {change.skipped.map((s, i) => <li key={i}>Left as it is: {s.product}, {s.label.toLowerCase()}. {s.reason}</li>)}
    </ul>
  );
}
