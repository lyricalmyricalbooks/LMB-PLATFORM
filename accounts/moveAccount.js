// Moves everything an old email address owns to a new one, once account recovery has been approved, waited out and applied
// (accounts/recovery.js). Until 28 December 2026 a person did this by hand in Firebase, one record at a time.
//
// The person asking signed in with the new address, so it already has its own account: the shops move to that one, and the
// old account is left as it is, with nothing in it.
//
//   moveAccount(clients)({ from, to, toAccountId, fromAccountId, shops }) -> { moved: [shopId], teams: [shopId], places: n }
//
// In this order, and safe to run again after stopping anywhere: the new address is let in everywhere first, then the
// shop's own record names it, then the old one is taken off. `shops` must still name the shops of an earlier try, so a
// shop already in the new name is finished too (recovery.js keeps them on the request).
//
//   the shop      members/<new> as owner; its record in each store (what its rules and server trust); members/<old> gone
//   the platform  the sign-up row, the team list, the bill's holder (services/billing moveOwner), the registry's owner
const normal = (email) => String(email ?? "").trim().toLowerCase();

export class MoveError extends Error {
  constructor(message) { super(message); this.status = 409; }
}

export function createAccountMove({ registry, shopData, memberships, signups, billing = null, storesOf = () => null, now = () => new Date() }) {
  const at = () => now().toISOString();

  /** The shop's record in each store of the shared project it lives in: only the owner's address is written. */
  async function moveRecord(row, from, to) {
    const stores = storesOf(row);
    if (!stores) return 0;
    const record = await stores.records.get(row.shopId);
    // Never written over somebody else's shop, or a list the registry doesn't know.
    if (!record || record.tenant !== row.tenant) throw new MoveError(`${row.pressName ?? row.shopId}’s own record couldn’t be checked, so it wasn’t moved.`);
    if (![from, to].includes(normal(record.ownerEmail))) throw new MoveError(`${row.pressName ?? row.shopId} names another owner now, so it wasn’t moved.`);
    let n = 0;
    for (const store of [stores.records, stores.stockroomRecords].filter(Boolean)) {
      const held = store === stores.records ? record : await store.get(row.shopId);
      if (held && normal(held.ownerEmail) !== to) { await store.set(row.shopId, { ownerEmail: to }, { fields: ["ownerEmail"] }); n += 1; }
    }
    // The live database keeps the pair whole, so both are written.
    const live = stores.liveRecords ? await stores.liveRecords.get(row.shopId) : null;
    if (live && normal(live.ownerEmail) !== to) { await stores.liveRecords.set(row.shopId, { ...live, ownerEmail: to }); n += 1; }
    return n;
  }

  return async function move({ from, to, toAccountId, fromAccountId = null, shops = [] }) {
    const [old, fresh] = [normal(from), normal(to)];
    if (!old || !fresh || old === fresh || !toAccountId) throw new MoveError("The two addresses couldn’t be read, so nothing was moved.");
    const rows = (await Promise.all([...new Set(shops)].map((shopId) => registry.getShop(shopId)))).filter((row) => row && [old, fresh].includes(normal(row.ownerEmail)));
    // Everything is checked before the first write, so a shop that can't be moved stops the whole thing with nothing half done.
    for (const row of rows) {
      const stores = storesOf(row);
      const record = stores ? await stores.records.get(row.shopId) : null;
      if (stores && (!record || record.tenant !== row.tenant || ![old, fresh].includes(normal(record.ownerEmail)))) throw new MoveError(`${row.pressName ?? row.shopId} couldn’t be checked, so nothing was moved.`);
    }
    let places = 0;
    for (const row of rows) {
      const { shopId } = row;
      const live = !row.status || !["creating", "waiting", "deleted"].includes(row.status);
      if (live) await shopData.set(shopId, `members/${fresh}`, { role: "owner", addedBy: "recovery", addedAt: at() });
      places += await moveRecord(row, old, fresh);
      await billing?.moveOwner?.(shopId, { from: old, to: fresh, accountId: toAccountId });
      const signup = await signups.get(shopId);
      if (signup && (normal(signup.ownerEmail) === old || (fromAccountId && signup.accountId === fromAccountId))) await signups.set(shopId, { ...signup, ownerEmail: fresh, accountId: toAccountId });
      await registry.updateShop(shopId, { ownerEmail: fresh });
      if (live) await shopData.remove(shopId, `members/${old}`);
    }
    if (fromAccountId) await billing?.letGoOfCard?.(fromAccountId);
    // Teams the old address was on, the shops above among them. A role the new address already has is kept when it is owner.
    const teams = [];
    for (const member of await memberships.listByEmail(old)) {
      const own = rows.some((row) => row.shopId === member.shopId);
      const has = await memberships.get(member.shopId, fresh);
      const role = own || has?.role === "owner" ? "owner" : member.role;
      if (!own) {
        await shopData.set(member.shopId, `members/${fresh}`, { role, addedBy: "recovery", addedAt: at() });
        await shopData.remove(member.shopId, `members/${old}`);
        teams.push(member.shopId);
      }
      await memberships.set(member.shopId, fresh, { ...member, ...(has ?? {}), shopId: member.shopId, email: fresh, role });
      await memberships.remove(member.shopId, old);
    }
    return { moved: rows.map((row) => row.shopId), teams, places };
  };
}
