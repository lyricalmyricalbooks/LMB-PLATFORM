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
export function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return field === "isOnSale" ? "No" : field.startsWith("sale") ? "None" : "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (PRICES.includes(field)) return money(Number(value));
  return /At$|Date$/.test(field) ? dayText(String(value)) : String(value);
}
const LONG = ["description", "metaDescription"];

/** What a new draft or code will hold, as label and value. */
export function madeRows(make: NonNullable<HelperChange["make"]>): [string, string][] {
  if (make.rows) return make.rows;
  const d = make.data;
  if (make.type === "product") {
    return [["Name", d.title], ["Price", money(d.retailPrice)], ["Stock", String(d.stockLevel)], ...(make.details || []), ...(d.description ? [["Description", d.description] as [string, string]] : []), ["Shown in your shop", "Not until you publish it"]];
  }
  return [["Code", d.code], ["Takes off", d.type === "percentage" ? `${d.value}%` : money(d.value)], ["Starts", d.startDate ? dayText(d.startDate) : "Right away"], ["Ends", d.expiryDate ? dayText(d.expiryDate) : "No end date"], ...(d.usageLimit ? [["Uses", `${d.usageLimit} in all`] as [string, string]] : [])];
}

export const byProduct = (lines: HelperLine[]) => {
  const groups = new Map<string, HelperLine[]>();
  for (const line of lines) if (!line.twin) groups.set(line.product, [...(groups.get(line.product) || []), line]);
  return [...groups];
};

/** Label and value, a long text in ordinary weight so it reads as text. */
const Rows = ({ rows }: { rows: [string, string][] }) => <>{rows.map(([label, value]) => <div key={label} data-text={value.length > 90 || undefined}><dt>{label}</dt><dd>{value}</dd></div>)}</>;
/** Old and new under each other: side by side, two long texts squeeze each other into a column of single words. */
export const isLong = (line: HelperLine) => LONG.includes(line.field) || `${line.show?.from ?? line.from ?? ""}${line.show?.to ?? line.to ?? ""}`.length > 60;
/** Something that isn't in the shop yet has no old value to strike out. */
export const isNew = (line: HelperLine) => line.show?.from === "Not there";

export function PlanLines({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) {
    return (
      <dl className="rp-ask-made">
        <Rows rows={madeRows(change.make)} />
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
              <li key={`${line.variantId}-${line.field}`} data-new={isNew(line) || undefined} data-long={isLong(line) || undefined}>
                <span className="rp-ask-label">{line.label}</span>
                {!isNew(line) && <span className="rp-ask-from"><span className="rp-sr-only">was </span>{line.show?.from ?? valueText(line.field, line.from)}</span>}
                {!isNew(line) && <span className="rp-ask-arrow" aria-hidden>→</span>}
                <span className="rp-ask-to">{!isNew(line) && <span className="rp-sr-only">becomes </span>}{line.show?.to ?? valueText(line.field, line.to)}</span>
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
