// The daily pay-what-you-use job (job "running-costs"): from the 3rd of each month (Google's billing export runs up to
// two days behind), last month's running cost goes on each paying shop's next bill (billing.billRunningCosts, once per
// shop and month); every day, a press whose month looks set to pass their amount is emailed (runningCostAlerts).
//
// Where a shop's cost comes from (runningCost.js runningCostCents): its meter record for the month when the shared
// system writes one (`meters.get(shopId, month)` -> { reads, writes, ... } | null, the usage/{shopId}_{YYYY-MM} records
// in the platform project), else its own project's net cost in Google's billing export (services/costs `costPerShop`
// over `reader.read(month)`). A shop with neither is left for a later day, never billed nothing by mistake.
import { costPerShop, monthOf } from "../costs/costs.js";
import { monthPace, previousMonth, runningCostCents, storageMonthCents } from "./runningCost.js";

/** The day of the month from which last month is billed (the export settles by then). */
export const BILL_FROM_DAY = 3;

/**
 * Each shop's running cost for a month, { [shopId]: cents }, from its meters or the export; unknown shops left out.
 * `final` (billing): a meter record counts only once the shared system has reconciled it with Google's invoice
 * (`reconciled: true`, then its `costCents`); before that the shop waits for a later day. Heads-ups use the meters as
 * they stand.
 */
export async function costsFor({ rows, month, meters = null, reader = null, final = false }) {
  const fromExport = reader?.configured ? costPerShop({ rows, costs: await reader.read(month) }) : {};
  const costs = {};
  for (const row of rows) {
    const record = meters ? await meters.get(row.shopId, month) : null;
    if (final && record) {
      if (record.reconciled === true && Number.isInteger(record.costCents)) costs[row.shopId] = Math.max(0, record.costCents);
      continue;
    }
    const exported = fromExport[row.shopId];
    const cents = runningCostCents({ meters: record, exportCents: exported && exported.currency === "CAD" ? exported.cents : undefined });
    if (cents !== null) costs[row.shopId] = cents;
  }
  return costs;
}

/**
 * Where each metered shop's month is heading, { [shopId]: cents }, from its meter record (runningCost.js monthPace, the
 * same figure the owner's tracker shows). Shops with no record are left out; the heads-up projects their cost so far.
 */
export async function monthEndsFor({ rows, month, meters = null, now }) {
  const out = {};
  if (!meters) return out;
  for (const row of rows) {
    const record = await meters.get(row.shopId, month);
    if (record) out[row.shopId] = monthPace({ meters: record, now, month }).monthEndCents;
  }
  return out;
}

/** Each metered shop's files kept this month, { [shopId]: { gb, cents } } in the home currency (Digital D3b). */
export async function storageFor({ rows, month, meters = null }) {
  const out = {};
  if (!meters) return out;
  for (const row of rows) {
    const record = await meters.get(row.shopId, month);
    if (record && Number(record.storageGb) > 0) out[row.shopId] = { gb: Number(record.storageGb), cents: storageMonthCents(record) };
  }
  return out;
}

/** One run: bill last month (from the 3rd) and send this month's heads-ups. Safe to run any number of times a day. */
export async function runRunningCosts({ billing, registry, meters = null, reader = null, now = () => new Date() }) {
  const today = now();
  const rows = (await registry.listShops()).filter((row) => row.testShop !== true);
  // Each of the three does its work whatever happens to the one before it: a shop Stripe refuses to bill must not cost
  // every other shop its heads-up. The run still fails at the end, with every reason, so it's seen.
  const trouble = [];
  const each = (work, otherwise) => work().catch((failure) => { trouble.push(failure.message); return otherwise; });
  let billed = null;
  if (today.getUTCDate() >= BILL_FROM_DAY) {
    const month = previousMonth(today.getTime());
    billed = await each(async () => billing.billRunningCosts({ month, costs: await costsFor({ rows, month, meters, reader, final: true }) }), null);
  }
  const thisMonth = monthOf(today);
  const told = await each(async () => billing.runningCostAlerts({ month: thisMonth, soFar: await costsFor({ rows, month: thisMonth, meters, reader }), monthEnd: await monthEndsFor({ rows, month: thisMonth, meters, now: today.getTime() }) }), []);
  const filesNoted = billing.storageNotes ? await each(async () => billing.storageNotes({ month: thisMonth, storage: await storageFor({ rows, month: thisMonth, meters }) }), []) : [];
  if (trouble.length) throw new Error(trouble.join(" "));
  return {
    summary: `${billed ? `${billed.month}: billed ${billed.billed.length}, waiting for costs ${billed.missing.length}${billed.waiting?.length ? `, waiting for the exchange rate ${billed.waiting.length}` : ""}` : `bills from day ${BILL_FROM_DAY}`}; heads-ups sent ${told.length}${filesNoted.length ? `; files notes ${filesNoted.length}` : ""}`,
    billed, told, filesNoted,
  };
}
