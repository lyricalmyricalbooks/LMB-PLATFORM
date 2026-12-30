// Moves everything an old email address owns to a new one, once account recovery has been approved, waited out and applied
// (accounts/recovery.js). Until 28 December 2026 a person did this by hand in Firebase, one record at a time.
//
// The person asking signed in with the new address, so it already has its own account: the shops move to that one, and the
// old account is left as it is, with nothing in it.
//
//   createAccountMove(clients)({ from, to, toAccountId, fromAccountId, shops }) -> { moved: [shopId], teams: [shopId], invited: { again, failed, cancelled } }
//
// Safe to run again after stopping anywhere: the new address is let in everywhere first, then each record names it, then
// the old one is taken off. `shops` must still name the shops of an earlier try, so a shop already in the new name is
// finished too (recovery.js keeps them on the request).
//
//   each shop     members/<new> as owner; its record in each store (what its rules and server trust); members/<old> gone
//   the platform  the bill's holder (services/billing moveOwner), the sign-up row, the registry's owner, and the shop on
//                 the new account's own list, which is where its page looks for its shops (accounts.js myShops)
//   not yet a shop  sign-ups still in line and unfinished set-ups (`presses`), so they are made in the new name
//   teams         other people's shops the old address helps in: the same role, never a smaller one than the new had, and
//                 the books it looks after (moveBooks.js) and its place at the front desk there (moveDesk.js)
//   its own       conversations with support and apps it registered (movePapers.js)
//   left behind   invites waiting at the old address (moveInvites.js), and the busy times of its Google Calendar, which a
//                 shop that takes bookings may be reading (google/service.js forgetAccount)
import { moveBooks } from "./moveBooks.js";
import { moveDesk } from "./moveDesk.js";
import { movePapers } from "./movePapers.js";

/** Most access first (accounts/roles.js), for somebody who is on a team at both addresses. */
const RANK = ["owner", "staff", "bookkeeper", "frontDesk", "fairHelper", "provider", "author"];
const lasts = (doc) => (doc?.until ? Date.parse(doc.until) : Infinity);
/** A place that has run out ("today only", yesterday) counts for nothing, though its record may still be there. */
const current = (doc, at) => (doc && lasts(doc) > at.getTime() ? doc : null);
/**
 * Whether `a` is the place to keep over `b`: the one that lasts longer, and of two that last as long, the bigger role. A
 * place for today only never replaces one that stays, or tomorrow they would have neither.
 */
const more = (a, b) => !b || lasts(a) > lasts(b) || (lasts(a) === lasts(b) && RANK.indexOf(a.role) < RANK.indexOf(b.role));
/**
 * A place on a shop's team, for the new address: everything it said, a "today only" end above all, less what was about
 * the old sign-in. The end goes back as a time: as words the shop would never see it pass (apps/shop roles.js `until`).
 */
function placeFor({ lastSignInAt: _signIn, inviteRequestedAt: _asked, changedAt: _changed, until, ...doc }, at) {
  return { ...doc, ...(until ? { until: new Date(until) } : {}), addedBy: "recovery", addedAt: at };
}
const normal = (email) => String(email ?? "").trim().toLowerCase();

/** `nothingMoved` is true when it was found before the first write: the request can still be stopped or said no to. */
export class MoveError extends Error {
  constructor(message) { super(message); this.status = 409; this.nothingMoved = true; }
}

export function createAccountMove({ registry, shopData, accounts, memberships, signups, presses = null, billing = null, stockroomData = null, support = null, apps = null, invites = null, calendars = null, waitingEmails = null, storesOf = () => null, needsRecord = false, now = () => new Date() }) {
  const at = () => now().toISOString();
  const nameOf = (row) => row.pressName ?? row.shopId;
  /** Deleted shops keep a row with nothing behind it; one still being made has no record until the maker writes it. */
  const erased = (row) => row.status === "deleted";
  const started = (row) => !erased(row) && !["creating", "waiting"].includes(row.status);

  /**
   * A shop's own record, checked to be its own. Null: this shop has none to change. With `needsRecord` (the hosted server) a
   * shop with no record to reach is refused: one on a server of its own trusts the owner written into that server, so the
   * old address would keep its way in.
   */
  async function recordOf(row, stores, old, fresh) {
    if (needsRecord && !stores && started(row)) throw new MoveError(`${nameOf(row)} runs on a server of its own, where its owner can’t be changed from here, so nothing was moved.`);
    // The stockroom's live database trusts its own copy of the owner, so a shop where it can't be reached is refused too.
    if (needsRecord && !stores?.liveRecords && started(row)) throw new MoveError(`${nameOf(row)}’s stockroom can’t be reached from here, so nothing was moved.`);
    if (!stores || erased(row)) return null;
    const record = await stores.records.get(row.shopId);
    if (!record && !started(row)) return null;
    // Never written over somebody else's shop, or a sign-in list the registry doesn't know.
    if (!record || record.tenant !== row.tenant || ![old, fresh].includes(normal(record.ownerEmail))) throw new MoveError(`${nameOf(row)} couldn’t be checked, so nothing was moved.`);
    return record;
  }

  /** In each store of the shared project the shop lives in: only the owner's address is written. */
  async function moveRecord(row, record, stores, fresh) {
    for (const store of [stores.records, stores.stockroomRecords].filter(Boolean)) {
      const held = store === stores.records ? record : await store.get(row.shopId);
      if (held && normal(held.ownerEmail) !== fresh) await store.set(row.shopId, { ownerEmail: fresh }, { fields: ["ownerEmail"] });
    }
    // The live database keeps the pair whole, so both are written.
    const live = stores.liveRecords ? await stores.liveRecords.get(row.shopId) : null;
    if (live && normal(live.ownerEmail) !== fresh) await stores.liveRecords.set(row.shopId, { ...live, ownerEmail: fresh });
  }

  return async function move({ from, to, toAccountId, fromAccountId = null, shops = [] }) {
    const [old, fresh] = [normal(from), normal(to)];
    if (!old || !fresh || old === fresh || !toAccountId || toAccountId === fromAccountId) throw new MoveError("The two addresses couldn’t be read, so nothing was moved.");
    const rows = (await Promise.all([...new Set(shops)].map((shopId) => registry.getShop(shopId)))).filter((row) => row && [old, fresh].includes(normal(row.ownerEmail)));
    // Everything is checked before the first write, so a shop that can't be moved stops the whole thing with nothing half done.
    for (const row of rows) await recordOf(row, storesOf(row), old, fresh);
    // An author's books are trusted by address in the live database too, so a shop where that can't be reached stops it as well.
    for (const { shopId, role } of needsRecord ? await memberships.listByEmail(old) : []) {
      const row = role === "author" ? await registry.getShop(shopId) : null;
      if (row && started(row) && !storesOf(row)?.liveSettings) throw new MoveError(`${nameOf(row)}’s stockroom can’t be reached from here, and this person’s books are in it, so nothing was moved.`);
    }

    // Before anything else is written: whoever holds the lost address can no longer use an invite waiting there.
    await invites?.stop({ from: old, at: at() });

    /** The bill, the sign-up row and the new account's own list, for a shop or a sign-up that isn't one yet. */
    async function moveHolder(shopId, signup) {
      await billing?.moveOwner?.(shopId, { from: old, to: fresh, accountId: toAccountId, fromAccountId });
      if (signup && (normal(signup.ownerEmail) === old || (fromAccountId && signup.accountId === fromAccountId))) await signups.set(shopId, { ...signup, ownerEmail: fresh, accountId: toAccountId });
      const account = await accounts.get(toAccountId) ?? { accountId: toAccountId, email: fresh, name: "", createdAt: at(), shops: {} };
      if (account.shops?.[shopId] !== "owner") await accounts.set(toAccountId, { ...account, shops: { ...(account.shops ?? {}), [shopId]: "owner" } });
    }

    for (const row of rows) {
      const { shopId } = row;
      const stores = storesOf(row);
      if (started(row)) await shopData.set(shopId, `members/${fresh}`, { role: "owner", addedBy: "recovery", addedAt: at() });
      // Checked again, now with writes behind it: a refusal here is a move to finish, never one that can be called off.
      const record = await recordOf(row, stores, old, fresh).catch((error) => { throw Object.assign(new Error(`${nameOf(row)} changed while it was being moved. Finish the move to try it again.`), { status: 409, cause: error }); });
      if (record) await moveRecord(row, record, stores, fresh);
      await moveHolder(shopId, await signups.get(shopId));
      await registry.updateShop(shopId, { ownerEmail: fresh });
      // They may have helped in this shop: that place would make them less than its owner (accounts.js roleIn).
      if (await memberships.get(shopId, fresh)) await memberships.remove(shopId, fresh);
      if (started(row)) await moveDesk({ shopData, shopId, from: old, to: fresh });
      if (started(row)) await moveBooks({ stockroomData, live: storesOf(row)?.liveSettings ?? null, shopId, from: old, to: fresh, now });
      if (started(row)) await calendars?.forgetAccount(shopId, old);
      if (started(row)) await shopData.remove(shopId, `members/${old}`);
    }
    if (fromAccountId) {
      // Sign-ups that aren't in the registry yet: in line, put off, or stopped before a shop was made.
      for (const signup of await signups.listByAccount(fromAccountId)) if (!await registry.getShop(signup.shopId)) await moveHolder(signup.shopId, signup);
      for (const press of await presses?.listByOwner(fromAccountId) ?? []) {
        await presses.update(press.pressId, (current) => (current?.ownerUid === fromAccountId ? { row: { ...current, ownerUid: toAccountId, ownerEmail: fresh }, result: true } : { row: null, result: false }));
      }
      await billing?.letGoOfCard?.(fromAccountId);
    }

    // Teams the old address was on, the shops above among them.
    const teams = [];
    for (const member of await memberships.listByEmail(old)) {
      const { shopId } = member;
      const row = await registry.getShop(shopId);
      const has = await memberships.get(shopId, fresh);
      const alive = row && started(row);
      // The shop's own owner needs no place on its team, and a place would make them less than the owner (accounts.js roleIn).
      if (normal(row?.ownerEmail) !== fresh) {
        // The shop's own list is the truth; the platform's row is only a copy (teamSync.js). Off the list means off the team.
        const held = current(alive ? await shopData.get(shopId, `members/${old}`) : member, now());
        const there = current(alive ? await shopData.get(shopId, `members/${fresh}`) : has, now());
        if (held && more(held, there)) {
          if (alive) await shopData.set(shopId, `members/${fresh}`, placeFor(held, at()));
          await memberships.set(shopId, fresh, { ...member, email: fresh, accountId: toAccountId, role: held.role });
        } else if (there && !has) await memberships.set(shopId, fresh, { ...member, email: fresh, accountId: toAccountId, role: there.role });
      }
      // Bookings and an author's books name them by address, whatever else they are on this team.
      if (alive) await moveDesk({ shopData, shopId, from: old, to: fresh });
      if (alive) await moveBooks({ stockroomData, live: storesOf(row)?.liveSettings ?? null, shopId, from: old, to: fresh, now });
      if (alive) await calendars?.forgetAccount(shopId, old);
      if (alive) await shopData.remove(shopId, `members/${old}`);
      if (!rows.some((mine) => mine.shopId === shopId)) teams.push(shopId);
      await memberships.remove(shopId, old);
    }
    await movePapers({ support, apps, from: old, to: fresh, toAccountId });
    // Emails that hadn't gone out yet follow them, so a bill never lands in the lost mailbox (services/email/waiting.js).
    await waitingEmails?.(old, fresh);
    // Last: by now the new address is on every team it should be, so none of those is offered to it again.
    const invited = await invites?.again({ from: old, to: fresh, at: at() });
    return { moved: rows.map((row) => row.shopId), teams, ...(invited ? { invited } : {}) };
  };
}
