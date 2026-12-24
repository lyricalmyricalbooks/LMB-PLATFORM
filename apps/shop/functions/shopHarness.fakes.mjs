// The real index.js running on made-up records: a small Firestore, a pretend card company and a pretend mailbox.
// For tests that follow an order through several handlers (r2Payments.test.js, orderEdits.test.js).
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

export const realRequire = createRequire(new URL('./index.js', import.meta.url));
export const source = fs.readFileSync(new URL('./index.js', import.meta.url), 'utf8');

const getPath = (data, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), data);
function resolvePatch(current, patch) {
  const out = { ...(current || {}) };
  for (const [key, value] of Object.entries(patch)) {
    let next = value;
    if (value && typeof value === 'object' && '__inc' in value) next = (Number(getPath(out, key)) || 0) + value.__inc;
    else if (value && typeof value === 'object' && '__union' in value) next = [...(getPath(out, key) || []), ...value.__union];
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor = out;
      parts.slice(0, -1).forEach(part => { cursor[part] = { ...(cursor[part] || {}) }; cursor = cursor[part]; });
      cursor[parts.at(-1)] = next;
    } else out[key] = next;
  }
  return out;
}

export function harness({ identity = null, docs = {}, intents = {}, charge = null, refunds = [], stripeRefundStatus = 'succeeded', carrierRates = null, carrierFails = false, refundDefault = 3000, mail = false, dispute = null } = {}) {
  docs.settings ||= { website: {} };
  const stripeCalls = { refunds: [], intents: [], sessions: [], answers: [], files: [], closed: [] }, emails = [];
  const store = (name) => (docs[name] ||= {});
  const docRef = (name, id) => ({
    _name: name, _id: id, id,
    collection: sub => ({ doc: subId => docRef(`${name}/${id}/${sub}`, subId) }),
    async get() { const data = store(name)[id]; return { exists: data !== undefined, id, data: () => data }; },
    async set(data, opts) { store(name)[id] = opts?.merge ? resolvePatch(store(name)[id], data) : data; },
    async update(change) { store(name)[id] = resolvePatch(store(name)[id], change); },
    async create(data) { store(name)[id] = data; },
    async delete() { delete store(name)[id]; },
  });
  const query = (name, filters = [], max = Infinity) => ({
    where(field, op, value) { return query(name, [...filters, { field, op, value }], max); },
    limit(n) { return query(name, filters, n); },
    orderBy() { return this; },
    async get() {
      const hits = Object.entries(store(name)).filter(([, data]) => filters.every(({ field, op, value }) => {
        const actual = getPath(data, field);
        if (op === '==') return actual === value;
        if (op === 'in') return value.includes(actual);
        if (op === '>=') return actual >= value;
        if (op === '<=') return actual <= value;
        return true;
      })).slice(0, max).map(([id, data]) => ({ id, data: () => data, ref: docRef(name, id) }));
      return { empty: !hits.length, docs: hits, size: hits.length, forEach: fn => hits.forEach(fn) };
    },
  });
  const db = {
    collection(name) { return { doc: id => docRef(name, id), add: async data => { store(name)[`auto-${Object.keys(store(name)).length + 1}`] = data; }, ...query(name) }; },
    async runTransaction(fn) {
      return fn({
        get: async ref => (ref.get ? ref.get() : ref),
        set: (ref, data, opts) => { store(ref._name)[ref._id] = opts?.merge ? resolvePatch(store(ref._name)[ref._id], data) : data; },
        update: (ref, change) => { store(ref._name)[ref._id] = resolvePatch(store(ref._name)[ref._id], change); },
        delete: ref => { delete store(ref._name)[ref._id]; },
      });
    },
  };
  const FieldValue = { increment: n => ({ __inc: n }), arrayUnion: (...v) => ({ __union: v }), delete: () => undefined, serverTimestamp: () => new Date().toISOString() };
  const admin = {
    initializeApp() {},
    firestore: Object.assign(() => db, { FieldValue }),
    auth: () => ({ verifyIdToken: async () => identity || ({ email: 'owner@example.com', email_verified: true, uid: 'admin1' }) }),
  };
  const wrap = (...args) => args.at(-1);
  const Stripe = class {
    constructor() {
      this.paymentIntents = {
        retrieve: async (id) => ({ id, status: 'requires_payment_method', ...(intents[id] || {}), ...(charge ? { metadata: { order_id: 'o1' }, latest_charge: charge } : {}) }),
        create: async payload => { stripeCalls.intents.push(payload); return { id: 'pi_new', client_secret: 'pi_new_secret_x' }; },
        cancel: async id => ({ id, status: 'canceled' }),
      };
      this.refunds = {
        list: async () => ({ data: refunds }),
        create: async (payload, options) => { stripeCalls.refunds.push({ payload, options }); return { id: `re_${stripeCalls.refunds.length}`, status: stripeRefundStatus, amount: payload.amount ?? refundDefault, currency: 'cad' }; },
      };
      // `dispute`: the bank's question on the payment, changed in place as the shop answers.
      this.disputes = {
        list: async () => ({ data: dispute ? [dispute] : [] }),
        retrieve: async () => ({ ...dispute }),
        update: async (id, payload) => { stripeCalls.answers.push({ id, payload }); dispute.status = dispute.status.startsWith('warning_') ? 'warning_under_review' : 'under_review'; return { ...dispute }; },
        close: async id => { stripeCalls.closed.push(id); dispute.status = 'lost'; return { ...dispute }; },
      };
      this.files = { create: async payload => { stripeCalls.files.push(payload); return { id: `file_${stripeCalls.files.length}` }; } };
      this.checkout = { sessions: { create: async payload => { stripeCalls.sessions.push(payload); return { id: 'cs_x', url: 'https://x' }; }, retrieve: async id => ({ id, status: 'open', payment_status: 'unpaid' }) } };
      this.webhooks = { constructEvent: body => JSON.parse(body) };
    }
  };
  const mockRequire = name => {
    if (name === 'firebase-admin') return admin;
    if (name === 'stripe') return Stripe;
    if (name === 'resend') return { Resend: class { constructor() { this.emails = { send: async m => { emails.push(m); return { data: { id: 'e' } }; } }; } } };
    if (name === 'nodemailer') return { createTransport: () => ({ sendMail: async m => { emails.push(m); return { messageId: 'x' }; } }) };
    if (name.startsWith('firebase-functions/v2/')) return new Proxy({}, { get: () => wrap });
    if (name === 'firebase-functions/params') return { defineSecret: key => ({ value: () => (mail && key === 'RESEND_API_KEY' ? 're_fake' : 'whsec_fake') }) };
    return realRequire(name);
  };
  const mod = { exports: {} };
  const mockFetch = async (url) => {
    const text = String(url);
    if (text.includes('er-api')) return { ok: true, json: async () => ({ rates: { USD: 1, EUR: 1 } }) };
    if (text.includes('shippo') || text.includes('goshippo')) {
      if (carrierFails) throw new Error('Shippo unreachable');
      return { ok: true, status: 200, json: async () => ({ rates: carrierRates || [] }), text: async () => '{}' };
    }
    throw new Error(`Unexpected network: ${text}`);
  };
  const exposed = `${source}\nmodule.exports.__test = { applyOrderRefund, revertFailedRefund, checkStripeReversal, assertDiscountNotUsedByCustomer, priceOrder, resolveShipping, releaseSupersededAttempt, makeMembershipBoxOrder };`;
  vm.runInNewContext(exposed, { module: mod, exports: mod.exports, require: mockRequire, process, Buffer, console, setTimeout, clearTimeout, URL, AbortController, fetch: mockFetch }, { filename: 'index.js' });
  async function call(handler, body = {}, { admin: asAdmin = false, orderKey = 'a'.repeat(64) } = {}) {
    const response = { code: 200, value: null, set() { return this; }, status(code) { this.code = code; return this; }, json(value) { this.value = value; return this; }, send(value) { this.value = value; return this; } };
    await mod.exports[handler]({ method: 'POST', body, rawBody: JSON.stringify(body), headers: { origin: 'http://localhost:5173', 'x-order-key': orderKey, ...(asAdmin || identity ? { authorization: 'Bearer tok' } : {}) }, socket: { remoteAddress: '127.0.0.1' } }, response);
    return response;
  }
  return { docs, call, stripeCalls, emails, on: mod.exports, ...mod.exports.__test };
}

export const pickup = { enabled: true, pickupLocations: [{ id: 'shop', enabled: true, name: 'Shop', price: 2, address: { street: '1 Main', city: 'Toronto', state: 'ON', zip: 'M6G3H1', country: 'CA' } }], deliveryZones: [] };
export const baseSettings = (extra = {}) => ({ website: { localFulfillment: pickup, taxes: { rates: [] }, payments: { stripe: { secretKey: 'sk_live_fake', connected: true }, manualMethods: [{ id: 'cash', enabled: true, name: 'Cash', instructions: 'Pay' }] }, ...extra } });
