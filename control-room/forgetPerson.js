// Deleting everything Colophon holds about one person that has no reason to stay (privacyDesk.js). Somebody who asks by
// email may have an account, or only a place in line, a shop half made at the front door, or an invite: each part is
// found by their address, never only through an account.
//
// `plan(email)` says what goes, what stays and what is in the way, and throws when a part can't be read, so a list that
// failed is never taken for nothing held. `run(email, did, uids)` does it, telling `did(part)` as each part is done. Safe to
// run again after stopping anywhere: every step finds only what is still there, and the sign-in goes last.
//
// `stays` is ids (STAYS), only the ones that are true of this person: the owner's drawer and the letter to them say the
// same things from it (ui/privacyPage.js).
//
// Clients passed in:
//   accounts (findByEmail, get), signups (list), presses (list, remove, update), registry, memberships (listByEmail, listByShop),
//   shopData (remove), deletion { preview, deleteMe } (accounts/deleteAccount.js), stagedFiles, waitlist (list, removeByEmail),
//   invites (get, remove: the waiting list's), teamInvites (listByEmail, remove), notes (get, remove), emailLog
//   (listByAddress, remove), stories (list, remove: marketing.js), email (moveWaiting), apps (listByMaker, put), support (listByEmail), recoveries (listByRequester,
//   listByOld), reports (list), authUsers (find), blockList (list), team() -> addresses that help run the control room, admins
import { inviteId } from "../waitlist/invites.js";
import { personId } from "./peopleDesk.js";
import { blockFor } from "../signup/blockList.js";
import { onlyProof, withoutOwner } from "../accounts/deleteAccount.js";
import { agreementProof } from "../terms/agreeing.js";
import { forgetStories, storiesOf } from "./storyOwner.js";

export const STAYS = Object.freeze(["bills", "proof", "talks", "history", "closed", "blocked", "answers"]);
const CLOSED = new Set(["closed", "deleted", "deleting"]);
const normal = (value) => String(value ?? "").trim().toLowerCase();
/** The emails that tell them it is done stay: they are the proof. */
const TOLD = new Set(["account-deleted", "privacy-answer"]);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** An app shoppers can add, or one waiting to be looked at, isn't taken from under them. */
const inTheStore = (app) => app.onStore === true || app.status === "in-review";

/**
 * The sign-ins that are really this address's: the one Google knows by it, and the ones named by what they did here. A
 * sign-in named by an old record may be somebody else's by now (an account that moved), so its own address decides.
 */
export async function signInsAt({ accounts, authUsers = null }, address, named) {
  const own = [];
  for (const uid of new Set([...((await authUsers?.find({ email: address })) ?? []).map((one) => one.uid), ...named].filter(Boolean))) {
    const [held, user] = await Promise.all([accounts.get(uid), authUsers?.find({ uid })]);
    if ([held?.email, user?.[0]?.email].every((email) => !email || normal(email) === address)) own.push(uid);
  }
  return own;
}

export function createForget({ accounts, signups, presses, registry, memberships, shopData, deletion, stagedFiles = null, waitlist, invites = null, teamInvites = null, notes, emailLog = null, email = null, apps = null, stories = null, support = null, recoveries = null, reports = null, authUsers = null, blockList = null, now = () => new Date(), team = async () => [], admins = [] }) {
  /** Every part, read now. Nothing here swallows a failure. */
  async function find(address, earlier = []) {
    const same = (value) => normal(value) === address;
    const [account, allSignups, allPresses, shops, seats, line, invite, asked, note, mail, made, told, blocks, helpers, ...talks] = await Promise.all([
      accounts.findByEmail(address), signups.list(), presses.list(), registry.listShops(), memberships.listByEmail(address), waitlist.list(), invites?.get(inviteId(address)), teamInvites?.listByEmail(address),
      notes.get(personId(address)), emailLog?.listByAddress(address, { limit: 2000 }), apps?.listByMaker(address), stories?.list(), blockList?.list(), team(), support?.listByEmail(address), recoveries?.listByRequester(address), recoveries?.listByOld(address), reports?.list().then((rows) => rows.filter((row) => same(row.email))),
    ]);
    const mine = { signups: allSignups.filter((row) => same(row.ownerEmail)), presses: allPresses.filter((row) => same(row.ownerEmail)) };
    const uids = await signInsAt({ accounts, authUsers }, address, [account?.accountId, ...mine.signups.map((row) => row.accountId), ...mine.presses.map((row) => row.ownerUid), ...seats.map((row) => row.accountId), ...earlier]);
    const byId = new Map(shops.map((row) => [row.shopId, row]));
    return {
      account, uids, seats, byId, ...mine, owned: shops.filter((row) => same(row.ownerEmail)), onList: line.some((row) => same(row.email)), invite: invite ?? null, asked: asked ?? [],
      notes: note?.notes?.length ?? 0, mail: (mail ?? []).filter((entry) => !TOLD.has(entry.kind)), apps: made ?? [], stories: storiesOf(told ?? [], address, (shopId) => byId.get(shopId)?.ownerEmail), talks: talks.some((rows) => rows?.length), proof: shops.some((shop) => agreementProof({ shop, signup: allSignups.find((row) => row.shopId === shop.shopId) ?? null }).entries.some((entry) => same(entry.by))), block: blockFor(blocks ?? [], address), helps: admins.includes(address) || helpers.map(normal).includes(address),
      // A press whose shop never came to be. One whose shop exists keeps its row, without them.
      half: mine.presses.filter((row) => row.status !== "open" && !(row.shopId && byId.has(row.shopId))),
    };
  }

  async function plan(address) {
    const found = await find(address);
    const seen = await Promise.all(found.uids.map((uid) => deletion.preview({ uid, email: address, email_verified: true })));
    const blockers = new Map();
    for (const one of seen.flatMap((view) => view.blockers)) blockers.set(one.shopId, { shopId: one.shopId, words: one.making ? `${one.pressName} is still being made for them. Wait until it’s ready.` : `They’re the only owner of ${one.pressName}. They make somebody else an owner, or the shop closes, first.` });
    for (const row of found.owned) {
      if (CLOSED.has(row.status) || (blockers.has(row.shopId) && row.closing?.stage !== "closed")) continue;
      const others = (await memberships.listByShop(row.shopId)).filter((seat) => seat.role === "owner" && normal(seat.email) !== address);
      const name = row.pressName || row.shopId;
      // Closed, with its download still open (services/billing/closing.js): its row stays "live" until it is deleted.
      if (row.closing?.stage === "closed") {
        const until = String(row.closing.deleteAfter ?? "").slice(0, 10) || null;
        blockers.set(row.shopId, { shopId: row.shopId, until, words: `${name} has closed, and they can download what it holds until ${until ?? "it is deleted"}. Tell them that day, delete the shop for good then, and finish this.` });
        continue;
      }
      blockers.set(row.shopId, { shopId: row.shopId, words: others.length ? `${name} is in their name. Its other owner asks for it with “Recover an account” on Colophon’s account page, and you move it from Inbox, Lost access, first.` : `They’re the only owner of ${name}. They make somebody else an owner, or the shop closes, first.` });
    }
    if (found.helps) blockers.set("team", { shopId: null, words: "They help run the control room. Take them off Your team first." });
    const store = found.apps.filter(inTheStore);
    if (store.length) blockers.set("apps", { shopId: null, words: `They made ${store.length === 1 ? "an app" : "apps"} in the app store. Take ${store.length === 1 ? "it" : "them"} off first.` });
    const leaving = new Map([...seen.flatMap((view) => view.leaving), ...found.seats.map((seat) => ({ shopId: seat.shopId, pressName: found.byId.get(seat.shopId)?.pressName ?? seat.shopId }))].filter((one) => !blockers.has(one.shopId)).map((one) => [one.shopId, one]));
    const loose = found.signups.filter((row) => !found.byId.has(row.shopId)).length;
    return {
      goes: [
        found.account || found.uids.length ? "Their account and sign-ins" : null, ...[...leaving.values()].map((shop) => `Their place at ${shop.pressName}`), found.onList || found.invite ? "Their place on the waiting list" : null,
        loose || found.half.length ? "The shop they started and didn’t open" : null, found.asked.length ? plural(found.asked.length, "invite to a team", "invites to a team") : null,
        found.apps.length > store.length ? "Their name on the apps they made" : null, found.stories.length ? "What they said about their shop, on your website" : null, found.notes ? plural(found.notes, "private note") : null, found.mail.length ? `Our copy of ${plural(found.mail.length, "email")} to them` : null,
      ].filter(Boolean),
      stays: [
        found.owned.length ? "bills" : null, found.proof ? "proof" : null, found.talks ? "talks" : null, found.owned.length || found.seats.length ? "history" : null,
        found.owned.some((row) => CLOSED.has(row.status)) ? "closed" : null, found.block ? "blocked" : null, "answers",
      ].filter(Boolean),
      blockers: [...blockers.values()],
    };
  }

  /** `earlier`: the sign-ins an earlier try had found, because an account that is half gone no longer names its own. */
  async function run(address, did = async () => {}, earlier = []) {
    // Looked at again, whoever they were the last time: a sign-in whose address changed since isn't theirs any more.
    const found = await find(address, earlier);
    const { uids } = found;
    await did("uids", uids);
    // Waiting emails first: one that goes out later would reach somebody who was deleted.
    await email?.moveWaiting?.(address);
    for (const press of found.half) {
      for (const path of [press.stagedImportPath, press.pendingImportPath].filter(Boolean)) await stagedFiles?.remove(path);
      await presses.remove(press.pressId);
      await did("setups");
    }
    for (const press of found.presses.filter((row) => !found.half.includes(row))) await presses.update(press.pressId, (now) => (now ? { row: { ...now, ownerEmail: "" }, result: true } : { row: null, result: false }));
    if (await waitlist.removeByEmail(address)) await did("line");
    if (found.invite) { await invites.remove(inviteId(address)); await did("line"); }
    for (const one of found.asked) { await teamInvites.remove(one.id); await did("invites"); }
    for (const app of found.apps.filter((one) => !inTheStore(one))) { await apps.put(app.appId, { ...app, makerEmail: "", makerName: "", makerAccountId: null }); await did("apps"); }
    if (found.stories.length) { await forgetStories({ stories, registry }, address); await did("stories"); }
    if (found.notes) { await notes.remove(personId(address)); await did("notes"); }
    for (const entry of found.mail) await emailLog.remove(entry.key);
    if (found.mail.length) await did("mail");
    // The account and its sign-in last: until then everything above can be found again and finished.
    for (const uid of uids) { await deletion.deleteMe({ uid, email: address, email_verified: true }, { confirmEmail: address }); await did("account"); }
    // A place on a team that no sign-in goes with (a shop's own team list, accounts/teamSync.js). The shop's own rules first.
    for (const seat of await memberships.listByEmail(address)) {
      await shopData.remove(seat.shopId, `members/${address}`);
      await memberships.remove(seat.shopId, address);
      await did("teams");
    }
    // A sign-up with no sign-in to its name: the account's own delete above takes the rest.
    for (const row of await signups.list()) {
      if (normal(row.ownerEmail) !== address) continue;
      const shop = found.byId.get(row.shopId);
      const at = now().toISOString();
      if (shop) await signups.set(row.shopId, CLOSED.has(shop.status) ? onlyProof(row, at) : withoutOwner(row, at));
      else { await signups.remove(row.shopId); await did("setups"); }
    }
  }
  return { plan, run };
}
