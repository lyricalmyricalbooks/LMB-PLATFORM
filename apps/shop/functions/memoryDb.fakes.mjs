// ── A small in-memory Firestore: enough for the triggers under test ──────────────────────────
/** As Firestore's own `merge: true`: maps join key by key, everything else is replaced. */
const isMap = (v) => Object.prototype.toString.call(v) === "[object Object]" && Object.getPrototypeOf(v) === Object.prototype;
const deepMerge = (old, next) => Object.entries(next).reduce((out, [k, v]) => ({ ...out, [k]: isMap(v) && isMap(out[k]) ? deepMerge(out[k], v) : v }), old);

export function makeDb(seed = {}) {
  const store = new Map(Object.entries(seed));
  let auto = 0;
  const dig = (obj, field) => field.split('.').reduce((v, k) => (v == null ? undefined : v[k]), obj);
  const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v, (k, x) => (x instanceof Date ? x.toISOString() : x))));
  const docRef = (coll, id) => {
    const key = `${coll}/${id}`;
    const ref = {
      id, path: key,
      async get() { const data = store.get(key); return { exists: data !== undefined, id, ref, data: () => clone(data), get: f => dig(data, f) }; },
      set(d, opts) { store.set(key, opts?.merge ? deepMerge(store.get(key) || {}, clone(d)) : clone(d)); return Promise.resolve(); },
      update(d) { if (!store.has(key)) return Promise.reject(new Error('NOT_FOUND')); store.set(key, { ...store.get(key), ...clone(d) }); return Promise.resolve(); },
      delete() { store.delete(key); return Promise.resolve(); },
    };
    return ref;
  };
  // Reads by id (`orderBy("__name__")`) come a page at a time; any other order or limit is ignored.
  const query = (coll, filters = [], page = null) => ({
    where: (f, op, v) => query(coll, [...filters, [f, op, v]], page),
    orderBy: f => query(coll, filters, f === '__name__' ? {} : page), limit: n => query(coll, filters, page && { ...page, n }),
    startAfter: id => query(coll, filters, page && { ...page, after: id }),
    count() { return { get: async () => { const { size } = await this.get(); return { data: () => ({ count: size }) }; } }; },
    async get() {
      const docs = [];
      for (const [key, data] of store) {
        if (!key.startsWith(`${coll}/`) || key.slice(coll.length + 1).includes('/')) continue;
        const ok = filters.every(([f, op, v]) => {
          const x = dig(data, f);
          return op === '==' ? x === v : op === '<' ? x < v : op === '>' ? x > v : op === '>=' ? x >= v : op === '<=' ? typeof x === typeof v && x <= v : op === 'in' ? v.includes(x) : op === 'array-contains' ? Array.isArray(x) && x.includes(v) : op === '!=' ? x !== v : true;
        });
        if (ok) { const id = key.slice(coll.length + 1); docs.push({ id, ref: docRef(coll, id), data: () => clone(data), get: f => dig(data, f), exists: true }); }
      }
      if (page) {
        docs.sort((a, b) => (a.id < b.id ? -1 : 1));
        docs.splice(0, docs.length, ...docs.filter(d => !page.after || d.id > page.after).slice(0, page.n));
      }
      return { docs, empty: !docs.length, size: docs.length, forEach: fn => docs.forEach(fn) };
    },
  });
  const db = {
    store,
    collection: coll => ({ doc: id => docRef(coll, id || `auto${++auto}`), add: async d => { const r = docRef(coll, `auto${++auto}`); await r.set(d); return r; }, ...query(coll) }),
    async runTransaction(fn) { return fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d), delete: r => r.delete() }); },
    batch() { const ops = []; return { delete: r => ops.push(() => r.delete()), update: (r, d) => ops.push(() => r.update(d)), set: (r, d, o) => ops.push(() => r.set(d, o)), commit: async () => { for (const op of ops) await op(); } }; },
  };
  return db;
}
