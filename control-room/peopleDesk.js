// Shops › People (24.1): everybody Colophon knows by their address, and one page for each. Before this a person was in
// pieces: their shops on one page, their questions on another, their emails on each shop, a sign-in nowhere.
//
//   GET  /api/control/people              everybody, newest first, and who can't start a shop
//   POST /api/control/people/one          { email } -> one person, each part read on its own
//   POST /api/control/people/note         { email, words } | { email, off: noteId }
//   POST /api/control/people/block        { value, why }     an address or a whole domain can't start a shop
//   POST /api/control/people/unblock      { id }
//   POST /api/control/people/sign-out     { email }          ends every sign-in on Colophon's own site
//   POST /api/control/people/send-again   { id }             one of Colophon's emails to them, as it was
//
// A person's own shoppers and what they sell are never read here. Nothing here says what an email with a way in held
// (services/email NO_COPY), and those are never sent again: the person asks for a new one.
//
// Clients passed in:
//   registry, accounts (findByEmail), memberships / teamInvites (listByEmail, list), signups, presses, waitlist,
//   invites (wasSent), support, recoveries, devices, emailLog (listByAddress), waiting (list), email (sendAgain),
//   authUsers (signOut), blockList (signup/blockList.js), notes: a small-record store { get, set } by person
import { createHash, randomBytes } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { kindWords } from "./shopEmails.js";
import { shopEnded } from "./closure.js";
import { EVERYBODYS, MOST_BLOCKED, blockFor, blockId, readBlock } from "../signup/blockList.js";
import { agreementProof } from "../terms/agreeing.js";
import { waitingRow, waits } from "../services/email/waiting.js";
import { HIDDEN, MAX_COPY } from "../services/email/index.js";

const ADDRESS = /^[^\s@<>"',;/]+@[^\s@<>"',;/]+\.[^\s@<>"',;/]+$/;
export const MOST_NOTES = 50;
const EMAILS_SHOWN = 40;
const normal = (value) => String(value ?? "").trim().toLowerCase();
export const personId = (email) => createHash("sha256").update(normal(email)).digest("hex").slice(0, 32);
const later = (a, b) => (!a ? b ?? null : !b ? a : a > b ? a : b);

export function createPeopleDesk({ admins, registry, accounts, memberships, teamInvites, signups, presses = null, waitlist = null, invites = null, support = null, reports = null, recoveries = null, devices = null, emailLog = null, waiting = null, email = null, authUsers = null, blockList, notes, platformDomain = "", activity = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const record = (by, what, detail) => activity?.record(activityEntry({ at: at(), by, what, detail }));
  const need = (value) => { const address = normal(value); if (!ADDRESS.test(address)) throw new ControlError(400, "Type a whole email address."); return address; };
  /** One part of a person. A part that can't be read says so and never hides the rest. */
  const part = (read) => Promise.resolve().then(read).catch(() => null);
  const rowsOf = async (read) => (await part(read)) ?? [];

  /** Everybody, put together from the lists each part of Colophon keeps. */
  async function everybody() {
    const [shops, team, asked, setups, queue, blocked] = await Promise.all([
      registry.listShops(), rowsOf(() => memberships.list?.()), rowsOf(() => signups.list()), rowsOf(() => presses?.list()), rowsOf(() => waitlist?.list()), rowsOf(() => blockList.list()),
    ]);
    const people = new Map();
    const one = (address, seen) => {
      const id = normal(address);
      if (!ADDRESS.test(id)) return null;
      const person = people.get(id) ?? { email: id, name: "", since: null, lastAt: null, shops: [], is: [] };
      if (seen) { person.since = !person.since || seen < person.since ? seen : person.since; person.lastAt = later(person.lastAt, seen); }
      people.set(id, person);
      return person;
    };
    const say = (person, what) => { if (!person.is.includes(what)) person.is.push(what); };
    const byId = new Map(shops.map((row) => [row.shopId, row]));
    const shopLine = (row, role) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, role, open: !shopEnded(row), ...(row.testShop === true ? { test: true } : {}) });
    for (const row of shops) {
      const person = one(row.ownerEmail, row.createdAt);
      if (!person) continue;
      person.shops.push(shopLine(row, "owner"));
      say(person, shopEnded(row) ? "left" : "owner");
    }
    for (const member of team) {
      const row = byId.get(member.shopId);
      const person = row && one(member.email, member.addedAt ?? member.at ?? null);
      if (!person || person.shops.some((shop) => shop.shopId === row.shopId)) continue;
      person.shops.push(shopLine(row, member.role ?? "staff"));
      say(person, "team");
    }
    for (const row of asked) {
      const person = one(row.ownerEmail, row.createdAt ?? row.at ?? null);
      if (!person) continue;
      person.name ||= String(row.ownerName ?? "").trim();
      if (!byId.has(row.shopId)) say(person, "joining");
    }
    for (const row of setups) if (row.status === "setup") { const person = one(row.ownerEmail ?? row.email, row.lastSeenAt ?? row.createdAt); if (person) say(person, "setting-up"); }
    for (const row of queue) { const person = one(row.email, row.lastSignedUpAt ?? row.firstSignedUpAt ?? row.at ?? null); if (person) { person.name ||= String(row.name ?? "").trim(); if (!person.shops.length) say(person, "waiting"); } }
    for (const person of people.values()) if (blockFor(blocked, person.email)) person.blocked = true;
    return { people: [...people.values()].sort((a, b) => String(b.lastAt ?? "").localeCompare(String(a.lastAt ?? ""))), blocked };
  }

  const accountOf = (address) => accounts.findByEmail(address);

  async function person(address) {
    const { people, blocked } = await everybody();
    const known = people.find((one) => one.email === address) ?? { email: address, name: "", since: null, lastAt: null, shops: [], is: [] };
    const account = await part(async () => (await accountOf(address)) ?? false);
    const [kept, watch, emails, line, tickets, asked, against, open, invited] = await Promise.all([
      part(async () => (await notes.get(personId(address)))?.notes ?? []),
      account ? part(async () => Object.values((await devices?.get(account.accountId))?.known ?? {})) : [],
      part(() => emailLog?.listByAddress(address, { limit: EMAILS_SHOWN + 1 })),
      part(async () => (await waiting?.list() ?? []).filter((item) => normal(item.to) === address).map(waitingRow)),
      part(() => support?.listByEmail(address)),
      part(() => recoveries?.listByRequester(address)), part(() => recoveries?.listByOld(address)),
      part(() => teamInvites?.listByEmail(address)), part(() => invites?.wasSent(address)),
    ]);
    const nameOf = async (shopId) => (await part(() => registry.getShop(shopId)))?.pressName ?? shopId;
    return {
      ...known, name: known.name || account?.name || "",
      hasAccount: account === null ? null : Boolean(account), joinedAt: account?.createdAt ?? null,
      block: blockFor(blocked, address), blockable: !admins.includes(address),
      notes: kept,
      devices: watch?.sort((a, b) => (a.lastSeenAt < b.lastSeenAt ? 1 : -1)).slice(0, 10).map(({ browser, firstSeenAt, lastSeenAt }) => ({ browser, firstSeenAt, lastSeenAt })) ?? null,
      emails: emails?.slice(0, EMAILS_SHOWN).map((e) => ({
        id: e.key, words: kindWords(e.kind), subject: e.subject ?? "", at: e.at, sent: e.status === "sent", shopId: e.shopId ?? null,
        ...(e.status === "failed" && e.error ? { error: String(e.error).slice(0, 200) } : {}),
        ...(canGoAgain(e) ? { again: true } : {}),
      })) ?? null,
      moreEmails: (emails?.length ?? 0) > EMAILS_SHOWN,
      waiting: line,
      tickets: tickets?.map((t) => ({ id: t.id, subject: t.subject, status: t.status, at: t.updatedAt ?? t.openedAt, shopId: t.shopId ?? null })).slice(0, 20) ?? null,
      recoveries: asked === null || against === null ? null : [...(asked ?? []).map((r) => ({ id: r.id, status: r.status, at: r.askedAt, to: true, other: r.oldEmail })), ...(against ?? []).map((r) => ({ id: r.id, status: r.status, at: r.askedAt, to: false, other: r.requesterEmail }))],
      invites: open === null ? null : await Promise.all((open ?? []).filter((one) => !one.acceptedAt && !one.cancelledAt && Date.parse(one.expiresAt) > now().getTime()).map(async (one) => ({ id: one.id, shopId: one.shopId, name: await nameOf(one.shopId), role: one.role, by: one.invitedBy ?? null, until: one.expiresAt }))),
      invited: invited === true,
    };
  }

  /** Only a plain email of Colophon's own whose words were kept whole, about something that happened. */
  const canGoAgain = (entry) => entry?.platform === true && !entry.test && waits(entry.kind) && typeof entry.text === "string" && entry.text.length < MAX_COPY && !entry.text.includes(HIDDEN) && Boolean(entry.subject);

  /** All that is held about one person, for the copy they may ask for (privacyDesk.js). No claims: its caller has checked them. */
  async function everything(address) {
    const { people, blocked } = await everybody();
    const known = people.find((one) => one.email === address) ?? { email: address, name: "", shops: [] };
    const account = await accountOf(address);
    const same = (value) => normal(value) === address;
    const answers = (pairs) => pairs.filter(([, value]) => typeof value === "string" && value.trim());
    const [kept, watch, mail, talks, asked, against, told, setups, line] = await Promise.all([
      part(async () => (await notes.get(personId(address)))?.notes ?? []),
      account ? part(async () => Object.values((await devices?.get(account.accountId))?.known ?? {})) : [],
      part(async () => (await emailLog?.listByAddress(address, { limit: 2000 })) ?? []),
      part(async () => (await support?.listByEmail(address)) ?? []),
      part(async () => (await recoveries?.listByRequester(address)) ?? []), part(async () => (await recoveries?.listByOld(address)) ?? []),
      part(async () => ((await reports?.list()) ?? []).filter((row) => same(row.email))),
      part(() => signups.list()), part(async () => ((await waitlist?.list()) ?? []).find((row) => same(row.email)) ?? false),
    ]);
    const half = await part(async () => ((await presses?.list()) ?? []).filter((row) => same(row.ownerEmail) && ["setup", "expired"].includes(row.status)));
    const own = setups?.filter((row) => same(row.ownerEmail));
    const shops = await registry.listShops();
    const agreements = setups?.length === undefined ? null : [
      ...shops.map((shop) => ({ shop, signup: setups.find((row) => row.shopId === shop.shopId) ?? null })),
      ...setups.filter((row) => !shops.some((shop) => shop.shopId === row.shopId)).map((signup) => ({ signup, shop: null })),
    ].flatMap((one) => agreementProof(one).entries).filter((entry) => same(entry.by));
    return {
      email: address, name: account?.name || known.name || "", hasAccount: Boolean(account), joinedAt: account?.createdAt ?? null, shops: known.shops, block: blockFor(blocked, address) ?? null,
      waitingList: line ? { at: line.firstSignedUpAt ?? line.at ?? null, said: answers([["Your name", line.name], ["Your business", line.press], ["What you do today", line.today]]) } : line === null ? null : false,
      setups: own === undefined || half === null ? null : [
        ...own.map((row) => ({ name: row.pressName, at: row.createdAt ?? row.at ?? null, half: false, said: answers([["Country", row.country], ["What you sell", row.publishes], ["Where you sold before", row.answer]]) })),
        ...half.map((row) => ({ name: row.pressName, at: row.createdAt ?? row.lastSeenAt ?? null, half: true, said: answers([["Country", row.country], ["What you sell", row.sells || row.otherSells]]) })),
      ],
      agreements: agreements && [...new Map(agreements.map((entry) => [`${entry.at} ${entry.version}`, entry])).values()],
      devices: watch, notes: kept, talks: talks?.map((t) => ({ at: t.openedAt, subject: t.subject, messages: (t.messages ?? []).map(({ from, body, at }) => ({ from, body, at })) })) ?? null,
      reports: told?.map((row) => ({ at: row.at, shop: row.shop, words: row.words })) ?? null,
      recoveries: asked === null || against === null ? null : [...asked, ...against].map((r) => ({ at: r.askedAt, from: r.oldEmail, to: r.requesterEmail })),
      mail: mail?.map((e) => ({ at: e.at, subject: e.subject ?? "", words: kindWords(e.kind), sent: e.status === "sent" })) ?? null,
    };
  }

  return {
    everything, accountOf,
    async list(claims) {
      mine(claims);
      const { people, blocked } = await everybody();
      return { people, blocked: blocked.map((item) => ({ ...item, shutsOut: people.filter((one) => blockFor([item], one.email)).length })) };
    },

    async one(claims, { email: typed } = {}) {
      mine(claims);
      return { person: await person(need(typed)) };
    },

    async note(claims, { email: typed, words, off } = {}) {
      const by = mine(claims);
      const address = need(typed);
      const id = personId(address);
      const was = (await notes.get(id))?.notes ?? [];
      if (off) {
        if (was.some((one) => one.id === off)) { await notes.set(id, { email: address, notes: was.filter((one) => one.id !== off) }); await record(by, "person-note-off", {}); }
        return { person: await person(address) };
      }
      const text = typeof words === "string" ? words.replace(/\r\n?/g, "\n").trim() : "";
      if (!text) throw new ControlError(400, "Write the note first.");
      if (text.length > 1000) throw new ControlError(400, "Keep a note under 1,000 characters.");
      if (was.length >= MOST_NOTES) throw new ControlError(409, `${MOST_NOTES} notes is the most. Take one off first.`);
      await notes.set(id, { email: address, notes: [{ id: randomBytes(6).toString("hex"), words: text, by, at: at() }, ...was] });
      await record(by, "person-note", {});
      return { person: await person(address) };
    },

    async block(claims, { value, why } = {}) {
      const by = mine(claims);
      const asked = readBlock(value);
      if (!asked) throw new ControlError(400, "Type an email address, or a domain like example.com.");
      const reason = typeof why === "string" ? why.replace(/\s+/g, " ").trim().slice(0, 300) : "";
      if (reason.length < 4) throw new ControlError(400, "Say why in a few words. They don’t see it.");
      if (asked.what === "domain" && EVERYBODYS.has(asked.value)) throw new ControlError(409, `Half the world’s email is at ${asked.value}. Block the one address instead.`);
      const id = blockId(asked);
      const item = { id, ...asked, why: reason, at: at(), by };
      if (admins.some((address) => blockFor([item], address)) || (platformDomain && blockFor([item], `x@${platformDomain}`))) throw new ControlError(409, "That would shut you out too.");
      const items = await blockList.list();
      if (!items.some((one) => one.id === id)) {
        if (items.length >= MOST_BLOCKED) throw new ControlError(409, `${MOST_BLOCKED} is the most.`);
        await blockList.change((now) => (now.some((one) => one.id === id) ? now : [item, ...now]));
        await record(by, "person-blocked", { value: asked.value, reason });
      }
      return { id };
    },

    async unblock(claims, { id } = {}) {
      const by = mine(claims);
      const items = await blockList.list();
      const item = items.find((one) => one.id === id);
      if (item) { await blockList.change((now) => now.filter((one) => one.id !== id)); await record(by, "person-unblocked", { value: item.value }); }
      return { id: id ?? null };
    },

    async signOut(claims, { email: typed } = {}) {
      const by = mine(claims);
      const address = need(typed);
      if (address === by) throw new ControlError(409, "That’s you. Use Sign out in the menu.");
      const account = await accountOf(address);
      if (!account || !authUsers?.signOut) throw new ControlError(404, "They have no account on Colophon’s site.");
      await authUsers.signOut(account.accountId, now());
      await record(by, "person-signed-out", { email: address });
      return { done: true };
    },

    async sendAgain(claims, { id } = {}) {
      const by = mine(claims);
      const entry = typeof id === "string" && id.length <= 300 && emailLog ? await emailLog.get(id) : null;
      if (!canGoAgain(entry)) throw new ControlError(404, "That email can’t be sent again from here.");
      if (await waiting?.get?.(id)) throw new ControlError(409, "It’s still waiting to go. See it under Set up, Email.");
      let answer;
      try { answer = await email.sendAgain(id, entry); } catch (error) { throw new ControlError(502, `It didn’t go. ${String(error?.message ?? error).slice(0, 240)}`); }
      if (answer.alreadySent) throw new ControlError(409, "It was sent again within the hour. Give them a little time to find it.");
      await record(by, "email-again", { kind: entry.kind });
      return { sentTo: entry.to };
    },
  };
}

export function peopleRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/people": (claims) => desk.list(claims),
    "POST /api/control/people/one": (claims, request) => desk.one(claims, body(request)),
    "POST /api/control/people/note": (claims, request) => desk.note(claims, body(request)),
    "POST /api/control/people/block": (claims, request) => desk.block(claims, body(request)),
    "POST /api/control/people/unblock": (claims, request) => desk.unblock(claims, body(request)),
    "POST /api/control/people/sign-out": (claims, request) => desk.signOut(claims, body(request)),
    "POST /api/control/people/send-again": (claims, request) => desk.sendAgain(claims, body(request)),
  };
}
