// The support inbox (plan 4.4): presses ask for help from their account page, and the platform team answers from the
// control room. Each request is a ticket in the platform project (`support/<id>`); every message on it is kept, and
// the press gets each answer by email.
//
//   createSupportInbox({ store, email, sentLog = null, registry, roleIn, settings, admins, now, newId })
//
// Who may do what:
// - A signed-in person with a confirmed email opens a ticket, adds to their own tickets and reads them. Naming a shop is
//   optional; a named shop must be one they have a role in (`roleIn`, accounts/accounts.js), so nobody can file in
//   another press's name.
// - Platform admins (control room, PLATFORM_ADMIN_EMAILS) list every ticket, answer and close.
// Limits: MAX_OPEN_PER_DAY new tickets per person a day; text lengths below. A double press of Send is one ticket (the
// page's `requestId`).
//
// Clients passed in:
//   store     get(id); saveRevision(id, ticket, expected); list({ status, limit }) newest first; listByEmail(email); countSince(email, iso)
//   email     sendPlatform({ kind, to, data, idempotencyKey, shopId? }) (services/email)
//   registry  getShop(shopId) for the press's name
import { answerSpeed } from "./speed.js";
import { createHash, randomBytes } from "node:crypto";
import { adminOf } from "../../control-room/controlRoom.js";
import { ticketSla } from "../../control-room/healthScore.js";
import { shopMailLanguage } from "../email/templatesFr.js";
import { SignupError, personOf } from "../../signup/signup.js";

export const MAX_OPEN_PER_DAY = 10;
export const LIMITS = Object.freeze({ subject: 150, body: 5000 });
export const STATUSES = Object.freeze(["open", "answered", "closed"]);

const clean = (value) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "");

function words({ subject, body }, { needSubject = true } = {}) {
  const problems = {};
  const s = clean(subject).replace(/\s+/g, " ");
  const b = clean(body);
  if (needSubject && !s) problems.subject = "Say in a few words what it's about.";
  if (s.length > LIMITS.subject) problems.subject = `Keep it under ${LIMITS.subject} characters.`;
  if (b.length < 10) problems.body = "Tell us a little more, so we can help.";
  if (b.length > LIMITS.body) problems.body = `Keep it under ${LIMITS.body} characters.`;
  if (Object.keys(problems).length) throw new SignupError(400, "Check the highlighted fields.", problems);
  return { subject: s, body: b };
}

/** What a press sees of a ticket: no admin addresses. */
const forPress = (t) => ({
  id: t.id, subject: t.subject, status: t.status, shopId: t.shopId, pressName: t.pressName, openedAt: t.openedAt, updatedAt: t.updatedAt,
  messages: t.messages.map(({ from, body, at }) => ({ from: from === "press" ? "you" : "support", body, at })),
});

export function createSupportInbox({ store, email, sentLog = null, registry, roleIn, settings, admins, now = () => new Date(), newId = () => randomBytes(6).toString("hex") }) {
  const at = () => now().toISOString();
  const staff = (claims) => adminOf(claims, admins, now().getTime());

  // Resolve only the latest receipt, reply and (for staff) inbox notification.
  // A provider accepting a message is not proof of inbox delivery.
  async function mailStatus(ticket, staff) {
    const prefix = "support-" + ticket.id + "-";
    const latest = from => ticket.messages.findLastIndex(m => m.from === from) + 1;
    const reply = latest("support");
    const press = latest("press");
    async function read(type, key, kind, recipient, position) {
      const unknown = { type, position, status: "unknown" };
      try {
        const row = await sentLog?.get(prefix + key);
        if (!row || row.test || !row.platform || row.kind !== kind || (row.shopId ?? null) !== (ticket.shopId ?? null)
          || row.to?.toLowerCase() !== recipient?.toLowerCase() || !["sent", "failed"].includes(row.status)) return unknown;
        const canRetry = staff && type === "reply" && ticket.status === "answered" && position === ticket.messages.length
          && row.status === "failed" && row.retryable === true && Number.isFinite(Date.parse(row.at))
          && !(ticket.replyRetry?.position === position && ticket.replyRetry.failedAt === new Date(row.at).toISOString());
        return { type, position, ...(canRetry ? { retryRevision: ticket.revision ?? 0 } : {}), status: row.status, at: Number.isFinite(Date.parse(row.at)) ? new Date(row.at).toISOString() : null };
      } catch { return unknown; }
    }
    // A conversation the team started has no receipt, and its first message went as a note.
    const started = ticket.messages[0]?.from === "support";
    return { notices: await Promise.all([
      ...(started ? [] : [read("receipt", "received", "support-received", ticket.email, 1)]),
      ...(reply ? [read("reply", "reply-" + reply, started && reply === 1 ? "support-note" : "support-reply", ticket.email, reply)] : []),
      ...(staff && press ? [read("team", press > 1 ? "press-" + press : "new", "support-new", settings.supportEmail, press)] : []),
    ]) };
  }

  function sendReply(ticket, position) {
    return email.sendPlatform({
      kind: position === 1 ? "support-note" : "support-reply", language: ticket.language, to: ticket.email, shopId: ticket.shopId,
      data: { pressName: ticket.pressName ?? "", ticketId: ticket.id, subject: ticket.subject, body: ticket.messages[position - 1].body },
      idempotencyKey: `support-${ticket.id}-reply-${position}`,
    });
  }

  async function save(ticket, expected = ticket.revision ?? 0) {
    ticket.revision = (expected ?? 0) + 1;
    if (!await store.saveRevision(ticket.id, ticket, expected)) {
      throw new SignupError(409, "This request changed. Try again to see the latest conversation.");
    }
  }

  async function append(ticket, from, by, text, requestId) {
    if (requestId != null) {
      if (typeof requestId !== "string" || !/^[a-zA-Z0-9-]{8,64}$/.test(requestId)) {
        throw new SignupError(400, "Invalid message reference.");
      }
      const index = ticket.messages.findIndex(m => m.from === from && m.by === by && m.requestId === requestId);
      if (index >= 0) {
        if (ticket.messages[index].body !== text) throw new SignupError(409, "This message reference is already in use.");
        return index + 1;
      }
    }
    const updatedAt = at();
    ticket.messages.push({ from, by, body: text, at: updatedAt, ...(requestId ? { requestId } : {}) });
    Object.assign(ticket, { status: from === "press" ? "open" : "answered", updatedAt });
    await save(ticket);
    return ticket.messages.length;
  }

  async function ticketOf(person, id) {
    const ticket = typeof id === "string" && /^[a-z0-9-]{6,64}$/.test(id) ? await store.get(id) : null;
    // One answer for "no such ticket" and "not yours", so ids can't be fished for.
    if (!ticket || ticket.email !== person.email) throw new SignupError(404, "We couldn't find that request.");
    return ticket;
  }

  async function adminTicket(id) {
    const ticket = typeof id === "string" && /^[a-z0-9-]{6,64}$/.test(id) ? await store.get(id) : null;
    if (!ticket) throw new SignupError(404, "There's no such request.");
    return ticket;
  }

  return {
    /** A signed-in person asks for help. `{ subject, body, shopId?, requestId }` -> { ticket }. */
    async open(claims, input = {}) {
      const person = personOf(claims);
      const { subject, body } = words(input);
      let shopId = null;
      let pressName = null;
      if (input.shopId) {
        if (typeof input.shopId !== "string" || !(await roleIn(person, input.shopId))) throw new SignupError(403, "You're not on that shop's team.");
        shopId = input.shopId;
        pressName = (await registry.getShop(shopId))?.pressName ?? shopId;
      }
      // The same Send twice (a double press, a retry after a dropped connection) is one ticket.
      const requestId = typeof input.requestId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(input.requestId) ? input.requestId : null;
      const id = requestId ? createHash("sha256").update(`${person.email} ${requestId}`).digest("hex").slice(0, 12) : newId();
      // Its two emails, keyed by the ticket, so sending them again never sends twice.
      const tell = async (ticket) => {
        const data = { pressName: ticket.pressName ?? "", ticketId: ticket.id, subject: ticket.subject, body: ticket.messages[0].body, from: ticket.email };
        await email.sendPlatform({ kind: "support-received", language: ticket.language, to: ticket.email, shopId: ticket.shopId, data, idempotencyKey: `support-${ticket.id}-received` });
        await email.sendPlatform({ kind: "support-new", to: settings.supportEmail, shopId: ticket.shopId, data, idempotencyKey: `support-${ticket.id}-new` });
      };
      const existing = await store.get(id);
      if (existing) {
        if (existing.email !== person.email) throw new SignupError(409, "Try sending that again.");
        // A retry after the emails failed (the ticket was kept, the press saw an error): they go out now.
        await tell(existing);
        return { ticket: forPress(existing) };
      }
      const since = new Date(now().getTime() - 24 * 3600_000).toISOString();
      if ((await store.countSince(person.email, since)) >= MAX_OPEN_PER_DAY) {
        throw new SignupError(429, `You've sent ${MAX_OPEN_PER_DAY} requests today. Add to one you've already sent, or try again tomorrow.`);
      }
      const ticket = {
        ...(["en", "fr"].includes(input.language) ? { language: input.language } : {}),
        id, email: person.email, shopId, pressName, subject, status: "open", openedAt: at(), updatedAt: at(),
        messages: [{ from: "press", by: person.email, body, at: at() }],
      };
      await save(ticket, null);
      await tell(ticket);
      return { ticket: forPress(ticket) };
    },

    async myMail(claims, { id } = {}) {
      return mailStatus(await ticketOf(personOf(claims), id), false);
    },

    async teamMail(claims, { id } = {}) {
      staff(claims);
      return mailStatus(await adminTicket(id), true);
    },

    /** The person's own requests, newest first. */
    async mine(claims) {
      const person = personOf(claims);
      return { tickets: (await store.listByEmail(person.email)).map(forPress) };
    },

    /** The person adds to their own request (it opens again if it was answered or closed). */
    async addTo(claims, { id, body, requestId } = {}) {
      const person = personOf(claims);
      const ticket = await ticketOf(person, id);
      const { body: text } = words({ body }, { needSubject: false });
      const position = await append(ticket, "press", person.email, text, requestId);
      await email.sendPlatform({
        kind: "support-new", to: settings.supportEmail, shopId: ticket.shopId,
        data: { pressName: ticket.pressName ?? "", ticketId: ticket.id, subject: ticket.subject, body: text, from: person.email, followUp: true },
        idempotencyKey: `support-${ticket.id}-press-${position}`,
      });
      return { ticket: forPress(ticket) };
    },

    // ── The platform team, from the control room ──

    /** Every request with this status (default open), oldest waiting first, with SLA aging attached. */
    async list(claims, { status = "open" } = {}) {
      staff(claims);
      if (!STATUSES.includes(status)) throw new SignupError(400, "Pick open, answered or closed.");
      const tickets = await store.list({ status, limit: 200 });
      const nowMs = now().getTime();
      return {
        tickets: tickets
          .sort((a, b) => (a.updatedAt < b.updatedAt ? -1 : 1))
          .map((t) => ({ ...t, sla: ticketSla(t, nowMs) })),
      };
    },

    /** How long shops wait for a first answer lately (speed.js). */
    async speed(claims) {
      staff(claims);
      const lists = await Promise.all(STATUSES.map((status) => store.list({ status, limit: 200 })));
      return { speed: answerSpeed(lists.flat(), now().getTime()) };
    },

    /** Adds an internal admin-only note on a ticket (never visible to the press or emailed). */
    async addInternalNote(claims, { id, body } = {}) {
      const by = staff(claims);
      const ticket = await adminTicket(id);
      const text = clean(body);
      if (text.length < 2) throw new SignupError(400, "Write a short internal note first.");
      if (text.length > LIMITS.body) throw new SignupError(400, `Keep it under ${LIMITS.body} characters.`);
      const notes = [...(ticket.internalNotes ?? []), { by, body: text, at: at() }];
      Object.assign(ticket, { internalNotes: notes });
      await save(ticket);
      return { ticket };
    },

    /** Assigns or unassigns a ticket to an admin email (never visible to the press). */
    async assign(claims, { id, assignee = null } = {}) {
      staff(claims);
      const ticket = await adminTicket(id);
      const cleanAssignee = typeof assignee === "string" && assignee.trim() ? assignee.trim().toLowerCase() : null;
      Object.assign(ticket, { assignee: cleanAssignee });
      await save(ticket);
      return { ticket };
    },

    /** An answer, emailed to the person who asked. */
    async answer(claims, { id, body, requestId } = {}) {
      const by = staff(claims);
      const ticket = await adminTicket(id);
      const { body: text } = words({ body }, { needSubject: false });
      const position = await append(ticket, "support", by, text, requestId);
      await sendReply(ticket, position);
      return { ticket };
    },

    /**
     * The team writes first: a note to a shop's owner from the control room ("your web address ran out"). It is a
     * conversation like any other, so the owner can answer it from their account page. `{ shopId, subject, body,
     * requestId }` -> { ticket, to }. The same Send twice is one note.
     */
    async write(claims, input = {}) {
      const by = staff(claims);
      const { subject, body } = words(input);
      const row = typeof input.shopId === "string" && input.shopId ? await registry.getShop(input.shopId) : null;
      if (!row) throw new SignupError(404, "There's no shop with that id.");
      if (row.testShop === true) throw new SignupError(409, "Test shops have no owner to write to.");
      const to = String(row.ownerEmail ?? "").trim().toLowerCase();
      if (!to) throw new SignupError(409, "This shop has no owner's email to write to.");
      if (typeof input.requestId !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(input.requestId)) throw new SignupError(400, "Invalid message reference.");
      const id = createHash("sha256").update(`team ${row.shopId} ${input.requestId}`).digest("hex").slice(0, 12);
      let ticket = await store.get(id);
      if (!ticket) {
        const language = shopMailLanguage(row);
        ticket = {
          ...(["en", "fr"].includes(language) ? { language } : {}),
          id, email: to, shopId: row.shopId, pressName: row.pressName ?? row.shopId, subject, status: "answered", openedAt: at(), updatedAt: at(), startedBy: by,
          messages: [{ from: "support", by, body, at: at(), requestId: input.requestId }],
        };
        await save(ticket, null);
      }
      // Sent again after a failed email: the key keeps it to one.
      // `ticketId` on a failure: the conversation is there, only its email didn't go.
      try { await sendReply(ticket, 1); } catch (failure) { throw Object.assign(failure, { ticketId: ticket.id }); }
      return { ticket, to };
    },

    async retryReply(claims, { id, revision, position } = {}) {
      const by = staff(claims);
      const ticket = await adminTicket(id);
      const { notices } = await mailStatus(ticket, true);
      const reply = notices.find(n => n.type === "reply");
      if (!Number.isInteger(revision) || reply?.retryRevision !== revision || reply.position !== position) {
        throw new SignupError(409, "Check the latest conversation and email status before trying again.");
      }
      // Claim this failure once. A subsequent provider failure gets its own timestamp.
      ticket.replyRetry = { by, at: at(), position, failedAt: reply.at };
      await save(ticket);
      await sendReply(ticket, position);
      return mailStatus(ticket, true);
    },

    /** `seen`: how many messages it had when that was decided, so a word that came since is never closed unread. */
    async close(claims, { id, seen = null } = {}) {
      const by = staff(claims);
      const ticket = await adminTicket(id);
      if (seen !== null && ticket.messages.length !== seen) throw new SignupError(409, "They wrote again since.");
      if (ticket.status === "closed") return { ticket };
      Object.assign(ticket, { status: "closed", closedBy: by, updatedAt: at() });
      await save(ticket);
      return { ticket };
    },
  };
}
