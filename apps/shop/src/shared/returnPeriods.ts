// Sales tax filing periods (Sales tax plan, steps 4 and 7): the periods a frequency makes and their due dates, shared by the
// Tax centre (admin/stockroom/salesTaxReturns.ts) and the control room's late returns view (control-room/taxReturns.js reads
// the built copy). Pure.
import { shopCalendarDay } from "./shopTimeZone";
import { taxOffices, type FilingFrequency, type SalesTaxSetup } from "./salesTaxSetup";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const addMonths = (y: number, m: number, n: number) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1] as const; };

export type ReturnPeriod = { id: string; label: string; start: string; end: string; due: string; open: boolean };

const STEP: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12, other: 3 };

/**
 * The filing periods for a frequency, newest first: the one running now and `count - 1` before it. Periods line up with
 * the month the owner said their period started (`anchor`, a date; January when blank). `us` puts the due date on the
 * 20th of the month after (most states); otherwise the CRA's: a month after the period ends, three for a yearly filer.
 */
export function returnPeriods(frequency: FilingFrequency | undefined, anchor: string | undefined, now: number, count = 6, us = false): ReturnPeriod[] {
  const step = STEP[frequency || "quarterly"] || 3;
  const today = shopCalendarDay(now);
  const anchorMonth = /^\d{4}-\d{2}/.test(anchor || "") ? Number(anchor!.slice(5, 7)) : 1;
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  // Months since the anchor month, rounded down to a whole period.
  const since = ((ty * 12 + tm - 1) - (ty * 12 + anchorMonth - 1) + 1200) % 1200;
  let [y, m] = addMonths(ty, tm, -(since % step));
  const out: ReturnPeriod[] = [];
  for (let n = 0; n < count; n += 1) {
    const [ey, em] = addMonths(y, m, step - 1);
    const start = `${y}-${pad(m)}-01`;
    const end = `${ey}-${pad(em)}-${pad(lastDay(ey, em))}`;
    const [dy, dm] = addMonths(ey, em, us ? 1 : step === 12 ? 3 : 1);
    const due = us ? `${dy}-${pad(dm)}-20` : `${dy}-${pad(dm)}-${pad(lastDay(dy, dm))}`;
    const label = step === 12 ? (m === 1 ? String(y) : `${MONTHS[m - 1]} ${y} to ${MONTHS[em - 1]} ${ey}`)
      : step === 1 ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} to ${MONTHS[em - 1]} ${ey}`;
    out.push({ id: `${start}~${end}`, label, start, end, due, open: today <= end });
    [y, m] = addMonths(y, m, -step);
  }
  return out;
}

/**
 * The returns past their due date that the shop hasn't marked filed (`saved` is the Tax centre's `salesTaxReturns`), oldest
 * first. Money isn't counted here, so a period with nothing to file is listed too: the control room calls these "not marked filed".
 */
export function unfiledReturns(setup: SalesTaxSetup | null | undefined, saved: Record<string, { filedAt?: string } | undefined> | null | undefined, now: number, count = 12):
  { key: string; office: string; label: string; due: string }[] {
  if (!setup?.registered) return [];
  const today = shopCalendarDay(now);
  const first = String(setup.periodStart || setup.doneAt || "").slice(0, 10);
  const out: { key: string; office: string; label: string; due: string }[] = [];
  for (const office of taxOffices(setup)) {
    const us = office.id.startsWith("us-");
    const permit = us ? (setup.permits || []).find((p) => `us-${p.code}` === office.id) : null;
    const periods: ReturnPeriod[] = returnPeriods(us ? permit?.frequency : setup.frequency, setup.periodStart, now, count, us);
    for (const p of periods) {
      const key = `${office.id}:${p.id}`;
      if ((first && p.end < first) || p.due >= today || saved?.[key]?.filedAt) continue;
      out.push({ key, office: office.name, label: p.label, due: p.due });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}
