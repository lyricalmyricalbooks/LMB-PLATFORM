// Label purchases whose answer never came back.
//
// A purchase request can reach the carrier and be charged while the answer is
// lost: a dropped connection, a timeout, the page closed. Written down BEFORE
// the request leaves and removed only once the outcome is known, so the next
// try for the same parcel is checked first instead of paid for again. A label
// that was bought but whose cost could not be saved stays here too (`label`).
//
// Kept on this device. No DOM, no network.

const STORAGE_KEY = 'lm-ship-pending-purchases';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

function read() {
  try {
    const rows = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(rows) ? rows.filter(r => r && r.id && Date.now() - Number(r.at) < KEEP_MS) : [];
  } catch (_) {
    return [];
  }
}

function write(rows) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch (_) { /* storage full or blocked */ }
}

/** One parcel's destination as a key, for labels bought without an order number. */
export function parcelKey({ name = '', street = '', zip = '', country = '' } = {}) {
  return [name, street, zip, country].map(v => String(v || '').trim().toLowerCase()).join('|');
}

export function rememberPurchase(record) {
  write([...read().filter(r => r.id !== record.id), { ...record, at: Date.now() }]);
}

export function forgetPurchase(id) {
  write(read().filter(r => r.id !== id));
}

/** A bought label (`label`, its expense's ref) that was voided: it is no longer a purchase to find again. */
export function forgetBoughtLabel(label) {
  write(read().filter(r => !r.label || r.label !== label));
}

/** Unanswered purchases for the same order, or the same address when neither has an order. */
export function pendingPurchasesFor({ carrier, id = '', orderNumber = '', shipTo = '' }) {
  return read().filter(r => r.carrier === carrier && (
    (!!id && r.id === id)
    || (orderNumber ? r.orderNumber === orderNumber : !r.orderNumber && !!shipTo && r.shipTo === shipTo)
  ));
}

/** The rate a Shippo transaction bought: an id, or the expanded rate. */
export function shippoRateId(tx) {
  const rate = tx?.rate;
  return String((rate && typeof rate === 'object' ? rate.object_id : rate) || '');
}

/** The transaction that bought `rateId`: the sold one first, then the newest. */
export function findRatePurchase(transactions, rateId) {
  const same = (Array.isArray(transactions) ? transactions : []).filter(tx => shippoRateId(tx) === String(rateId));
  return same.find(tx => tx.status === 'SUCCESS') || same.find(tx => tx.status !== 'ERROR') || same[0] || null;
}

/** Thrown when nobody can say yet whether a label was sold. */
export function unknownShippoOutcome() {
  const err = new Error('We couldn’t confirm whether Shippo sold this label, so it may already be paid for. Wait a few minutes, then press Buy again: the app checks with Shippo first and never pays twice for it.');
  err.outcomeUnknown = true;
  return err;
}
