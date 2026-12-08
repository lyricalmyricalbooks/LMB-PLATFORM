// The shop's change history (legal protection plan, part 4, 8 December 2026): what the shop's policies, sales tax and
// prices said, and when they changed, kept by the server where no browser can write or delete it. If a shopper or the
// shop ever disputes what a refund policy said on the day of a sale, or what tax was charged, this is the record.
//
//   settingsChanges(before, after)  the policy and sales tax changes between two copies of settings/website
//   priceChanges(before, after)     a product's price changes (its own price and its sizes' and colours' prices)
//   historyEntry(change, { at })    the document written to change-history/{id}
//
// Pure and tested (changeHistory.test.js); index.js runs it from the settings and books triggers.

/** A policy's words are kept whole up to this many characters (a long policy is far shorter). */
const POLICY_KEPT = 30_000;

const text = (v) => (typeof v === "string" ? v : "");
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The policies' and sales tax's changes, each { kind, key, before, after }; empty when neither changed. */
function settingsChanges(before = {}, after = {}) {
  const changes = [];
  const keys = new Set([...Object.keys(before?.policies ?? {}), ...Object.keys(after?.policies ?? {})]);
  for (const key of [...keys].sort()) {
    const was = text(before?.policies?.[key]), now = text(after?.policies?.[key]);
    if (was !== now) changes.push({ kind: "policy", key, before: was.slice(0, POLICY_KEPT), after: now.slice(0, POLICY_KEPT) });
  }
  const tax = (s) => ({ collect: s?.taxes?.collect !== false, rates: Array.isArray(s?.taxes?.rates) ? s.taxes.rates : [] });
  if (!same(tax(before), tax(after))) changes.push({ kind: "tax", key: "taxes", before: tax(before), after: tax(after) });
  return changes;
}

const money = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** A product's price changes: its own price and sale price, and each size's or colour's price, by the variant's id. */
function priceChanges(before = {}, after = {}) {
  if (!before || !after) return [];
  const changes = [];
  for (const field of ["price", "salePrice"]) {
    const was = money(before[field]), now = money(after[field]);
    if (was !== now) changes.push({ kind: "price", key: field, before: was, after: now });
  }
  const variants = (b) => new Map((Array.isArray(b?.variants) ? b.variants : []).filter((v) => v && v.id != null).map((v) => [String(v.id), v]));
  const was = variants(before), now = variants(after);
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const p0 = money(was.get(id)?.price), p1 = money(now.get(id)?.price);
    if (was.has(id) && now.has(id) && p0 !== p1) changes.push({ kind: "price", key: `variant:${id}`, label: String(now.get(id)?.name ?? now.get(id)?.title ?? id).slice(0, 120), before: p0, after: p1 });
  }
  return changes;
}

/** The document kept for one change. `about` names the product for a price change. */
function historyEntry(change, { at, about = null } = {}) {
  return { ...change, ...(about ? { about } : {}), at };
}

module.exports = { POLICY_KEPT, settingsChanges, priceChanges, historyEntry };
