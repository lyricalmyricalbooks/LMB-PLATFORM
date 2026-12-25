// "Write to everyone coming" (24 December 2026): the owner's own words to people who already hold a ticket, a place in a
// class, a booking or a rental, one email each. Used by events.js, bookings.js and rentals.js, so the limits, the look
// and the no-doubles rule live here once.
//
// It is about something they already bought or booked, so it needs no newsletter consent; the last line says what it is
// about. A person with several orders gets one email. Each record remembers the messages it was sent (`ownerNotes`, the
// last ten), written before the email goes and taken off if it fails, so pressing Send twice never writes to anyone
// twice and pressing it again after a problem reaches only the people it missed.
"use strict";
const { shopHas } = require("./featureGate");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MESSAGE_ID = /^[A-Za-z0-9-]{8,60}$/;
const SUBJECT_MAX = 120;
const BODY_MAX = 3000;
/** Emails per call, so no call runs long: the admin calls again while `left` is above 0. */
const BATCH = 10;
const french = (locale) => /^fr\b/i.test(String(locale || ""));

/** What the owner typed, cleaned, or `{ problem }` in their words (also when the control room has this off). */
async function readMessage(db, raw) {
  return (await shopHas(db, "writeall")) ? cleanMessage(raw) : { problem: "Writing to people from here is switched off for your shop." };
}
function cleanMessage(raw) {
  const id = String(raw?.messageId || "");
  const subject = String(raw?.subject || "").replace(/\s+/g, " ").trim();
  const body = String(raw?.body || "").replace(/\r\n?/g, "\n").trim();
  if (!MESSAGE_ID.test(id)) return { problem: "Close this window and open it again." };
  if (!subject) return { problem: "Add a subject." };
  if (!body) return { problem: "Write your message." };
  if (subject.length > SUBJECT_MAX) return { problem: `Keep the subject under ${SUBJECT_MAX} characters.` };
  if (body.length > BODY_MAX) return { problem: `Keep the message under ${BODY_MAX} characters.` };
  return { id, subject, body };
}

/** The messages a record was sent, for the admin's list: newest last, never who wrote them. */
const notesOf = (record) => (Array.isArray(record?.ownerNotes) ? record.ownerNotes : []).map((n) => ({ id: String(n.id || ""), at: String(n.at || ""), subject: String(n.subject || "") }));
const alreadySent = (record, id) => notesOf(record).some((n) => n.id === id);

/** One record per address, the first in the list; records with no usable address are left out. */
function onePerPerson(rows) {
  const seen = new Set();
  return rows.filter((r) => {
    const to = String(r.to || "").trim().toLowerCase();
    if (!EMAIL.test(to) || seen.has(to)) return false;
    seen.add(to);
    return true;
  });
}

function ownerMessages({ db, sendEmail, emailBrand, shopName, escapeHtml, risoLayout, now }) {
  async function send(to, message, about, locale) {
    const brand = await emailBrand();
    const shop = brand.shopName || shopName() || "the shop";
    const paragraphs = message.body.split(/\n{2,}/).map((t) => `<p style="margin:0 0 14px;">${escapeHtml(t).replace(/\n/g, "<br>")}</p>`).join("");
    const why = french(locale) ? `Vous recevez ce message au sujet de : ${about}.` : `You're getting this about: ${about}.`;
    await sendEmail({
      to, kind: "owner-message", subject: message.subject,
      html: risoLayout(`<h2 style="margin:0 0 14px;">${escapeHtml(message.subject)}</h2>${paragraphs}<p style="margin:20px 0 0;font-size:13px;">${escapeHtml(why)}</p>`,
        { logoUrl: brand.logoUrl || "", accent: brand.accent || "", theme: brand.theme || "light", shopName: shop }),
    });
  }

  /**
   * Sends one message to the next few people. `rows`: every record it is for, as `{ ref, id, to, name, about, locale,
   * data }`. `skip`: record ids that failed earlier this time. Answers `{ sent, failed: [{ id, name }], left, people }`.
   */
  async function write(rows, message, { by = "admin", skip = [] } = {}) {
    // Someone is done when any of their records has this message, so a second order never means a second email.
    const done = new Set(rows.filter((r) => alreadySent(r.data, message.id)).map((r) => String(r.to || "").trim().toLowerCase()));
    const people = onePerPerson(rows);
    const skipped = new Set(skip.map(String));
    const waiting = people.filter((r) => !done.has(String(r.to).trim().toLowerCase()) && !skipped.has(r.id));
    let sent = 0;
    const failed = [];
    for (const r of waiting.slice(0, BATCH)) {
      const claimed = await db.runTransaction(async (tx) => {
        const fresh = await tx.get(r.ref);
        if (!fresh.exists || alreadySent(fresh.data(), message.id)) return false;
        const kept = Array.isArray(fresh.data().ownerNotes) ? fresh.data().ownerNotes : [];
        tx.set(r.ref, { ownerNotes: [...kept, { id: message.id, at: now().toISOString(), subject: message.subject, by }].slice(-10) }, { merge: true });
        return true;
      });
      if (!claimed) continue;
      try {
        await send(String(r.to).trim(), message, r.about, r.locale);
        sent += 1;
      } catch (err) {
        console.warn("ownerMessage: an email didn't go:", err?.message || err);
        await db.runTransaction(async (tx) => {
          const fresh = await tx.get(r.ref);
          if (fresh.exists) tx.set(r.ref, { ownerNotes: (fresh.data().ownerNotes || []).filter((n) => n.id !== message.id) }, { merge: true });
        }).catch(() => {});
        failed.push({ id: r.id, name: r.name || "" });
      }
    }
    return { sent, failed, left: Math.max(0, waiting.length - BATCH), people: people.length };
  }

  /** The same email to the owner alone, to see it first. Nothing is remembered. */
  const test = (to, message, about) => send(to, { ...message, subject: `[TEST] ${message.subject}` }, about, "en");

  return { write, test };
}

module.exports = { ownerMessages, readMessage, cleanMessage, notesOf, onePerPerson, BATCH, SUBJECT_MAX, BODY_MAX };
