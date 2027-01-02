// Year-end slips for the people a shop paid (Tax & Bookkeeping round two, 24 December 2026): which form each maker needs,
// the box their total goes in and whether they were paid enough to need one. Pure. Never a tax number: the app doesn't
// keep any, so the owner types that on the tax office's own page.
//
// Checked 24 December 2026 on the tax offices' own pages.
// Canada: a royalty goes on a T5, box 17, from $50 (canada.ca T4015); a fee for work goes on a T4A, box 048, above $500
// without sales tax. Buying the things someone made needs no slip. Both are due the last day of February.
// US (irs.gov, Instructions for Forms 1099-MISC and 1099-NEC, 12/2026): a royalty goes on a 1099-MISC, box 2, from $10; a
// fee for work on a 1099-NEC, box 1a, from $2,000 for payments made in 2026 on ($600 before). To people by January 31. What
// was paid by card or through a payment app is reported by that company instead.
// Someone living in another country: NR4 or T4A-NR in Canada, 1042-S in the US.
import { toCsv } from "@stockroom/csv.js";
import { roundCents } from "@stockroom/money.js";

import { makerKey } from "./makerView";
import { makerList, type Maker } from "./makers";
import { slipsDue, type TaxCountry } from "../../../shared/taxDates";

type Row = Record<string, any>;
export type PayKind = "royalty" | "work" | "goods" | "other";
export type MakerDetails = { name: string; email: string; kind: PayKind | ""; /** Their own words for "Something else". */ kindName: string; /** Lives in another country. */ away: boolean; address: string };

export const PAY_KINDS: Array<{ value: PayKind; label: string; hint: string }> = [
  { value: "royalty", label: "A royalty or a share of sales", hint: "You sell their design, writing or music, and they get a part." },
  { value: "work", label: "A fee for their work", hint: "They did a job for you: photos, sewing, a design." },
  { value: "goods", label: "Things they made", hint: "They made it, you sell it, and you pay them for it." },
  { value: "other", label: "Something else", hint: "Say what it is in your own words." },
];

/** What is kept about a maker (`taxCenter.makers`), with the email already on their products when none is written. */
export function makerDetailsOf(taxCenter: Row | null | undefined, key: string, books: Row[] = []): MakerDetails {
  const d: Row = taxCenter?.makers?.[key] || {};
  const known = d.email === undefined ? books.filter((b) => makerKey(b.author) === key).map((b) => String(b.authorEmail || "").trim()).find((e) => EMAIL.test(e)) : "";
  return { name: String(d.name || ""), email: String(d.email || known || ""), kind: PAY_KINDS.some((k) => k.value === d.kind) ? d.kind : "", kindName: String(d.kindName || ""), away: d.away === true, address: String(d.address || "") };
}
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A `mutate` for the Tax centre: writes what the owner changed about one maker. */
export function withMakerDetails(taxCenter: Row | null, key: string, change: Partial<MakerDetails>): Row {
  const tc = taxCenter || {};
  return { ...tc, makers: { ...(tc.makers || {}), [key]: { ...(tc.makers?.[key] || {}), ...change } } };
}

export type Slip = {
  key: string; name: string; /** Paid that year, in the shop's own currency. */ paid: number; /** What goes on the slip. */ amount: number; details: MakerDetails;
  state: "slip" | "under" | "none" | "ask"; form: string; box: string; /** Why, in a few words. */ why: string;
};

type Rule = { form: string; box: string; from: number; /** The limit itself needs one. */ at: boolean };
function ruleFor(country: TaxCountry, kind: PayKind, year: number): Rule | null {
  if (country === "US") return kind === "royalty" ? { form: "1099-MISC", box: "2", from: 10, at: true } : kind === "work" ? { form: "1099-NEC", box: year >= 2026 ? "1a" : "1", from: year >= 2026 ? 2000 : 600, at: true } : null;
  return kind === "royalty" ? { form: "T5", box: "17", from: 50, at: true } : kind === "work" ? { form: "T4A", box: "048", from: 500, at: false } : null;
}

/** Everyone paid in `year`, the biggest first. `toHome` puts a payment in the shop's currency at its own day's rate. */
export function yearSlips({ makers, taxCenter, books, year, country, toHome = (_p, _c, amount) => amount }: {
  makers: Maker[]; taxCenter: Row | null | undefined; books: Row[]; year: string; country: TaxCountry; toHome?: (payment: { bookId: string; id: string }, currency: string, amount: number) => number;
}): Slip[] {
  const by = new Map<string, { key: string; name: string; paid: number; card: number }>();
  for (const m of makers) for (const p of m.payments) {
    if (!p.date.startsWith(year)) continue;
    const key = m.key || m.id, row = by.get(key) || { key, name: m.name, paid: 0, card: 0 }, amount = toHome(p, m.currency, p.pay);
    row.paid = roundCents(row.paid + amount);
    if (country === "US" && /^card or payment app/i.test(p.method)) row.card = roundCents(row.card + amount);
    by.set(key, row);
  }
  const money = (n: number) => `$${n.toLocaleString("en-US")}`;
  return [...by.values()].filter((r) => r.paid > 0).sort((a, b) => b.paid - a.paid).map((r): Slip => {
    const details = makerDetailsOf(taxCenter, r.key, books), amount = roundCents(r.paid - r.card);
    const base = { key: r.key, name: details.name || r.name, paid: r.paid, amount, details, form: "", box: "" };
    if (!details.kind) return { ...base, state: "ask", why: "Say what you pay them for" };
    if (details.kind === "goods") return { ...base, state: "none", why: "Buying what they made needs no slip" };
    if (details.kind === "other") return { ...base, state: "none", why: details.kindName || "Something else" };
    if (details.away) {
      const form = country === "US" ? "1042-S" : details.kind === "royalty" ? "NR4" : "T4A-NR";
      return { ...base, state: "slip", form, why: details.kind === "work" ? `Only for work done in ${country === "US" ? "the US" : "Canada"}` : "They live in another country, so part of it may have to be held back" };
    }
    const rule = ruleFor(country, details.kind, Number(year))!;
    if (rule.at ? amount < rule.from : amount <= rule.from) return { ...base, state: "under", why: r.card > 0 && amount <= 0 ? "Paid by card, so the card company reports it" : rule.at ? `Under ${money(rule.from)}` : `${money(rule.from)} or less` };
    return { ...base, state: "slip", form: rule.form, box: rule.box, why: r.card > 0 ? "What you paid by card is left out" : "" };
  });
}

/** Some makers get slips: the shop paid someone for anything but the things they made. For the dates line and the reminder. */
export const paysForSlips = (slips: Slip[]): boolean => slips.some((s) => s.state === "slip" || s.state === "ask");

/** Slips are coming for this year or the last: for the tax dates line and what is due soon. */
export const slipsComing = (records: { books: Row[]; states: Record<string, Row>; taxCenter: Row | null | undefined }, country: TaxCountry, thisYear: number): boolean => {
  const makers = makerList({ books: records.books, states: records.states } as any);
  return [thisYear - 1, thisYear].some((y) => paysForSlips(yearSlips({ makers, taxCenter: records.taxCenter, books: records.books, year: String(y), country })));
};

/** The year whose slips the page shows: the one picked, but last year's while this year is open and those are still due. */
export const slipsYear = (makers: Maker[], country: TaxCountry, picked: string, today: string): string => {
  const last = String(Number(picked) - 1);
  return today.startsWith(picked) && today <= slipsDue(country, Number(last)) && makers.some((m) => m.payments.some((p) => p.date.startsWith(last) && p.pay > 0)) ? last : picked;
};

export function slipsCsv(slips: Slip[], year: string, currency: string): { name: string; text: string } {
  const kind = (s: Slip) => (s.details.kind === "other" ? s.details.kindName || "Something else" : PAY_KINDS.find((k) => k.value === s.details.kind)?.label || "Not said");
  const rows = [["Maker", "Paid for", "Form", "Box", `Amount (${currency})`, `Paid in ${year} (${currency})`, "Lives in another country", "Address", "Email", "Note"],
    ...slips.map((s) => [s.name, kind(s), s.form || "None", s.box, s.state === "slip" ? s.amount.toFixed(2) : "", s.paid.toFixed(2), s.details.away ? "Yes" : "No", s.details.address.replace(/\s*\n\s*/g, ", "), s.details.email, s.why])];
  return { name: `Year_end_slips_${year}.csv`, text: toCsv(rows, { bom: true }) };
}
