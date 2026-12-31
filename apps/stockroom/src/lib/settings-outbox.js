// Changes to a shared setting (the Tax Centre, the catalog, the unsubscribe list…) made with no connection.
//
// These documents are saved by a merge against the cloud's copy (merge-state.js mergeSettingDoc), and with no connection
// there is no cloud copy to read. Handing the whole document to Firestore instead sent it, unmerged, when the connection
// came back, over everything another device had saved meanwhile: a cost logged on the phone, an unsubscribe. So the
// change waits here, with the copy it started from, and is merged when the cloud can be read again. It is kept in the
// device's larger storage too (sync-queue-overflow.js), so closing the app doesn't lose it.
import { mergeSettingDoc } from './merge-state.js';

/**
 * `store` is createSyncOverflowStore's shape; `page` tells this open page's records from another tab's. `locks` is the
 * browser's own (navigator.locks): each page holds one while it is open, so a tab never sends what another open tab is
 * about to send itself.
 */
export function createSettingsOutbox(store, { page = Math.random().toString(36).slice(2, 10), locks = null } = {}) {
  const lockOf = one => `settings-waiting|${one}`;
  try { void locks?.request(lockOf(page), () => new Promise(() => {}))?.catch?.(() => {}); } catch (_) { /* no locks here */ }
  const openPages = async () => {
    try { return new Set((await locks.query()).held.map(l => l.name)); } catch (_) { return new Set(); }
  };
  const held = new Map(); // key -> { base, data }, both stored JSON
  const id = key => `${key}|${page}`;
  // One step after another, so a clear can't land before the write it clears.
  let chain = Promise.resolve();
  const step = fn => { const s = chain.then(fn, fn); chain = s.catch(() => {}); return s; };
  return {
    has: key => held.has(key),
    get: key => held.get(key) || null,
    keys: () => [...held.keys()],
    /** Keep `data` until it can be merged. The copy the first waiting change started from stays the base, unless
     *  `rebased` says the data has just been merged onto this one. Resolves true once it is on the device. */
    hold(key, base, data, { rebased = false } = {}) {
      const row = { base: !rebased && held.has(key) ? held.get(key).base : base ?? null, data };
      held.set(key, row);
      return step(() => store.put(id(key), [row]));
    },
    drop(key) {
      if (!held.delete(key)) return Promise.resolve(true);
      return step(() => store.remove(id(key)));
    },
    /** What earlier or other pages on this device left waiting for this setting. */
    async left(key) {
      const [all, open] = await Promise.all([step(() => store.readAll()), openPages()]);
      return all.filter(r => r.key.startsWith(`${key}|`) && r.key !== id(key) && !open.has(lockOf(r.key.slice(key.length + 1))) && r.queue[0] && typeof r.queue[0].data === 'string')
        .map(r => ({ id: r.key, ...r.queue[0] }));
    },
    /** `cloudJson` with everything still waiting for this setting on top, now this page's own to send; `cloudJson` itself when
     *  nothing waits. null is a setting the cloud doesn't have yet: what waits here may be its only copy. */
    async takeUp(key, cloudJson, { deep = false } = {}) {
      const left = await this.left(key).catch(() => []);
      const own = held.get(key);
      if (!left.length && !own) return cloudJson;
      const json = foldWaiting(cloudJson, own ? [...left, own] : left, { deep });
      await this.hold(key, cloudJson ?? '{}', json, { rebased: true });
      await this.forget(left.map(w => w.id));
      return json;
    },
    forget: ids => Promise.all(ids.map(one => step(() => store.remove(one)))),
  };
}

/** The cloud's copy with each waiting change merged onto it. A change with no known start only adds. */
export function foldWaiting(cloudJson, waiting, { deep = false } = {}) {
  let json = cloudJson;
  for (const w of waiting) {
    try { json = JSON.stringify(mergeSettingDoc(w.base ?? '{}', json, JSON.parse(w.data), { deep }).value); } catch (_) { /* unreadable: leave the cloud's */ }
  }
  return json;
}
