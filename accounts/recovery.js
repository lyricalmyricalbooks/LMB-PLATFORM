// The account recovery review queue (plan 4.5): someone who has lost the email address their Colophon account uses
// asks to move it to a new address, and a platform admin decides. Nothing moves on a request alone.
//
// How a request goes:
//   1. The person signs in with the NEW address (so it is proven theirs) and asks, naming the old address and saying
//      how we can check it's them. The old address is emailed at once: if that wasn't its owner asking, they sign in
//      and cancel. The person asking is never told whether the old address has an account.
//   2. A platform admin reviews it in the control room: approve (with a note on how they checked) or deny (with the
//      reason the person is sent). Approving starts a HOLD_HOURS wait, and the old address is emailed again.
//   3. After the wait, if nobody cancelled, the admin applies it (`applyRecovery`, passed in). Every step is kept on the
//      request and logged to each shop the old address owns.
// The old address's owner can cancel at any time before it is applied; the person asking can withdraw. From the press of
// "Move the account" the request is `moving`: it can only be finished, because stopping a half-made move would leave a
// shop between two owners. A move refused before its first change goes back to `approved`.
//
//   createRecovery({ store, email, registry, auditLog, findAccount, applyRecovery, settings, admins, now, newId })
//   store: get(id); put(id, row); update(id, change), in one transaction; list({ status }); listByRequester(email); listByOld(email); countSince(email, iso)
//   findAccount(email) -> { accountId } | null: the platform account that signs in with that address
//   applyRecovery({ from, to, accountId, toAccountId, shops }) does the move (accounts/moveAccount.js). Safe to run again: the
//   shops it set out to move are kept on the request before it starts, so a move that stopped half way is finished
import { randomBytes } from "node:crypto";
import { adminOf } from "../control-room/controlRoom.js";
import { SignupError, personOf } from "../signup/signup.js";

export const HOLD_HOURS = 72;
export const MAX_REQUESTS_PER_WEEK = 3;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
const OPEN = ["waiting", "approved"];
const UNFINISHED = [...OPEN, "moving"];

const text = (value) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "");

/** What the person asking sees: no note from the team, no shops, nothing that says whether the old account exists. */
const forRequester = (r) => ({ id: r.id, oldEmail: r.oldEmail, status: r.status, askedAt: r.askedAt, holdUntil: r.holdUntil ?? null, reason: r.status === "denied" ? r.reason : null });
/** What the old address's owner sees: who asked, so they can tell whether it was them. */
const forOwner = (r) => ({ id: r.id, requesterEmail: r.requesterEmail, status: r.status, askedAt: r.askedAt, holdUntil: r.holdUntil ?? null });

export function createRecovery({ store, email, registry, auditLog, findAccount, applyRecovery, settings, admins, now = () => new Date(), newId = () => randomBytes(6).toString("hex") }) {
  const at = () => now().toISOString();

  async function ownedShops(address) {
    return (await registry.listShops()).filter((row) => String(row.ownerEmail ?? "").toLowerCase() === address).map((row) => row.shopId);
  }

  async function log(request, what, detail = {}) {
    const entry = { at: at(), what, ...detail };
    request.history = [...(request.history ?? []), entry];
    for (const shopId of request.shops ?? []) {
      const id = `recovery-${request.id}-${what}-${entry.at}`;
      const event = { id, source: "recovery", requestId: request.id, from: request.oldEmail, to: request.requesterEmail, ...entry };
      await registry.recordEvent(shopId, event);
      if (await auditLog.ready(shopId)) await auditLog.write(shopId, id, event);
    }
  }

  async function load(id) {
    const row = typeof id === "string" && /^[a-z0-9]{6,32}$/.test(id) ? await store.get(id) : null;
    if (!row) throw new SignupError(404, "There's no such request.");
    return row;
  }

  /** Changes a request only while it still stands where it was read, so a stop and a move can't both win. */
  async function step(id, from, changes) {
    const row = await store.update(id, (current) => {
      const next = current && from.includes(current.status) ? { ...current, ...changes } : null;
      return { row: next, result: next ?? { refused: current?.status } };
    });
    if (row.refused !== undefined || !row.id) throw new SignupError(409, row.refused === "moving" ? "This account is being moved right now, so it can’t be stopped." : "That request is already settled.");
    return row;
  }

  const mail = (kind, to, request, extra = {}) => email.sendPlatform({
    kind, to, idempotencyKey: `recovery-${request.id}-${kind}-${to}-${request.status}`,
    data: { requestId: request.id, oldEmail: request.oldEmail, newEmail: request.requesterEmail, holdUntil: request.holdUntil ?? null, ...extra },
  });

  return {
    /** Signed in with the new address: ask to move the account from `oldEmail`. */
    async ask(claims, input = {}) {
      const person = personOf(claims);
      const oldEmail = text(input.oldEmail).toLowerCase();
      const details = text(input.details);
      const problems = {};
      if (!EMAIL.test(oldEmail)) problems.oldEmail = "Enter the email address you used to sign in.";
      else if (oldEmail === person.email) problems.oldEmail = "That's the address you're signed in with now. Enter the one you've lost.";
      if (details.length < 20) problems.details = "Tell us how we can check it's you: your press, your shop's address, a recent order.";
      if (details.length > 3000) problems.details = "Keep it under 3,000 characters.";
      if (Object.keys(problems).length) throw new SignupError(400, "Check the highlighted fields.", problems);

      const same = (await store.listByRequester(person.email)).find((r) => r.oldEmail === oldEmail && UNFINISHED.includes(r.status));
      if (same) return { request: forRequester(same) };
      const since = new Date(now().getTime() - 7 * 24 * 3600_000).toISOString();
      if ((await store.countSince(person.email, since)) >= MAX_REQUESTS_PER_WEEK) {
        throw new SignupError(429, "You've asked several times this week. We'll answer the requests you've sent.");
      }
      const account = await findAccount(oldEmail);
      const request = {
        id: newId(), requesterEmail: person.email, requesterUid: person.accountId, oldEmail, details,
        accountId: account?.accountId ?? null, shops: await ownedShops(oldEmail), status: "waiting", askedAt: at(), history: [],
      };
      await log(request, "asked");
      await store.put(request.id, request);
      await mail("recovery-asked", oldEmail, request);
      await mail("recovery-received", person.email, request);
      await mail("recovery-new", settings.supportEmail, request, { accountFound: Boolean(account), shopCount: request.shops.length });
      return { request: forRequester(request) };
    },

    /** The signed-in person's own requests, and any open request to move their account away. */
    async mine(claims) {
      const person = personOf(claims);
      const asked = (await store.listByRequester(person.email)).map(forRequester);
      const againstMe = (await store.listByOld(person.email)).filter((r) => OPEN.includes(r.status)).map(forOwner);
      return { asked, againstMe };
    },

    /** The old address's owner stops it, or the person asking withdraws it. Any time before it is applied. */
    async cancel(claims, { id } = {}) {
      const person = personOf(claims);
      let request = await load(id);
      const owner = request.oldEmail === person.email;
      if (!owner && request.requesterEmail !== person.email) throw new SignupError(404, "There's no such request.");
      request = await step(request.id, OPEN, { status: owner ? "cancelled" : "withdrawn" });
      await log(request, request.status, { by: person.email });
      await store.put(request.id, request);
      await mail("recovery-stopped", settings.supportEmail, request, { by: owner ? "the account's owner" : "the person who asked" });
      if (owner) await mail("recovery-stopped", request.requesterEmail, request, { by: "the account's owner" });
      return owner ? { request: forOwner(request) } : { request: forRequester(request) };
    },

    // ── Platform admins, from the control room ──

    async queue(claims, { status = "waiting" } = {}) {
      adminOf(claims, admins, now().getTime());
      const rows = (await Promise.all((status === "approved" ? ["moving", "approved"] : [status]).map((to) => store.list({ status: to })))).flat();
      return { requests: rows.sort((a, b) => (a.askedAt < b.askedAt ? -1 : 1)) };
    },

    /** Approve, with a note on how the person was checked. The move waits HOLD_HOURS for the old owner to object. */
    async approve(claims, { id, note } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (text(note).length < 10) throw new SignupError(400, "Say how you checked it's them (at least 10 characters).");
      if ((await load(id)).status !== "waiting") throw new SignupError(409, "Only a waiting request can be approved.");
      const request = await step(id, ["waiting"], { status: "approved", holdUntil: new Date(now().getTime() + HOLD_HOURS * 3600_000).toISOString() });
      await log(request, "approved", { by, note: text(note) });
      await store.put(request.id, request);
      await mail("recovery-approved", request.oldEmail, request);
      await mail("recovery-approved", request.requesterEmail, request);
      return { request };
    },

    async deny(claims, { id, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (text(reason).length < 10) throw new SignupError(400, "Give the reason the person will be sent (at least 10 characters).");
      const request = await step((await load(id)).id, OPEN, { status: "denied", reason: text(reason) });
      await log(request, "denied", { by, reason: request.reason });
      await store.put(request.id, request);
      await mail("recovery-denied", request.requesterEmail, request, { reason: request.reason });
      return { request };
    },

    /** After the wait, with nobody objecting: the move itself. */
    async apply(claims, { id } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const before = await load(id);
      if (!["approved", "moving"].includes(before.status)) throw new SignupError(409, "Only an approved request can be applied.");
      if (now().toISOString() < before.holdUntil) throw new SignupError(409, `The old address has until ${before.holdUntil} to object.`);
      // Looked up again: shops bought or handed over since the request are moved too.
      const shops = [...new Set([...(before.shops ?? []), ...await ownedShops(before.oldEmail)])];
      const accountId = before.accountId ?? (await findAccount(before.oldEmail))?.accountId ?? null;
      const request = await step(id, ["approved", "moving"], { status: "moving", shops, accountId });
      if (before.status === "approved") { await log(request, "moving", { by }); await store.put(id, request); }
      let result;
      try {
        result = await applyRecovery({ from: request.oldEmail, to: request.requesterEmail, accountId, toAccountId: request.requesterUid, shops });
      } catch (error) {
        if (before.status === "approved" && error?.nothingMoved === true) await step(id, ["moving"], { status: "approved" });
        throw error;
      }
      request.status = "applied";
      await log(request, "applied", { by, result: result ?? null });
      await store.put(request.id, request);
      await mail("recovery-applied", request.requesterEmail, request);
      await mail("recovery-applied", request.oldEmail, request);
      return { request };
    },
  };
}
