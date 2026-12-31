// All that Colophon holds about one person, found by their address, for the copy they may ask for (privacyDesk.js,
// personCopy.js). Each part is read on its own: null when it couldn't be read, and then the copy says so, never "none".
// Its caller has checked who is asking.
import { agreementProof } from "../terms/agreeing.js";
import { blockFor } from "../signup/blockList.js";
import { inviteId } from "../waitlist/invites.js";
import { kindWords } from "./shopEmails.js";
import { shopEnded } from "./closure.js";
import { personId } from "./peopleDesk.js";
import { signInsAt } from "./forgetPerson.js";
import { storiesOf } from "./storyOwner.js";

const normal = (value) => String(value ?? "").trim().toLowerCase();

export function createEverything({ accounts, authUsers = null, signups, presses, registry, memberships, devices, waitlist, invites, teamInvites, notes, emailLog, apps, stories = null, blockList, team, admins = [], support, recoveries, reports, plans, requests }) {
  const part = (read) => Promise.resolve().then(read).then((found) => found ?? [], () => null);
  return async function everything(address) {
    const same = (value) => normal(value) === address;
    const answers = (pairs) => pairs.filter(([, value]) => typeof value === "string" && value.trim());
    // Who this is, and which shops there are: without these there is no copy to make.
    const [account, shops] = await Promise.all([accounts.findByEmail(address), registry.listShops()]);
    const byId = new Map(shops.map((row) => [row.shopId, row]));
    const [seats, allSignups, allPresses, line, invite, asked, kept, mail, made, given, blocks, helpers, talks, forThem, against, told, before] = await Promise.all([
      part(() => memberships.listByEmail(address)), part(() => signups.list()), part(() => presses.list()), part(() => waitlist.list()), part(() => invites.get(inviteId(address))), part(() => teamInvites.listByEmail(address)),
      part(async () => (await notes.get(personId(address)))?.notes), part(() => emailLog.listByAddress(address, { limit: 2000 })), part(() => apps.listByMaker(address)), part(() => stories?.list()), part(() => blockList.list()), part(() => team()),
      part(() => support.listByEmail(address)), part(() => recoveries.listByRequester(address)), part(() => recoveries.listByOld(address)), part(() => reports.list()), part(() => requests.list()),
    ]);
    const mine = allSignups?.filter((row) => same(row.ownerEmail)) ?? null;
    const desk = allPresses?.filter((row) => same(row.ownerEmail) && !(row.shopId && byId.has(row.shopId))) ?? null;
    const uids = mine && desk && seats ? await part(() => signInsAt({ accounts, authUsers }, address, [account?.accountId, ...mine.map((row) => row.accountId), ...desk.map((row) => row.ownerUid), ...seats.map((row) => row.accountId)])) : null;
    const known = uids && await part(async () => (await Promise.all(uids.map((uid) => devices.get(uid)))).flatMap((row) => Object.values(row?.known ?? {})));
    const owned = shops.filter((row) => same(row.ownerEmail));
    const shopLine = (row, role) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, role, open: !shopEnded(row) });
    const bills = await part(() => Promise.all(owned.map(async (shop) => ({ shop, row: await plans.get(shop.shopId) }))));
    const waiting = line?.find((row) => same(row.email));
    // Somebody on a team agreed when they took their invite (accounts/accounts.js).
    const agreements = allSignups && seats && [
      ...seats.filter((seat) => seat.termsAgreedAt).map((seat) => ({ at: seat.termsAgreedAt, version: seat.termsVersion ?? null, from: null, by: address })),
      ...shops.map((shop) => ({ shop, signup: allSignups.find((row) => row.shopId === shop.shopId) ?? null })),
      ...allSignups.filter((row) => !byId.has(row.shopId)).map((signup) => ({ signup, shop: null })),
    ].flatMap((one) => (one.by ? [one] : agreementProof(one).entries)).filter((entry) => same(entry.by));
    return {
      email: address, name: account?.name || waiting?.name || mine?.find((row) => row.ownerName)?.ownerName || "", hasAccount: Boolean(account), joinedAt: account?.createdAt ?? null,
      block: blocks === null ? null : blockFor(blocks, address) ?? false, role: helpers === null ? null : admins.includes(address) || helpers.map(normal).includes(address),
      shops: seats && [...owned.map((row) => shopLine(row, "owner")), ...seats.filter((seat) => !owned.some((row) => row.shopId === seat.shopId)).map((seat) => shopLine(byId.get(seat.shopId) ?? { shopId: seat.shopId }, seat.role ?? "staff"))],
      plans: bills?.filter((one) => one.row).map(({ shop, row }) => ({ name: shop.pressName ?? shop.shopId, plan: row.plan ?? "", status: row.status ?? "", email: row.billingEmail ?? "", card: row.card?.last4 ? `${row.card.brand ?? ""} ${row.card.last4}, ${row.card.expMonth}/${row.card.expYear}`.trim() : "" })) ?? null,
      waitingList: line === null ? null : waiting ? { at: waiting.firstSignedUpAt ?? waiting.at ?? null, said: answers([["Your name", waiting.name], ["Your business", waiting.press], ["What you do today", waiting.today], ["The plan you looked at", waiting.plan], ["Where you heard of us", waiting.source]]) } : false,
      setups: mine && desk ? [
        ...mine.map((row) => ({ name: row.pressName, at: row.createdAt ?? row.at ?? null, said: answers([["Your name", row.ownerName], ["Country", row.country], ["The plan you looked at", row.plan], ["What you sell", row.publishes], ["Where you sold before", row.answer]]) })),
        ...desk.map((row) => ({ name: row.pressName, at: row.createdAt ?? row.lastSeenAt ?? null, said: answers([["Country", row.country], ["The plan you looked at", row.plan], ["What you sell", row.sells || row.otherSells], ["Where you sold before", row.sellingToday], ["A website you designed", row.design ? JSON.stringify(row.design) : ""]]) })),
      ] : null,
      agreements: agreements && [...new Map(agreements.map((entry) => [`${entry.at} ${entry.version}`, entry])).values()],
      devices: known, notes: kept, apps: made?.map((app) => app.name ?? app.appId) ?? null,
      stories: given && storiesOf(given, address, (shopId) => byId.get(shopId)?.ownerEmail).filter((story) => story.answeredAt || story.words).map((story) => ({ at: story.answeredAt ?? story.askedAt, shop: byId.get(story.id)?.pressName ?? story.id, words: story.words ?? "", person: story.person ?? "", place: story.place ?? "", shown: story.onSite === true })),
      invites: invite === null || asked === null ? null : [...(Array.isArray(invite) ? [] : [{ at: invite.sentAt ?? invite.at }]), ...asked.map((one) => ({ at: one.sentAt ?? one.createdAt ?? one.at ?? null, shop: byId.get(one.shopId)?.pressName ?? one.shopId }))],
      requests: before?.filter((row) => same(row.email)).map((row) => ({ askedOn: row.askedOn })) ?? null,
      talks: talks?.map((t) => ({ at: t.openedAt, subject: t.subject, messages: (t.messages ?? []).map(({ from, body, at }) => ({ from, body, at })) })) ?? null,
      reports: told?.filter((row) => same(row.email)).map((row) => ({ at: row.at, shop: row.shop, words: row.words })) ?? null,
      recoveries: forThem && against ? [...forThem, ...against].map((r) => ({ at: r.askedAt, from: r.oldEmail, to: r.requesterEmail })) : null,
      mail: mail?.map((e) => ({ at: e.at, subject: e.subject ?? "", words: kindWords(e.kind), sent: e.status === "sent" })) ?? null,
    };
  };
}
